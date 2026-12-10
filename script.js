// Resalta el link de navegación de la sección visible
const sections = document.querySelectorAll('main section[id]');
const navLinks = document.querySelectorAll('.site-header nav a');

const setActive = (id) => {
  navLinks.forEach(link => {
    link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
  });
};

if ('IntersectionObserver' in window && sections.length) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) setActive(entry.target.id);
    });
  }, { rootMargin: '-40% 0px -50% 0px' });

  sections.forEach(section => observer.observe(section));
}

// Menú de navegación en móvil (solo la portada lo tiene)
const navToggle = document.getElementById('nav-toggle');
const navLinksPanel = document.getElementById('nav-links');

if (navToggle && navLinksPanel) {
  const setMenuOpen = (open) => {
    navToggle.setAttribute('aria-expanded', String(open));
    navLinksPanel.classList.toggle('is-open', open);
  };

  navToggle.addEventListener('click', () => {
    setMenuOpen(navToggle.getAttribute('aria-expanded') !== 'true');
  });

  navLinksPanel.addEventListener('click', (e) => {
    if (e.target.closest('a')) setMenuOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      navToggle.focus();
    }
  });
}

// Toggle manual de modo claro/oscuro, con persistencia
const THEME_KEY = 'theme-preference';
const themeToggle = document.getElementById('theme-toggle');
const darkSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');

const isEffectivelyDark = () => {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'dark') return true;
  if (stored === 'light') return false;
  return darkSchemeQuery.matches;
};

const THEME_TOGGLE_LABELS = {
  es: { toDark: 'Cambiar a modo oscuro', toLight: 'Cambiar a modo claro' },
  en: { toDark: 'Switch to dark mode', toLight: 'Switch to light mode' },
};

const updateToggleUI = () => {
  const dark = isEffectivelyDark();
  const lang = document.documentElement.lang === 'en' ? 'en' : 'es';
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeToggle.setAttribute('aria-label', dark ? THEME_TOGGLE_LABELS[lang].toLight : THEME_TOGGLE_LABELS[lang].toDark);
};

if (themeToggle) {
  updateToggleUI();

  themeToggle.addEventListener('click', () => {
    const next = isEffectivelyDark() ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, next);
    document.documentElement.setAttribute('data-theme', next);
    updateToggleUI();
  });

  darkSchemeQuery.addEventListener('change', () => {
    if (!localStorage.getItem(THEME_KEY)) updateToggleUI();
  });

  // El idioma activo cambia el aria-label del toggle de tema
  document.addEventListener('i18n:changed', updateToggleUI);
}

// Envío del formulario de contacto vía fetch (Formspree), con fallback nativo sin JS
const CONTACT_FORM_LABELS = {
  es: {
    sending: 'Enviando...',
    success: '¡Gracias! Tu mensaje fue enviado, te responderé pronto.',
    error: 'Algo salió mal. Intenta de nuevo o escríbeme directo a soofiaa.menzel@gmail.com.',
  },
  en: {
    sending: 'Sending...',
    success: "Thanks! Your message was sent, I'll get back to you soon.",
    error: 'Something went wrong. Please try again or email me directly at soofiaa.menzel@gmail.com.',
  },
};

