/**
 * Client-side SEO network lookups:
 * - DNS-over-HTTPS (Cloudflare / Google)
 * - IP Lookup (ipwho.is) with local private/reserved detection (zero network call!)
 */

export const DNS_RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'];

export function isValidDomain(domain = '') {
  const d = String(domain || '').trim().replace(/\.$/, '');
  return d.length > 0 && d.length <= 253 && /^(?!-)[a-zA-Z0-9-]{1,63}(?<!-)(\.(?!-)[a-zA-Z0-9-]{1,63}(?<!-))*$/.test(d);
}

export async function dnsLookup(domain, recordType = 'A', { provider = 'cloudflare', fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  const clean = String(domain || '').trim().replace(/^https?:\/\//i, '').split('/')[0];
  if (!isValidDomain(clean)) {
    return { ok: false, error: 'Enter a valid domain name (e.g. example.com).' };
  }
  const type = DNS_RECORD_TYPES.includes(recordType.toUpperCase()) ? recordType.toUpperCase() : 'A';
  const endpoint =
    provider === 'google'
      ? `https://dns.google/resolve?name=${encodeURIComponent(clean)}&type=${type}`
      : `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(clean)}&type=${type}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(endpoint, {
      headers: { accept: 'application/dns-json' },
      signal: controller.signal,
    });
    if (res.status === 429) {
      return { ok: false, error: 'Rate limit reached by DoH provider. Wait a moment and try again.' };
    }
    if (!res.ok) {
      return { ok: false, error: `DNS provider returned HTTP ${res.status}.` };
    }
    const data = await res.json();
    if (data.Status === 3) {
      return { ok: false, nxdomain: true, error: `Domain not found (NXDOMAIN): ${clean}` };
    }
    if (data.Status !== 0) {
      return { ok: false, error: `DNS query failed with status code ${data.Status}.` };
    }
    return {
      ok: true,
      domain: clean,
      type,
      provider: provider === 'google' ? 'Google DNS (dns.google)' : 'Cloudflare DNS (cloudflare-dns.com)',
      answers: (data.Answer || []).map((a) => ({ name: a.name, type: a.type, ttl: a.TTL, data: a.data })),
    };
  } catch (err) {
    if (err?.name === 'AbortError') return { ok: false, error: 'DNS lookup timed out.' };
    return { ok: false, offline: true, error: `Offline or network blocked (${err?.message || 'fetch failed'}).` };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Local detection of private, loopback, link-local, or reserved IPv4/IPv6 addresses.
 * Returns a descriptive label or null if public.
 */
export function classifyPrivateIp(ip = '') {
  const clean = String(ip || '').trim();
  if (!clean) return null;

  // IPv4
  const v4 = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number);
    if ([a, b, c, d].some((n) => n > 255)) return 'invalid';
    if (a === 10) return 'Private (RFC 1918: 10.0.0.0/8)';
    if (a === 127) return 'Loopback (127.0.0.0/8)';
    if (a === 169 && b === 254) return 'Link-local (169.254.0.0/16)';
    if (a === 172 && b >= 16 && b <= 31) return 'Private (RFC 1918: 172.16.0.0/12)';
    if (a === 192 && b === 168) return 'Private (RFC 1918: 192.168.0.0/16)';
    if (a === 100 && b >= 64 && b <= 127) return 'Carrier-grade NAT (100.64.0.0/10)';
    if (a === 0 || a >= 224) return 'Reserved / Multicast';
    return null;
  }

  // IPv6
  const low = clean.toLowerCase();
  if (low === '::1') return 'Loopback (IPv6 ::1)';
  if (low.startsWith('fe80:')) return 'Link-local (IPv6 fe80::/10)';
  if (low.startsWith('fc') || low.startsWith('fd')) return 'Unique local private (IPv6 fc00::/7)';
  return null;
}

export async function ipLookup(ip = '', { fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  const clean = String(ip || '').trim();
  if (clean) {
    const priv = classifyPrivateIp(clean);
    if (priv === 'invalid') {
      return { ok: false, error: 'Invalid IP address format.' };
    }
    if (priv) {
      return {
        ok: true,
        isPrivate: true,
        ip: clean,
        message: `${clean} is a ${priv} address (detected locally without any network request).`,
      };
    }
  }

  const url = clean ? `https://ipwho.is/${encodeURIComponent(clean)}` : 'https://ipwho.is/';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: controller.signal });
    if (res.status === 429) {
      return { ok: false, error: 'Rate limit reached on ipwho.is. Try again later.' };
    }
    if (!res.ok) {
      return { ok: false, error: `ipwho.is returned HTTP ${res.status}.` };
    }
    const data = await res.json();
    if (data.success === false) {
      return { ok: false, error: data.message || 'IP address not found or invalid.' };
    }
    return {
      ok: true,
      isPrivate: false,
      service: 'ipwho.is',
      ip: data.ip,
      type: data.type,
      country: data.country,
      region: data.region,
      city: data.city,
      isp: data.connection?.isp || data.connection?.org || '',
      timezone: data.timezone?.id || '',
      latitude: data.latitude,
      longitude: data.longitude,
    };
  } catch (err) {
    if (err?.name === 'AbortError') return { ok: false, error: 'IP lookup timed out.' };
    return { ok: false, offline: true, error: `Offline or network blocked (${err?.message || 'fetch failed'}).` };
  } finally {
    clearTimeout(timer);
  }
}
