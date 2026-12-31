import { fileToImageData } from '../../utils/image';
import { buildOutputName, checkAbort } from '../../utils/format';

export async function runPngToSvg(files, options = {}, onProgress, signal) {
  const file = files[0];
  onProgress?.({ percent: 15, message: 'Reading image pixels…' });

  const imageData = await fileToImageData(file);
  checkAbort(signal);

  onProgress?.({ percent: 40, message: 'Loading vector tracer…' });
  const mod = await import('imagetracerjs');
  const ImageTracer = mod.default || mod;
  checkAbort(signal);

  const numberofcolors = Math.max(2, Math.min(64, Number(options.colors) || 8));
  const detail = Math.max(0.2, Math.min(5, Number(options.detail) || 1));
  const smoothing = Math.max(0, Math.min(5, Number(options.smoothing) || 1));

  const traceOptions = {
    numberofcolors,
    ltres: detail,
    qtres: detail,
    pathomit: Math.round(smoothing * 6),
    blurradius: smoothing >= 2 ? Math.min(4, smoothing) : 0,
    blurdelta: 20,
    colorsampling: 2,
    mincolorratio: 0.01,
    colorquantcycles: 3,
    linefilter: smoothing >= 2,
    desc: false,
    viewbox: true,
  };

  onProgress?.({ percent: 65, message: `Tracing vector paths (${numberofcolors} colours)…` });

  // Yield a frame so UI updates progress bar before synchronous trace
  await new Promise((r) => setTimeout(r, 16));
  checkAbort(signal);

  let svgStr = ImageTracer.imagedataToSVG(imageData, traceOptions);
  // Ensure explicit width/height alongside viewBox so browsers size <img> previews reliably
  svgStr = svgStr.replace(
    /^<svg\s+/,
    `<svg width="${imageData.width}" height="${imageData.height}" `
  );
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });

  return [
    {
      ok: true,
      sourceName: file.name,
      sourceSize: file.size,
      name: buildOutputName(file.name, 'vector', 'svg'),
      blob,
      size: blob.size,
      width: imageData.width,
      height: imageData.height,
      mime: 'image/svg+xml',
      note: 'Works best for logos, icons, and flat-colour graphics.',
    },
  ];
}
