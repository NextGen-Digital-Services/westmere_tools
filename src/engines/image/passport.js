/**
 * Passport Photo Maker engine:
 * - Lazy-loads MediaPipe FaceDetector for auto-alignment (gracefully falls back to manual alignment)
 * - Generates exact 300 DPI single photo, 4×6 in print sheet, or A4 print sheet with cut guides
 */
import { PASSPORT_PRESETS, PRINT_SHEETS, mmToPx } from '../../config/passportPresets';
import { decodeImage, canvasToBlob, releaseCanvas } from '../../utils/image';
import { buildOutputName, checkAbort } from '../../utils/format';

let faceDetectorInstance = null;

export async function detectFaceForAlignment(file) {
  const { FilesetResolver, FaceDetector } = await import('@mediapipe/tasks-vision');

  if (!faceDetectorInstance) {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
    );
    faceDetectorInstance = await FaceDetector.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
      },
      runningMode: 'IMAGE',
      minDetectionConfidence: 0.5,
    });
  }

  const decoded = await decodeImage(file);
  try {
    const c = document.createElement('canvas');
    c.width = decoded.width;
    c.height = decoded.height;
    c.getContext('2d').drawImage(decoded.source, 0, 0);
    const result = faceDetectorInstance.detect(c);
    releaseCanvas(c);

    if (!result?.detections?.length) {
      return null;
    }

    const det = result.detections[0];
    const box = det.boundingBox;
    if (!box) return null;

    return {
      cx: (box.originX + box.width / 2) / decoded.width,
      cy: (box.originY + box.height / 2) / decoded.height,
      faceH: box.height / decoded.height,
      faceW: box.width / decoded.width,
      sourceW: decoded.width,
      sourceH: decoded.height,
    };
  } finally {
    decoded.close();
  }
}

export async function runPassport(files, options = {}, onProgress, signal) {
  const file = files[0];
  const preset = PASSPORT_PRESETS.find((p) => p.id === options.presetId) || PASSPORT_PRESETS[0];
  const sheet = PRINT_SHEETS.find((s) => s.id === options.sheetId) || PRINT_SHEETS[0];
  const bgColor = options.bgColor || preset.defaultBg || '#FFFFFF';
  const zoom = Math.max(0.5, Math.min(4, Number(options.zoom) || 1));
  const offsetX = Number(options.offsetX) || 0; // -1..1
  const offsetY = Number(options.offsetY) || 0; // -1..1
  const cutGuides = options.cutGuides !== false;

  const photoW = mmToPx(preset.widthMm, 300);
  const photoH = mmToPx(preset.heightMm, 300);

  let decoded = null;
  let singleCanvas = null;
  let sheetCanvas = null;

  try {
    onProgress?.({ percent: 25, message: 'Rendering 300 DPI passport photo…' });
    decoded = await decodeImage(file);
    checkAbort(signal);

    // 1. Render single passport photo
    singleCanvas = document.createElement('canvas');
    singleCanvas.width = photoW;
    singleCanvas.height = photoH;
    const sCtx = singleCanvas.getContext('2d');
    sCtx.fillStyle = bgColor;
    sCtx.fillRect(0, 0, photoW, photoH);

    // Cover-fit image scaled by zoom and shifted by offsets
    const baseScale = Math.max(photoW / decoded.width, photoH / decoded.height);
    const drawScale = baseScale * zoom;
    const drawW = decoded.width * drawScale;
    const drawH = decoded.height * drawScale;
    const dx = (photoW - drawW) / 2 + offsetX * photoW * 0.5;
    const dy = (photoH - drawH) / 2 + offsetY * photoH * 0.5;
    sCtx.drawImage(decoded.source, dx, dy, drawW, drawH);

    let outCanvas = singleCanvas;
    let outSuffix = `${preset.id}-single`;
    let note = `${preset.label} at 300 DPI (${photoW} × ${photoH}px). Always verify official government rules.`;

    // 2. Tile onto print sheet if selected
    if (sheet.id !== 'single' && sheet.widthMm && sheet.heightMm) {
      onProgress?.({ percent: 65, message: `Building ${sheet.label}…` });
      const sheetW = mmToPx(sheet.widthMm, 300);
      const sheetH = mmToPx(sheet.heightMm, 300);
      const margin = mmToPx(4, 300);
      const gap = mmToPx(3, 300);

      sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = sheetW;
      sheetCanvas.height = sheetH;
      const shCtx = sheetCanvas.getContext('2d');
      shCtx.fillStyle = '#FFFFFF';
      shCtx.fillRect(0, 0, sheetW, sheetH);

      const cols = Math.max(1, Math.floor((sheetW - margin * 2 + gap) / (photoW + gap)));
      const rows = Math.max(1, Math.floor((sheetH - margin * 2 + gap) / (photoH + gap)));

      const gridW = cols * photoW + (cols - 1) * gap;
      const gridH = rows * photoH + (rows - 1) * gap;
      const startX = Math.round((sheetW - gridW) / 2);
      const startY = Math.round((sheetH - gridH) / 2);

      let placed = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = startX + c * (photoW + gap);
          const y = startY + r * (photoH + gap);
          shCtx.drawImage(singleCanvas, x, y);
          if (cutGuides) {
            shCtx.strokeStyle = '#9CA3AF';
            shCtx.lineWidth = 2;
            shCtx.setLineDash([12, 10]);
            shCtx.strokeRect(x, y, photoW, photoH);
            shCtx.setLineDash([]);
          }
          placed++;
        }
      }

      outCanvas = sheetCanvas;
      outSuffix = `${preset.id}-${sheet.id}`;
      note = `${placed} photos tiled on ${sheet.label}. Print at 100% scale (no fit-to-page). Verify official requirements.`;
    }

    checkAbort(signal);
    const blob = await canvasToBlob(outCanvas, 'image/jpeg', 0.96);

    return [
      {
        ok: true,
        sourceName: file.name,
        sourceSize: file.size,
        name: buildOutputName(file.name, outSuffix, 'jpg'),
        blob,
        size: blob.size,
        width: outCanvas.width,
        height: outCanvas.height,
        mime: 'image/jpeg',
        note,
      },
    ];
  } finally {
    decoded?.close();
    releaseCanvas(singleCanvas);
    releaseCanvas(sheetCanvas);
  }
}
