import * as Comlink from 'comlink';
import { formatJson, validateJson, minifyJson, jsonToCsv, csvToJson } from '../engines/developer/jsonTools';
import { base64Encode, base64Decode, urlEncode, urlDecode } from '../engines/developer/encodingTools';
import { hashText, hashBytes } from '../engines/developer/securityTools';
import { countText, removeDuplicateLines, removeExtraSpaces, sortTextLines, analyzeKeywordDensity } from '../engines/text/textTools';

const api = {
  formatJson,
  validateJson,
  minifyJson,
  jsonToCsv,
  csvToJson,
  base64Encode,
  base64Decode,
  urlEncode,
  urlDecode,
  hashText,
  hashBytes,
  countText,
  removeDuplicateLines,
  removeExtraSpaces,
  sortTextLines,
  analyzeKeywordDensity,
};

Comlink.expose(api);
