/**
 * Documented remote adapter contracts for tools that CANNOT run honestly in a browser-only app
 * due to CORS, cross-origin redirect visibility, or headless browser screenshot requirements.
 *
 * Replace these functions with real backend API calls once a server endpoint is deployed.
 * Do NOT return mock data here.
 */

export const REMOTE_CONTRACTS = {
  'redirect-checker': {
    endpoint: 'POST /api/seo/redirects',
    request: { url: 'https://example.com' },
    response: { chain: [{ status: 301, url: '...', location: '...' }], finalUrl: '...' },
    reason: 'Browsers follow HTTP redirects opaquely and block reading cross-origin Location headers and intermediate status codes due to CORS.',
  },
  'website-status-checker': {
    endpoint: 'POST /api/seo/status',
    request: { url: 'https://example.com' },
    response: { status: 200, ok: true, responseTimeMs: 142, headers: {} },
    reason: 'Browsers cannot read HTTP status codes, headers, or uptime of arbitrary third-party websites without CORS permission.',
  },
  'website-screenshot': {
    endpoint: 'POST /api/seo/screenshot',
    request: { url: 'https://example.com', width: 1440, height: 900, fullPage: false },
    response: { imageUrl: 'https://...', contentType: 'image/png' },
    reason: 'Capturing a rendered screenshot of an external webpage requires a server-side headless browser (e.g. Playwright/Chromium).',
  },
};

export async function runRemoteTool(toolId) {
  const contract = REMOTE_CONTRACTS[toolId];
  return {
    ok: false,
    needsBackend: true,
    error: contract
      ? `${contract.reason} Expected backend contract: ${contract.endpoint}.`
      : 'This tool requires a backend server.',
  };
}
