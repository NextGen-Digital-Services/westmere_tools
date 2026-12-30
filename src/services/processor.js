/**
 * Unified processing facade — THE ONLY module the UI calls to process images.
 *
 * Every tool lazy-loads its own local engine on demand.
 * To move any tool to a backend API later, replace its branch inside `process()`
 * with a fetch/upload call returning the same result array shape:
 *   [{ ok, sourceName, sourceSize, name, blob, size, width, height, mime, note?, error? }]
 */
import { TOOLS_BY_ID } from '../config/tools';

export async function process(toolId, files, options = {}, onProgress, signal) {
  const tool = TOOLS_BY_ID[toolId];
  if (!tool) {
    throw new Error(`Unknown tool: "${toolId}".`);
  }

  switch (tool.engine) {
    case 'compress': {
      const { runCompressOrConvert } = await import('../engines/compress');
      return runCompressOrConvert(files, options, onProgress, signal, 'compress');
    }
    case 'convert': {
      const { runCompressOrConvert } = await import('../engines/compress');
      return runCompressOrConvert(files, options, onProgress, signal, 'convert');
    }
    case 'resize': {
      const { runResize } = await import('../engines/resize');
      return runResize(files, options, onProgress, signal);
    }
    case 'upscaler': {
      const { runUpscale } = await import('../engines/upscaler');
      return runUpscale(files, options, onProgress, signal);
    }
    case 'bgRemove': {
      const { runBgRemove } = await import('../engines/bgRemove');
      return runBgRemove(files, options, onProgress, signal);
    }
    case 'enhance': {
      const { runEnhance } = await import('../engines/enhance');
      return runEnhance(files, options, onProgress, signal);
    }
    case 'crop': {
      const { runCrop } = await import('../engines/crop');
      return runCrop(files, options, onProgress, signal);
    }
    case 'rotate': {
      const { runRotate } = await import('../engines/rotate');
      return runRotate(files, options, onProgress, signal);
    }
    case 'heic': {
      const { runHeic } = await import('../engines/heic');
      return runHeic(files, options, onProgress, signal);
    }
    case 'pdf': {
      const { runJpgToPdf } = await import('../engines/pdf');
      return runJpgToPdf(files, options, onProgress, signal);
    }
    case 'svgToPng': {
      const { runSvgToPng } = await import('../engines/svgToPng');
      return runSvgToPng(files, options, onProgress, signal);
    }
    case 'pngToSvg': {
      const { runPngToSvg } = await import('../engines/pngToSvg');
      return runPngToSvg(files, options, onProgress, signal);
    }
    case 'restore': {
      const { runRestore } = await import('../engines/restore');
      return runRestore(files, options, onProgress, signal);
    }
    case 'inpaint': {
      const { runInpaint } = await import('../engines/inpaint');
      return runInpaint(files, options, onProgress, signal);
    }
    case 'passport': {
      const { runPassport } = await import('../engines/passport');
      return runPassport(files, options, onProgress, signal);
    }
    case 'social': {
      const { runSocial } = await import('../engines/social');
      return runSocial(files, options, onProgress, signal);
    }
    default:
      throw new Error(`No engine registered for "${tool.engine}".`);
  }
}

export async function createZipFromResults(results, zipName = 'pixelkit-results.zip') {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const usedNames = new Set();

  for (const r of results) {
    if (!r.ok || !r.blob) continue;
    let name = r.name;
    let counter = 1;
    while (usedNames.has(name)) {
      const dot = r.name.lastIndexOf('.');
      const base = dot > 0 ? r.name.slice(0, dot) : r.name;
      const ext = dot > 0 ? r.name.slice(dot) : '';
      name = `${base}-${counter++}${ext}`;
    }
    usedNames.add(name);
    zip.file(name, r.blob);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, name: zipName };
}
