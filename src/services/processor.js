/**
 * Unified processing facade — THE ONLY module the UI calls to process inputs.
 *
 * Every tool lazy-loads its own local engine on demand from `src/engines/<category>/`.
 * To move any tool to a backend API later, replace its branch inside `process()` /
 * `runTextTool()` with a fetch/upload call returning the same result shape.
 */
import { TOOLS_BY_ID } from '../config/tools';

const WORKER_THRESHOLD_BYTES = 80_000;

export async function process(toolId, files, options = {}, onProgress, signal) {
  const tool = TOOLS_BY_ID[toolId];
  if (!tool) {
    throw new Error(`Unknown tool: "${toolId}".`);
  }

  switch (tool.engine) {
    // === Image Studio ===
    case 'compress': {
      const { runCompressOrConvert } = await import('../engines/image/compress');
      return runCompressOrConvert(files, options, onProgress, signal, 'compress');
    }
    case 'convert': {
      const { runCompressOrConvert } = await import('../engines/image/compress');
      return runCompressOrConvert(files, options, onProgress, signal, 'convert');
    }
    case 'resize': {
      const { runResize } = await import('../engines/image/resize');
      return runResize(files, options, onProgress, signal);
    }
    case 'upscaler': {
      const { runUpscale } = await import('../engines/image/upscaler');
      return runUpscale(files, options, onProgress, signal);
    }
    case 'bgRemove': {
      const { runBgRemove } = await import('../engines/image/bgRemove');
      return runBgRemove(files, options, onProgress, signal);
    }
    case 'enhance': {
      const { runEnhance } = await import('../engines/image/enhance');
      return runEnhance(files, options, onProgress, signal);
    }
    case 'crop': {
      const { runCrop } = await import('../engines/image/crop');
      return runCrop(files, options, onProgress, signal);
    }
    case 'rotate': {
      const { runRotate } = await import('../engines/image/rotate');
      return runRotate(files, options, onProgress, signal);
    }
    case 'heic': {
      const { runHeic } = await import('../engines/image/heic');
      return runHeic(files, options, onProgress, signal);
    }
    case 'pdf': {
      const { runJpgToPdf } = await import('../engines/image/pdf');
      return runJpgToPdf(files, options, onProgress, signal);
    }
    case 'svgToPng': {
      const { runSvgToPng } = await import('../engines/image/svgToPng');
      return runSvgToPng(files, options, onProgress, signal);
    }
    case 'pngToSvg': {
      const { runPngToSvg } = await import('../engines/image/pngToSvg');
      return runPngToSvg(files, options, onProgress, signal);
    }
    case 'restore': {
      const { runRestore } = await import('../engines/image/restore');
      return runRestore(files, options, onProgress, signal);
    }
    case 'inpaint': {
      const { runInpaint } = await import('../engines/image/inpaint');
      return runInpaint(files, options, onProgress, signal);
    }
    case 'passport': {
      const { runPassport } = await import('../engines/image/passport');
      return runPassport(files, options, onProgress, signal);
    }
    case 'social': {
      const { runSocial } = await import('../engines/image/social');
      return runSocial(files, options, onProgress, signal);
    }
    default:
      throw new Error(`No file engine registered for "${tool.engine}".`);
  }
}

/**
 * Unified entry point for Developer Studio and Text Studio tools.
 * Automatically offloads large inputs (>80 KB) and regex tests to Web Workers.
 */
