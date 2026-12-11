/**
 * WikiScope — Defensive HTML Sanitizer & Normalizer
 * Aturan keamanan:
 * 1. Render HTML HANYA jika backend mengirim `htmlSanitized === true`.
 * 2. Normalisasi URL gambar/tautan protocol-relative `//...` -> `https://...`.
 * 3. Tulis ulang tautan relatif `/wiki/...` menjadi URL lengkap Wikipedia sesuai bahasa, target=_blank rel=noopener noreferrer.
 * 4. Hapus elemen berisiko (script, iframe, object, embed, form, event handler on*, javascript: URI).
 */

export function sanitizeAndRenderArticleHtml({ html, htmlSanitized, lang = 'en' }) {
  const container = document.createElement('div');
  container.className = 'wikiscope-article text-sm leading-relaxed text-[var(--sci-text)]';

  if (htmlSanitized !== true || typeof html !== 'string' || !html.trim()) {
    const warn = document.createElement('p');
    warn.className =
      'sci-subcard p-4 text-xs font-semibold text-[var(--sci-text-secondary)]';
    warn.textContent =
      'Konten HTML artikel lengkap tidak bertanda htmlSanitized === true sehingga hanya ringkasan aman yang ditampilkan.';
    container.appendChild(warn);
    return container;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // Hapus tag berbahaya dan elemen edit Wikipedia yang tidak relevan
  doc
    .querySelectorAll('script, style, iframe, object, embed, form, input, button, textarea, select')
    .forEach((el) => el.remove());

  const safeLang = encodeURIComponent(lang || 'en');

  // Bersihkan atribut & perbaiki src/href
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }

    if (el.tagName === 'IMG') {
      const src = el.getAttribute('src') || '';
      if (src.startsWith('//')) {
        el.setAttribute('src', `https:${src}`);
      } else if (src.startsWith('/')) {
        el.setAttribute('src', `https://${safeLang}.wikipedia.org${src}`);
      }
      el.removeAttribute('srcset');
      el.setAttribute('loading', 'lazy');
      el.setAttribute('referrerpolicy', 'no-referrer');
    }

    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || '';
      if (href.startsWith('//')) {
        el.setAttribute('href', `https:${href}`);
      } else if (href.startsWith('/wiki/')) {
        el.setAttribute('href', `https://${safeLang}.wikipedia.org${href}`);
      } else if (href.startsWith('/')) {
        el.setAttribute('href', `https://${safeLang}.wikipedia.org${href}`);
      }
      if (!href.startsWith('#')) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    }
  });

  while (doc.body.firstChild) {
    container.appendChild(doc.body.firstChild);
  }
  return container;
}
