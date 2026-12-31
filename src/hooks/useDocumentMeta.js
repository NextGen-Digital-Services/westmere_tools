import { useEffect } from 'react';

function upsertMeta(attr, key, content) {
  if (!content) return;
  let tag = document.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href) {
  if (!href) return;
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function useDocumentMeta(title, description, canonicalPath) {
  useEffect(() => {
    if (title) document.title = title;
    if (description) upsertMeta('name', 'description', description);

    if (typeof window !== 'undefined') {
      const origin = window.location.origin;
      const url = canonicalPath ? `${origin}${canonicalPath}` : `${origin}${window.location.pathname}`;
      upsertCanonical(url);
      upsertMeta('property', 'og:title', title || document.title);
      if (description) upsertMeta('property', 'og:description', description);
      upsertMeta('property', 'og:type', 'website');
      upsertMeta('property', 'og:url', url);
    }
  }, [title, description, canonicalPath]);
}