const contactForm = document.getElementById('contact-form');
if (contactForm) {
  const statusEl = document.getElementById('form-status');
  const submitBtn = contactForm.querySelector('button[type="submit"]');

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const lang = document.documentElement.lang === 'en' ? 'en' : 'es';
    const labels = CONTACT_FORM_LABELS[lang];

    statusEl.textContent = labels.sending;
    statusEl.classList.remove('form-status-success', 'form-status-error');
    submitBtn.disabled = true;

    try {
      const response = await fetch(contactForm.action, {
        method: 'POST',
        body: new FormData(contactForm),
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        statusEl.textContent = labels.success;
        statusEl.classList.add('form-status-success');
        contactForm.reset();
      } else {
        throw new Error('Form submission failed');
      }
    } catch (err) {
      statusEl.textContent = labels.error;
      statusEl.classList.add('form-status-error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

// Fachada del embed de Spotify: el iframe real solo se inserta al hacer clic
function initSpotifyFacade() {
  const facade = document.getElementById('spotify-facade');
  if (!facade) return;
  facade.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.src = facade.dataset.embedSrc;
    iframe.width = '100%';
    iframe.height = '152';
    iframe.frameBorder = '0';
    iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.title = facade.dataset.embedTitle;
    const wrapper = document.createElement('div');
    wrapper.className = 'spotify-embed';
    wrapper.setAttribute('tabindex', '-1');
    wrapper.appendChild(iframe);
    facade.replaceWith(wrapper);
    wrapper.focus();
  });
}
initSpotifyFacade();

// Carrusel circular de proyectos destacados (Mi POS, Aura, PetPal)
const carousel = document.getElementById('project-carousel');
if (carousel) {
  const track = carousel.querySelector('.carousel-track');
  const slides = [...carousel.querySelectorAll('.carousel-slide')];
  const dotsBox = carousel.querySelector('.carousel-dots');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let position = 1;
  let timer = null;

  // Clones en ambos extremos para girar sin rebobinar:
  // [clon PetPal, Mi POS, Aura, PetPal, clon Mi POS]
  const makeClone = (slide) => {
    const clone = slide.cloneNode(true);
    clone.classList.add('carousel-clone');
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; });
    return clone;
  };
  track.prepend(makeClone(slides[slides.length - 1]));
  track.append(makeClone(slides[0]));
  const all = [...track.querySelectorAll('.carousel-slide')];

  const render = (animate = true) => {
    const slide = all[position];
    if (!animate) track.style.transition = 'none';
    const offset = carousel.clientWidth / 2 - (slide.offsetLeft + slide.offsetWidth / 2);
    track.style.transform = `translateX(${offset}px)`;
    if (!animate) {
      void track.offsetWidth;
      track.style.transition = '';
    }
    all.forEach((item, j) => item.classList.toggle('is-active', j === position));
    slides.forEach((item, j) => {
      item.setAttribute('aria-hidden', String(j !== index));
      item.querySelectorAll('a').forEach((a) => { a.tabIndex = j === index ? 0 : -1; });
    });
    dots.forEach((dot, j) => dot.setAttribute('aria-current', String(j === index)));
  };

  const snapIfClone = () => {
    if (position === 0) { position = slides.length; render(false); }
    if (position === slides.length + 1) { position = 1; render(false); }
  };
  track.addEventListener('transitionend', (event) => {
    if (event.propertyName === 'transform') snapIfClone();
  });

  const goTo = (i) => {
    snapIfClone();
    if (i === slides.length) { index = 0; position = slides.length + 1; }
    else if (i === -1) { index = slides.length - 1; position = 0; }
    else { index = i; position = i + 1; }
    render();
    if (reducedMotion.matches) snapIfClone();
  };

  const dots = slides.map((slide, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'carousel-dot';
    dot.setAttribute('aria-label', slide.querySelector('h3').textContent);
    dot.addEventListener('click', () => { goTo(i); restart(); });
    dotsBox.appendChild(dot);
    return dot;
  });

  all.forEach((slide, p) => {
    slide.addEventListener('click', (event) => {
      if (p === position || event.target.closest('a')) return;
      goTo(index + Math.sign(p - position));
      restart();
    });
  });
  window.addEventListener('resize', () => render(false));

  const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
  const restart = () => {
    stop();
    if (!reducedMotion.matches) timer = setInterval(() => goTo(index + 1), 6000);
  };

  carousel.querySelector('[data-carousel-prev]').addEventListener('click', () => { goTo(index - 1); restart(); });
  carousel.querySelector('[data-carousel-next]').addEventListener('click', () => { goTo(index + 1); restart(); });
  let dragX = null; let dragged = false;
  carousel.addEventListener('pointerdown', (e) => { dragX = e.clientX; dragged = false; });
  carousel.addEventListener('pointerup', (e) => {
    if (dragX === null) return;
    const dx = e.clientX - dragX; dragX = null;
    if (Math.abs(dx) > 40) { dragged = true; goTo(index + (dx < 0 ? 1 : -1)); restart(); }
  });
  carousel.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
  carousel.addEventListener('mouseenter', stop);
  carousel.addEventListener('mouseleave', restart);
  carousel.addEventListener('focusin', stop);
  carousel.addEventListener('focusout', restart);

  render(false);
  restart();
}

// Copiar correo al portapapeles
const copyEmailBtn = document.getElementById('copy-email');
if (copyEmailBtn) {
  copyEmailBtn.addEventListener('click', async () => {
    const lang = document.documentElement.lang === 'en' ? 'en' : 'es';
    try { await navigator.clipboard.writeText('soofiaa.menzel@gmail.com'); }
    catch (e) { window.location.href = 'mailto:soofiaa.menzel@gmail.com'; return; }
    const span = copyEmailBtn.querySelector('span');
    const original = span.textContent;
    span.textContent = lang === 'en' ? 'Copied!' : '¡Copiado!';
    setTimeout(() => { span.textContent = original; }, 2000);
  });
}

// Filtros de proyectos por categoría
const filterBtns = document.querySelectorAll('.filter-btn');
if (filterBtns.length) {
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterBtns.forEach((b) => { b.classList.toggle('is-active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
      const f = btn.dataset.filter;
      document.querySelectorAll('.project-card').forEach((card) => {
        card.classList.toggle('is-filtered-out', f !== 'all' && card.dataset.category !== f);
      });
    });
  });
}