export async function runTextTool(toolId, input, options = {}) {
  const tool = TOOLS_BY_ID[toolId];
  if (!tool) {
    return { ok: false, error: `Unknown tool: "${toolId}".` };
  }

  const useWorker =
    typeof Worker !== 'undefined' &&
    typeof input === 'string' &&
    input.length >= WORKER_THRESHOLD_BYTES;

  switch (tool.engine) {
    // === Developer Studio ===
    case 'devJsonFormat': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().formatJson(input, options);
      }
      const { formatJson } = await import('../engines/developer/jsonTools');
      return formatJson(input, options);
    }
    case 'devJsonValidate': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().validateJson(input);
      }
      const { validateJson } = await import('../engines/developer/jsonTools');
      return validateJson(input);
    }
    case 'devJsonMinify': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().minifyJson(input);
      }
      const { minifyJson } = await import('../engines/developer/jsonTools');
      return minifyJson(input);
    }
    case 'devJsonToCsv': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().jsonToCsv(input, options);
      }
      const { jsonToCsv } = await import('../engines/developer/jsonTools');
      return jsonToCsv(input, options);
    }
    case 'devCsvToJson': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().csvToJson(input, options);
      }
      const { csvToJson } = await import('../engines/developer/jsonTools');
      return csvToJson(input, options);
    }
    case 'devBase64Encode': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().base64Encode(input, options);
      }
      const { base64Encode } = await import('../engines/developer/encodingTools');
      return base64Encode(input, options);
    }
    case 'devBase64Decode': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().base64Decode(input, options);
      }
      const { base64Decode } = await import('../engines/developer/encodingTools');
      return base64Decode(input, options);
    }
    case 'devUrlEncode': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().urlEncode(input, options);
      }
      const { urlEncode } = await import('../engines/developer/encodingTools');
      return urlEncode(input, options);
    }
    case 'devUrlDecode': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().urlDecode(input, options);
      }
      const { urlDecode } = await import('../engines/developer/encodingTools');
      return urlDecode(input, options);
    }
    case 'devJwtDecode': {
      const { decodeJwt } = await import('../engines/developer/encodingTools');
      return decodeJwt(input);
    }
    case 'devHtmlEntities': {
      const mod = await import('../engines/developer/encodingTools');
      return options.mode === 'decode'
        ? mod.htmlEntitiesDecode(input)
        : mod.htmlEntitiesEncode(input, options);
    }
    case 'devUuid': {
      const { generateUuids } = await import('../engines/developer/securityTools');
      return generateUuids(options);
    }
    case 'devPassword': {
      const { generatePassword } = await import('../engines/developer/securityTools');
      return generatePassword(options);
    }
    case 'devHash': {
      if (options.bytes) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        if (typeof Worker !== 'undefined') {
          const digests = await getTextWorker().hashBytes(options.bytes);
          return { ok: true, ...digests };
        }
        const { hashBytes } = await import('../engines/developer/securityTools');
        const digests = await hashBytes(options.bytes);
        return { ok: true, ...digests };
      }
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().hashText(input);
      }
      const { hashText } = await import('../engines/developer/securityTools');
      return hashText(input);
    }
    case 'devRegex': {
      const { runRegexWithTimeout } = await import('../workers/textWorkerClient');
      return runRegexWithTimeout(input, options.pattern || '', options.flags ?? 'g', options.replacement ?? '', 1500);
    }
    case 'devHtmlFormat': {
      const { formatHtml } = await import('../engines/developer/codeTools');
      return formatHtml(input, options);
    }
    case 'devCssMinify': {
      const { minifyCss } = await import('../engines/developer/codeTools');
      return minifyCss(input);
    }
    case 'devJsMinify': {
      const { minifyJs } = await import('../engines/developer/codeTools');
      return minifyJs(input);
    }
    case 'devXmlFormat': {
      const { formatXml } = await import('../engines/developer/codeTools');
      return formatXml(input, options);
    }
    case 'devSqlFormat': {
      const { formatSql } = await import('../engines/developer/codeTools');
      return formatSql(input, options);
    }
    case 'devTimestamp': {
      const { convertTimestamp } = await import('../engines/developer/utilityTools');
      return convertTimestamp(input, options);
    }
    case 'devColor': {
      const { convertColor } = await import('../engines/developer/utilityTools');
      return convertColor(input, options.compareBg || '#FFFFFF');
    }
    case 'devQr': {
      const { buildQrPayload, generateQrCode } = await import('../engines/developer/utilityTools');
      const built = buildQrPayload(options.mode || 'text', options);
      if (!built.ok) return built;
      const qr = await generateQrCode(built.payload, options);
      return { ...qr, payload: built.payload };
    }

    // === Text Studio ===
    case 'textCount': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        const counts = await getTextWorker().countText(input);
        return { ok: true, ...counts };
      }
      const { countText } = await import('../engines/text/textTools');
      return { ok: true, ...countText(input) };
    }
    case 'textCase': {
      const { convertCase } = await import('../engines/text/textTools');
      return convertCase(input, options.mode || 'upper');
    }
    case 'textDedup': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().removeDuplicateLines(input, options);
      }
      const { removeDuplicateLines } = await import('../engines/text/textTools');
      return removeDuplicateLines(input, options);
    }
    case 'textSpaces': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().removeExtraSpaces(input, options);
      }
      const { removeExtraSpaces } = await import('../engines/text/textTools');
      return removeExtraSpaces(input, options);
    }
    case 'textSort': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().sortTextLines(input, options);
      }
      const { sortTextLines } = await import('../engines/text/textTools');
      return sortTextLines(input, options);
    }
    case 'textDiff': {
      const { diffText } = await import('../engines/text/textTools');
      return diffText(input, options.compareText || '', options);
    }
    case 'textLorem': {
      const { generateLoremIpsum } = await import('../engines/text/textTools');
      return generateLoremIpsum(options);
    }
    case 'textSlug': {
      const { generateSlug } = await import('../engines/text/textTools');
      return generateSlug(input, options);
    }
    case 'textKeywords': {
      if (useWorker) {
        const { getTextWorker } = await import('../workers/textWorkerClient');
        return getTextWorker().analyzeKeywordDensity(input, options);
      }
      const { analyzeKeywordDensity } = await import('../engines/text/textTools');
      return analyzeKeywordDensity(input, options);
    }
    case 'textReadingTime': {
      const { calculateReadingTime } = await import('../engines/text/textTools');
      return calculateReadingTime(input, options);
    }
    case 'textMdToHtml': {
      const { markdownToHtml } = await import('../engines/text/textTools');
      return markdownToHtml(input);
    }
    case 'textHtmlToMd': {
      const { htmlToMarkdown } = await import('../engines/text/textTools');
      return htmlToMarkdown(input);
    }
    case 'textReverse': {
      const { reverseText } = await import('../engines/text/textTools');
      return reverseText(input, options);
    }
    default:
      return { ok: false, error: `No text engine registered for "${tool.engine}".` };
  }
}

export async function createZipFromResults(results, zipName = 'westmere-tools-results.zip') {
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
