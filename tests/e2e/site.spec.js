const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  // Espera a que i18n.js cargue i18n/i18n.json, registre el selector de idioma y aplique el idioma.
  await page.addInitScript(() => {
    document.addEventListener('i18n:changed', () => { window.__i18nReady = true; });
  });
  await page.goto('/');
  await page.waitForFunction(() => window.__i18nReady === true);
});

test('el formulario de contacto no se envía si falta el email', async ({ page }) => {
  await page.fill('#contact-name', 'Ada Lovelace');
  await page.fill('#contact-message', 'Hola, quiero conversar sobre una oportunidad.');

  const emailInput = page.locator('#contact-email');
  const urlBefore = page.url();

  await page.click('#contact-form button[type="submit"]');

  // La validación nativa del navegador bloquea el submit: seguimos en la misma página
  // y el campo email queda marcado como inválido.
  await expect(page).toHaveURL(urlBefore);
  await expect(emailInput).toHaveJSProperty('validity.valid', false);
});

test('el toggle de tema cambia data-theme y persiste tras recargar', async ({ page }) => {
  const html = page.locator('html');
  await expect(html).not.toHaveAttribute('data-theme', /.+/);

  await page.click('#theme-toggle');
  await expect(html).toHaveAttribute('data-theme', 'dark');

  await page.reload();
  await expect(html).not.toHaveAttribute('data-lang-loading', 'en');
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('el selector de idioma cambia el texto visible', async ({ page }) => {
  const viewProjects = page.locator('[data-i18n="hero.viewProjects"]');
  await expect(viewProjects).toHaveText('Ver proyectos');

  await page.click('.lang-btn[data-lang="en"]');
  await expect(viewProjects).toHaveText('View projects');
});

test('la tarjeta de Aura cambia de texto entre ES y EN', async ({ page }) => {
  const card = page.locator('.project-card', { has: page.locator('h3', { hasText: 'Aura' }) });
  await expect(card).toBeVisible();

  const headline = card.locator('[data-i18n-html="projects.aura.headline"]');
  const evidenceTitle = card.locator('[data-i18n="projects.aura.evidenceTitle"]');
  const problem = card.locator('[data-i18n-html="projects.aura.problem"]');

  await expect(headline).toContainText('sin cuenta ni servidor');
  await expect(evidenceTitle).toHaveText('Qué hay detrás de la app');
  await expect(problem).toContainText('Problema:');

  await page.click('.lang-btn[data-lang="en"]');
  await expect(headline).toContainText('no account or server');
  await expect(evidenceTitle).toHaveText('Behind the app');
  await expect(problem).toContainText('Problem:');

  await page.click('.lang-btn[data-lang="es"]');
  await expect(evidenceTitle).toHaveText('Qué hay detrás de la app');
});

test('el modo oscuro guardado se aplica antes de que corra script.js, sin depender del esquema del SO', async ({ browser }, testInfo) => {
  // Simula: SO en modo claro, pero la persona eligió "oscuro" manualmente en una visita anterior.
  const context = await browser.newContext({
    colorScheme: 'light',
    baseURL: testInfo.project.use.baseURL,
  });
  await context.addInitScript(() => {
    localStorage.setItem('theme-preference', 'dark');
    // readyState pasa a "interactive" justo cuando termina el parseo del HTML,
    // ANTES de que se ejecuten los scripts con defer (como script.js). Si
    // data-theme ya está en "dark" en ese momento, quedó seteado por el script
    // inline del <head> y no por script.js -> no hay flash de tema incorrecto.
    document.addEventListener('readystatechange', () => {
      if (document.readyState === 'interactive' && window.__themeAtInteractive === undefined) {
        window.__themeAtInteractive = document.documentElement.getAttribute('data-theme');
      }
    });
  });

  const page = await context.newPage();
  await page.goto('/');

  const themeAtInteractive = await page.evaluate(() => window.__themeAtInteractive);
  expect(themeAtInteractive).toBe('dark');

  await context.close();
});

test('la fachada de Spotify se reemplaza por un iframe al hacer clic', async ({ page }) => {
  const facade = page.locator('#spotify-facade');
  await expect(facade).toBeVisible();

  await facade.click();

  await expect(facade).toHaveCount(0);

  const iframe = page.locator('.spotify-embed iframe');
  await expect(iframe).toHaveAttribute('src', /open\.spotify\.com/);

  const focusedHasWrapperClass = await page.evaluate(
    () => document.activeElement?.classList.contains('spotify-embed') ?? false
  );
  expect(focusedHasWrapperClass).toBe(true);
});

test('la portada muestra primero los proyectos y deja lo personal al final', async ({ page }) => {
  const ids = await page.locator('main > section').evaluateAll((els) => els.map((el) => el.id));
  expect(ids).toEqual(['hero', 'projects', 'experience', 'stack', 'educacion', 'about', 'personal', 'contact']);
  const projects = await page.locator('.project-card h3').allTextContents();
  expect(projects[0]).toBe('Mi POS');
});

test('en móvil el menú abre, navega y se cierra con Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const toggle = page.locator('#nav-toggle');
  const link = page.locator('#nav-links a[href="#experience"]');
  await expect(toggle).toBeVisible();
  await expect(link).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/#experience$/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(link).toBeHidden();

  await toggle.click();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('experiencia incluye el POS freelance y su estado no dice que está en uso', async ({ page }) => {
  const titles = page.locator('#experience .timeline-item h3');
  await expect(titles).toHaveText([
    'Desarrolladora freelance — Mi POS, entregado a cliente real',
    'Practicante en Desarrollo de Sistemas — Dental Laval Ltda.',
  ]);
  await expect(page.locator('.project-card [data-i18n="projects.pos.status"]')).toHaveText('Entregado a cliente');
  await expect(page.locator('#projects')).not.toContainText('en uso');
  await page.click('.lang-btn[data-lang="en"]');
  await expect(titles).toHaveText([
    'Freelance Developer — Mi POS, delivered to a real client',
    'Systems Development Intern — Dental Laval Ltda.',
  ]);
  await expect(page.locator('[data-i18n="stack.groups.testing"]')).toHaveText('Testing & CI');
});

test('las fuentes se sirven desde el propio sitio, sin pedir nada a Google Fonts', async ({ page }) => {
  const external = [];
  page.on('request', (req) => { if (/fonts\.(googleapis|gstatic)\.com/.test(req.url())) external.push(req.url()); });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('800 1em "Bricolage Grotesque"'))).toBe(true);
  expect(await page.evaluate(() => document.fonts.check('400 1em "Instrument Sans"'))).toBe(true);
  expect(external).toEqual([]);
});

test('el carrusel de proyectos destacados avanza con las flechas', async ({ page }) => {
  const carousel = page.locator('#project-carousel');
  await carousel.scrollIntoViewIfNeeded();
  await expect(carousel.locator('.carousel-slide:not(.carousel-clone)')).toHaveCount(3);
  await expect(carousel.locator('.carousel-slide:not(.carousel-clone)').first()).toContainText('Mi POS');

  await carousel.locator('[data-carousel-next]').click();
  await expect(carousel.locator('.carousel-slide:not(.carousel-clone)').nth(1)).toHaveClass(/is-active/);
  await expect(carousel.locator('.carousel-slide:not(.carousel-clone)').nth(1)).toContainText('Aura');
  await expect(carousel.locator('.carousel-slide:not(.carousel-clone)').first()).not.toHaveClass(/is-active/);
});

test('el carrusel es circular: tras PetPal vuelve a Mi POS sin rebobinar', async ({ page }) => {
  const carousel = page.locator('#project-carousel');
  await carousel.scrollIntoViewIfNeeded();
  const real = carousel.locator('.carousel-slide:not(.carousel-clone)');
  for (let i = 0; i < 3; i++) {
    await carousel.locator('[data-carousel-next]').click();
    await page.waitForTimeout(700);
  }
  await expect(real.first()).toHaveClass(/is-active/);
  await carousel.locator('[data-carousel-prev]').click();
  await page.waitForTimeout(700);
  await expect(real.nth(2)).toHaveClass(/is-active/);
});

test('clic en captura y nombre del carrusel lleva a la página del proyecto', async ({ page }) => {
  const carousel = page.locator('#project-carousel');
  await carousel.scrollIntoViewIfNeeded();
  await expect(carousel.locator('.evidence-sticker')).toHaveCount(5);
  await carousel.locator('.carousel-slide:not(.carousel-clone)').first().locator('.carousel-title-link').click();
  await expect(page).toHaveURL(/apps\/mi-pos\/$/);
  await page.goBack();
  await carousel.scrollIntoViewIfNeeded();
  await carousel.locator('.carousel-slide:not(.carousel-clone)').first().locator('.carousel-media').click();
  await expect(page).toHaveURL(/apps\/mi-pos\/$/);
});

test('los proyectos se filtran por categoría y Athena y Fogwatch quedan en laboratorio', async ({ page }) => {
  await page.locator('.project-filters').scrollIntoViewIfNeeded();
  await page.locator('[data-filter="laboratorio"]').click();
  const visible = page.locator('.project-card:not(.is-filtered-out)');
  await expect(visible.locator('h3')).toHaveText(['Athena Bot', 'Fogwatch']);
  await page.locator('[data-filter="titulo"]').click();
  await expect(visible).toHaveCount(1);
  await expect(visible.first()).toContainText('Proyecto de título');
  await page.locator('[data-filter="all"]').click();
  await expect(visible).toHaveCount(9);
});

test('la tarjeta de Fogwatch va después de Athena y muestra sus 12 comandos en ES y EN', async ({ page }) => {
  await expect(page.locator('.project-card h3')).toHaveText([
    'Mi POS', 'Aura', 'PetPal', 'Plataforma de finanzas personales', 'Job-tracker', 'Minuta', 'BudgetDesk', 'Athena Bot', 'Fogwatch',
  ]);
  const card = page.locator('.project-card').last();
  await expect(card).toHaveAttribute('data-category', 'laboratorio');
  await expect(card.locator('.chips li')).toHaveText(['Python', 'discord.py', 'Docker']);
  await expect(card.locator('.project-links a')).toHaveCount(2);
  await expect(card.locator('a[href="https://soofiaa.github.io/fogwatch-dbd/"]')).toBeVisible();
  await expect(card.locator('a[href="https://github.com/Soofiaa/fogwatch-dbd"]')).toBeVisible();

  const cases = {
    es: {
      headline: '12comandos slash · avisos de parches, eventos y códigos',
      texts: ['Problema:', 'Solución:', 'Cómo funciona', 'español latinoamericano e inglés', 'con 12 comandos slash', 'consultar estadísticas y el meta', 'códigos disponibles con foto y vencimiento', 'estadísticas de jugador desde Steam', 'fuente, período y tamaño de muestra', 'idioma configurado del servidor', 'idioma de cada persona', 'servidor propio Debian', 'sus ajustes de ese servidor se borran', 'Ver sitio de Fogwatch', 'Ver en GitHub'],
    },
    en: {
      headline: '12slash commands · patch, event and code alerts',
      texts: ['Problem:', 'Solution:', 'How it works', 'Latin American Spanish and English', 'with 12 slash commands', 'look up stats and the meta', 'available codes with their image and expiration date', 'player stats from Steam', 'source, period and sample size', "server's configured language", "each person's language", 'my own Debian server', 'its settings for that server are deleted', 'Visit the Fogwatch site', 'View on GitHub'],
    },
  };
  for (const [lang, { headline, texts }] of Object.entries(cases)) {
    await page.click(`.lang-btn[data-lang="${lang}"]`);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(card.locator('.project-headline')).toHaveText(headline);
    for (const text of texts) await expect(card).toContainText(text);
    await expect(card).not.toContainText(/gratis|\bfree\b|DBD|tienda|\bshop\b|\bperks?\b/i);
  }
});

test('la tarjeta de Athena muestra sello, enlaces y privacidad igual que Fogwatch en ES y EN', async ({ page }) => {
  const card = page.locator('.project-card', { has: page.locator('h3', { hasText: 'Athena Bot' }) });
  const links = card.locator('.project-links a');
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute('href', 'https://soofiaa.github.io/athena-bot/');
  await expect(links.nth(1)).toHaveAttribute('href', 'https://github.com/Soofiaa/athena-bot');
  await expect(card.locator('.project-evidence li')).toHaveCount(4);

  const cases = {
    es: {
      status: 'Público y en línea 24/7',
      links: ['Ver sitio de Athena', 'Ver en GitHub'],
      privacy: 'Privacidad. Athena no lee el contenido de los mensajes, y si el bot sale de un servidor, sus ajustes de ese servidor se borran de inmediato.',
    },
    en: {
      status: 'Public and online 24/7',
      links: ['Visit the Athena site', 'View on GitHub'],
      privacy: 'Privacy. Athena does not read message content, and if the bot leaves a server, its settings for that server are deleted immediately.',
    },
  };
  for (const [lang, expected] of Object.entries(cases)) {
    await page.click(`.lang-btn[data-lang="${lang}"]`);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(card.locator('.project-status')).toHaveText(expected.status);
    await expect(links).toHaveText(expected.links);
    await expect(card.locator('.project-evidence li').last()).toHaveText(expected.privacy);
  }
});

test('la portada dice Melipilla, Chile y primer empleo formal en ES y EN', async ({ page }) => {
  const badge = page.locator('[data-i18n="hero.badge"]');
  const description = page.locator('meta[name="description"]');
  await expect(page).toHaveTitle(/Ingeniera en Ejecución Informática en Chile/);
  await expect(description).toHaveAttribute('content', /Melipilla, Chile.*primer empleo formal en TI/);
  await expect(badge).toContainText('Melipilla, Chile');
  await expect(badge).toContainText('Santiago/Providencia');
  await expect(badge).not.toContainText('Viña');

  await page.click('.lang-btn[data-lang="en"]');
  await expect(page).toHaveTitle(/Computer Systems Engineer in Chile/);
  await expect(description).toHaveAttribute('content', /Melipilla, Chile.*first formal IT job/);
  await expect(badge).toContainText('Melipilla, Chile');
  await expect(badge).not.toContainText('Viña');
});

test('las cifras del buscador y el estado de multi-caja coinciden en ES y EN', async ({ page }) => {
  const headline = page.locator('[data-i18n-html="projects.jobtracker.headline"]');
  const posCard = page.locator('[data-i18n-html="projects.pos.solution"]');
  const posBullet = page.locator('[data-i18n="experience.pos.bullets.3"]');
  await expect(headline).toContainText('15.539');
  await expect(headline).toContainText('15 fuentes');
  await expect(posCard).toContainText('dos máquinas sigue pendiente');
  await expect(posBullet).toContainText('dos máquinas sigue pendiente');

  await page.click('.lang-btn[data-lang="en"]');
  await expect(headline).toContainText('15,539');
  await expect(headline).toContainText('15 sources');
  await expect(posCard).toContainText('two machines is still pending');
  await expect(posBullet).toContainText('two machines is still pending');
});

test('?lang=en abre en inglés, se mantiene al navegar y el selector puede volver a ES', async ({ page }) => {
  const html = page.locator('html');
  await page.goto('/?lang=en');
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(page.locator('[data-i18n="hero.viewProjects"]')).toHaveText('View projects');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://portafolio-web-theta-coral.vercel.app/');

  await page.goto('/apps/');
  await expect(html).toHaveAttribute('lang', 'en');

  await page.goto('/?lang=en');
  await expect(html).toHaveAttribute('lang', 'en');
  await page.click('.lang-btn[data-lang="es"]');
  await expect(html).toHaveAttribute('lang', 'es');
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page.locator('[data-i18n="hero.viewProjects"]')).toHaveText('Ver proyectos');
});

test('la página de enlaces declara imagen y tarjeta para compartir', async ({ page }) => {
  await page.goto('/enlaces.html');
  const image = 'https://portafolio-web-theta-coral.vercel.app/assets/og-image.jpg';
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', image);
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
});
