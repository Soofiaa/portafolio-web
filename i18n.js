// Sistema de traducción ES/EN — carga i18n/i18n.json (ambos idiomas en un
// solo archivo), aplica el idioma activo a [data-i18n] / [data-i18n-html] /
// [data-i18n-placeholder] / [data-i18n-alt] / [data-i18n-aria-label], meta tags y <html lang>.
(function () {
  const STORAGE_KEY = 'lang-preference';
  const DEFAULT_LANG = 'es';
  let translations = null;

  function getNested(obj, path) {
    return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined) ? acc[key] : undefined, obj);
  }

  function applyLang(lang) {
    const dict = translations && translations[lang];
    if (!dict) return;

    document.documentElement.lang = lang;
    document.documentElement.removeAttribute('data-lang-loading');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const value = getNested(dict, el.getAttribute('data-i18n'));
      if (typeof value === 'string') el.textContent = value;
    });

    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const value = getNested(dict, el.getAttribute('data-i18n-html'));
      if (typeof value === 'string') el.innerHTML = value;
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const value = getNested(dict, el.getAttribute('data-i18n-placeholder'));
      if (typeof value === 'string') el.setAttribute('placeholder', value);
    });

    document.querySelectorAll('[data-i18n-alt]').forEach((el) => {
      const value = getNested(dict, el.getAttribute('data-i18n-alt'));
      if (typeof value === 'string') el.setAttribute('alt', value);
    });

    document.querySelectorAll('[data-i18n-src]').forEach((el) => {
      const value = getNested(dict, el.getAttribute('data-i18n-src'));
      if (typeof value === 'string') el.setAttribute('src', value);
    });

    document.querySelectorAll('[data-i18n-href]').forEach((el) => {
      const value = getNested(dict, el.getAttribute('data-i18n-href'));
      if (typeof value === 'string') el.setAttribute('href', value);
    });

    // Las subpáginas declaran su propio bloque de metadatos con data-i18n-meta en <html>.
    const metaKey = document.documentElement.getAttribute('data-i18n-meta');
    const meta = (metaKey && getNested(dict, metaKey)) || dict.meta;
    if (meta) {
      document.title = meta.title;
      const setMetaContent = (selector, value) => {
        const el = document.querySelector(selector);
        if (el && typeof value === 'string') el.setAttribute('content', value);
      };
      setMetaContent('meta[name="description"]', meta.description);
      setMetaContent('meta[property="og:title"]', meta.title);
      setMetaContent('meta[property="og:description"]', meta.description);
    }

    document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
      const value = getNested(dict, el.getAttribute('data-i18n-aria-label'));
      if (typeof value === 'string') el.setAttribute('aria-label', value);
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    });

    document.dispatchEvent(new CustomEvent('i18n:changed', { detail: { lang } }));
  }

  // ?lang=en / ?lang=es permite compartir un enlace que abre en ese idioma.
  function getUrlLang() {
    const lang = new URLSearchParams(location.search).get('lang');
    return lang === 'en' || lang === 'es' ? lang : null;
  }

  // Al elegir idioma a mano se quita ?lang= de la URL: si no, al recargar ganaría el enlace.
  function clearUrlLang() {
    const url = new URL(location.href);
    if (!url.searchParams.has('lang')) return;
    url.searchParams.delete('lang');
    history.replaceState(history.state, '', url);
  }

  function initLangToggle() {
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.lang;
        localStorage.setItem(STORAGE_KEY, lang);
        clearUrlLang();
        applyLang(lang);
      });
    });
  }

  fetch('/i18n/i18n.json')
    .then((r) => r.json())
    .then((data) => {
      translations = data;
      const urlLang = getUrlLang();
      // Se guarda para que el idioma del enlace se mantenga al pasar a otras páginas.
      if (urlLang) localStorage.setItem(STORAGE_KEY, urlLang);
      const stored = urlLang || localStorage.getItem(STORAGE_KEY);
      const initialLang = stored === 'en' || stored === 'es' ? stored : DEFAULT_LANG;
      initLangToggle();
      applyLang(initialLang);
    })
    .catch((err) => {
      console.error('No se pudieron cargar las traducciones:', err);
      document.documentElement.removeAttribute('data-lang-loading');
    });
})();
