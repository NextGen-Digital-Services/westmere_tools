import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';

/**
 * Touch- and mouse-friendly brush mask canvas.
 * Stores mask at the image's natural resolution inside an offscreen canvas so
 * the exported Uint8Array mask always matches the full original image dimensions.
 */
export const BrushCanvas = forwardRef(function BrushCanvas(
  {
    imageUrl,
    naturalWidth,
    naturalHeight,
    brushSize = 28,
    mode = 'paint', // 'paint' | 'erase'
    overlayColor = 'rgba(255, 107, 61, 0.55)',
    onHistoryChange,
  },
  ref
) {
  const displayCanvasRef = useRef(null);
  const maskCanvasRef = useRef(null);
  const imgRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef(null);
  const historyRef = useRef([]);
  const historyIdxRef = useRef(-1);
  const [ready, setReady] = useState(false);

  const notifyHistory = () => {
    onHistoryChange?.({
      canUndo: historyIdxRef.current > 0,
      canRedo: historyIdxRef.current < historyRef.current.length - 1,
    });
  };

  const renderDisplay = () => {
    const dCanvas = displayCanvasRef.current;
    const mCanvas = maskCanvasRef.current;
    const img = imgRef.current;
    if (!dCanvas || !mCanvas || !img) return;

    const ctx = dCanvas.getContext('2d');
    ctx.clearRect(0, 0, dCanvas.width, dCanvas.height);
    ctx.drawImage(img, 0, 0, dCanvas.width, dCanvas.height);

    // Draw tinted mask overlay
    const temp = document.createElement('canvas');
    temp.width = dCanvas.width;
    temp.height = dCanvas.height;
    const tCtx = temp.getContext('2d');
    tCtx.drawImage(mCanvas, 0, 0, temp.width, temp.height);
    tCtx.globalCompositeOperation = 'source-in';
    tCtx.fillStyle = overlayColor;
    tCtx.fillRect(0, 0, temp.width, temp.height);

    ctx.drawImage(temp, 0, 0);
    temp.width = 0;
    temp.height = 0;
  };

  const pushHistory = () => {
    const mCanvas = maskCanvasRef.current;
    if (!mCanvas) return;
    const ctx = mCanvas.getContext('2d', { willReadFrequently: true });
    const snap = ctx.getImageData(0, 0, mCanvas.width, mCanvas.height);
    const next = historyRef.current.slice(0, historyIdxRef.current + 1);
    next.push(snap);
    if (next.length > 20) next.shift();
    historyRef.current = next;
    historyIdxRef.current = next.length - 1;
    notifyHistory();
  };

  useEffect(() => {
    if (!imageUrl || !naturalWidth || !naturalHeight) return;
    setReady(false);

    const img = new Image();
    img.onload = () => {
      imgRef.current = img;

      const mCanvas = document.createElement('canvas');
      mCanvas.width = naturalWidth;
      mCanvas.height = naturalHeight;
      maskCanvasRef.current = mCanvas;

      const dCanvas = displayCanvasRef.current;
      if (dCanvas) {
        const maxW = 860;
        const maxH = 540;
        const scale = Math.min(1, maxW / naturalWidth, maxH / naturalHeight);
        dCanvas.width = Math.max(1, Math.round(naturalWidth * scale));
        dCanvas.height = Math.max(1, Math.round(naturalHeight * scale));
      }

      historyRef.current = [];
      historyIdxRef.current = -1;
      pushHistory();
      renderDisplay();
      setReady(true);
    };
    img.src = imageUrl;

    return () => {
      img.onload = null;
      if (maskCanvasRef.current) {
        maskCanvasRef.current.width = 0;
        maskCanvasRef.current.height = 0;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUrl, naturalWidth, naturalHeight]);

  useImperativeHandle(ref, () => ({
    undo() {
      if (historyIdxRef.current <= 0) return;
      historyIdxRef.current--;
      const mCanvas = maskCanvasRef.current;
      mCanvas.getContext('2d').putImageData(historyRef.current[historyIdxRef.current], 0, 0);
      renderDisplay();
      notifyHistory();
    },
    redo() {
      if (historyIdxRef.current >= historyRef.current.length - 1) return;
      historyIdxRef.current++;
      const mCanvas = maskCanvasRef.current;
      mCanvas.getContext('2d').putImageData(historyRef.current[historyIdxRef.current], 0, 0);
      renderDisplay();
      notifyHistory();
    },
    clear() {
      const mCanvas = maskCanvasRef.current;
      if (!mCanvas) return;
      mCanvas.getContext('2d').clearRect(0, 0, mCanvas.width, mCanvas.height);
      pushHistory();
      renderDisplay();
    },
    getMaskData() {
      const mCanvas = maskCanvasRef.current;
      if (!mCanvas) return null;
      const { data } = mCanvas
        .getContext('2d', { willReadFrequently: true })
        .getImageData(0, 0, mCanvas.width, mCanvas.height);
      const mask = new Uint8Array(mCanvas.width * mCanvas.height);
      for (let i = 0; i < mask.length; i++) {
        mask[i] = data[i * 4 + 3] > 20 ? 255 : 0;
      }
      return mask;
    },
  }));

  const getMaskPoint = (e) => {
    const dCanvas = displayCanvasRef.current;
    if (!dCanvas) return null;
    const rect = dCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * naturalWidth;
    const y = ((e.clientY - rect.top) / rect.height) * naturalHeight;
    return { x, y };
  };

  const drawStroke = (from, to) => {
    const mCanvas = maskCanvasRef.current;
    const dCanvas = displayCanvasRef.current;
    if (!mCanvas || !dCanvas) return;
    const ctx = mCanvas.getContext('2d');
    const displayScale = naturalWidth / Math.max(1, dCanvas.getBoundingClientRect().width);
    const radius = Math.max(4, brushSize * displayScale);

    ctx.save();
    ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = radius;

    ctx.beginPath();
    if (from) {
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    } else {
      ctx.arc(to.x, to.y, radius / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    renderDisplay();
  };

  return (
    <div className="canvas-editor-wrap checkerboard">
      <canvas
        ref={displayCanvasRef}
        style={{
          maxWidth: '100%',
          maxHeight: '58vh',
          cursor: 'crosshair',
          opacity: ready ? 1 : 0.4,
        }}
        onPointerDown={(e) => {
          if (!ready) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          isDrawingRef.current = true;
          const pt = getMaskPoint(e);
          lastPtRef.current = pt;
          if (pt) drawStroke(null, pt);
        }}
        onPointerMove={(e) => {
          if (!isDrawingRef.current || !ready) return;
          const pt = getMaskPoint(e);
          if (pt) {
            drawStroke(lastPtRef.current, pt);
            lastPtRef.current = pt;
          }
        }}
        onPointerUp={() => {
          if (!isDrawingRef.current) return;
          isDrawingRef.current = false;
          lastPtRef.current = null;
          pushHistory();
        }}
        onPointerCancel={() => {
          if (!isDrawingRef.current) return;
          isDrawingRef.current = false;
          lastPtRef.current = null;
          pushHistory();
        }}
      />
    </div>
  );
});
