const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '../..');
const SITE = 'https://portafolio-web-theta-coral.vercel.app/';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('i18n:changed', () => { window.__i18nReady = true; });
  });
});

async function open(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__i18nReady === true);
}

async function jsonLd(page) {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks).toHaveLength(1);
  return JSON.parse(blocks[0]);
}

// [selector, textos en ES, textos en EN]
const HOME = [
  ['[data-i18n-html="projects.pos.solution"]',
    ['Flet', 'v0.2.25', '+2.800 tests', 'por peso y por monto', 'fiados configurables', 'redondeo legal', 'actualización en un clic', 'dos máquinas sigue pendiente'],
    ['Flet', 'v0.2.25', '2,800+ tests', 'by weight and by amount', 'configurable store credit', 'legal cash rounding', 'one-click updates', 'two machines is still pending']],
  ['[data-i18n="experience.pos.bullets.3"]',
    ['v0.2.25', '+2.800 tests', 'dos máquinas sigue pendiente'],
    ['v0.2.25', '2,800+ tests', 'two machines is still pending']],
  ['.project-card [data-i18n="projects.aura.status"]', ['v1.4.0 · en prueba cerrada'], ['v1.4.0 · in closed testing']],
  ['.carousel-slide [data-i18n="projects.aura.status"]', ['v1.4.0 · en prueba cerrada'], ['v1.4.0 · in closed testing']],
  ['[data-i18n-html="projects.aura.headline"]', ['+1.500'], ['1,500+']],
  ['[data-i18n-html="projects.aura.solution"]', ['La versión 1.4.0'], ['Version 1.4.0']],
  ['[data-i18n-html="projects.athena.headline"]', ['19', 'overlay OBS opcional', 'lector local'], ['19', 'optional OBS overlay', 'local reader']],
  ['[data-i18n-html="projects.fogwatch.headline"]', ['12', 'avisos de parches, eventos y códigos'], ['12', 'patch, event and code alerts']],
  ['[data-i18n-html="projects.finance.headline"]', ['47', 'endpoints', '10 tablas MySQL'], ['47', 'endpoints', '10 MySQL tables']],
  ['[data-i18n-html="projects.petpal.headline"]', ['+370', '70 archivos', '14 repositories'], ['370+', '70 files', '14 repositories']],
  ['[data-i18n-html="projects.minuta.solution"]', ['extracción por reglas', '26 tests', 'Nunca graba llamadas'], ['rule-based extraction', '26 tests', 'It never records calls']],
  ['[data-i18n="stack.langEnglishText"]', ['EF SET (59/100)'], ['EF SET (59/100)']],
  ['[data-i18n="certifications.item3Title"]', ['Inglés B2 (certificado EF SET)'], ['English B2 (EF SET certificate)']],
];

const STALE = /PySide|Postman|\b720\b|1[.,]414|\b1\.3\b(?!\.0)|68 (archivos|files)|desarrollo continuo|Continuously improving/;

test('la portada muestra los datos vigentes de cada proyecto en ES y EN, sin cifras añejas', async ({ page }) => {
  await open(page, '/');
  for (const [i, lang] of ['es', 'en'].entries()) {
    await page.click(`.lang-btn[data-lang="${lang}"]`);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    for (const row of HOME) {
      for (const text of row[i + 1]) await expect(page.locator(row[0])).toContainText(text);
    }
    expect(await page.locator('main').textContent()).not.toMatch(STALE);
  }
});

test('las páginas de Mi POS, Aura y PetPal muestran los datos vigentes en ES y EN', async ({ page }) => {
  const cases = [
    ['/apps/mi-pos/', 'main',
      ['por peso y por monto', 'Fiados configurables y redondeo legal', 'actualización en un clic', 'v0.2.25', 'más de 2.800 pruebas', 'dos máquinas sigue pendiente'],
      ['by weight and by amount', 'Configurable store credit and legal rounding', 'one-click updates', 'v0.2.25', 'more than 2,800 automated tests', 'two machines is still pending']],
    ['/apps/aura/', 'main', ['versión 1.4.0 en prueba cerrada', 'más de 1.500 pruebas'], ['version 1.4.0 in closed testing', 'more than 1,500 tests']],
    ['/apps/petpal/', 'main', ['14 repositories', 'Más de 370 tests automatizados, en 70 archivos'], ['14 repositories', 'More than 370 automated tests, across 70 files']],
  ];
  for (const [url, scope, es, en] of cases) {
    await open(page, url);
    for (const [lang, texts] of [['es', es], ['en', en]]) {
      await page.click(`.lang-btn[data-lang="${lang}"]`);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      for (const text of texts) await expect(page.locator(scope)).toContainText(text);
      expect(await page.locator(scope).textContent()).not.toMatch(STALE);
    }
  }
});

test('el JSON-LD de la portada describe el sitio y a la persona', async ({ page }) => {
  await open(page, '/');
  const graph = (await jsonLd(page))['@graph'];
  const byType = Object.fromEntries(graph.map((node) => [node['@type'], node]));
  expect(Object.keys(byType).sort()).toEqual(['Person', 'ProfilePage', 'WebSite']);
  const person = byType.Person;
  expect(byType.ProfilePage.mainEntity['@id']).toBe(person['@id']);
  expect(byType.WebSite.publisher['@id']).toBe(person['@id']);
  expect(person.address).toMatchObject({ addressLocality: 'Melipilla', addressCountry: 'CL' });
  expect(person.description).toContain('primer empleo formal en TI');
  expect(person.sameAs).toEqual([
    'https://github.com/Soofiaa',
    'https://www.linkedin.com/in/sofia-menzel-madrid/',
    'https://www.instagram.com/sofia.menzel.dev/',
  ]);
});

test('el JSON-LD de cada app usa datos reales y no declara precios, ratings ni usuarios', async ({ page }) => {
  for (const [slug, name, os, version] of [
    ['mi-pos', 'Mi POS', 'Windows', '0.2.25'],
    ['aura', 'Aura', 'Android', '1.4.0'],
    ['petpal', 'PetPal', 'Android', undefined],
  ]) {
    await open(page, `/apps/${slug}/`);
    const app = await jsonLd(page);
    expect(app).toMatchObject({ '@type': 'SoftwareApplication', name, operatingSystem: os, url: `${SITE}apps/${slug}/` });
    expect(app.softwareVersion).toBe(version);
    for (const key of ['offers', 'aggregateRating', 'review', 'interactionStatistic']) expect(app).not.toHaveProperty(key);
  }
});

test('el sitemap incluye todas las páginas canónicas, también /enlaces, con fecha válida', () => {
  const xml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf-8');
  const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  expect(locs).toEqual(['', 'apps/', 'apps/mi-pos/', 'apps/aura/', 'apps/petpal/', 'enlaces'].map((p) => SITE + p));
  const dates = [...xml.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map((m) => m[1]);
  expect(dates).toHaveLength(locs.length);
  for (const date of dates) expect(date >= '2026-12-30' && /^\d{4}-\d{2}-\d{2}$/.test(date)).toBe(true);
});

test('/apps/ y /apps/petpal/ comparten su propia imagen de 1200×630', async ({ page, request }) => {
  for (const [url, image] of [['/apps/', 'assets/apps-og.jpg'], ['/apps/petpal/', 'assets/petpal/og.jpg']]) {
    await open(page, url);
    for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      await expect(page.locator(selector)).toHaveAttribute('content', `${SITE}${image}?v=2`);
    }
    expect((await request.get(`/${image}`)).ok()).toBe(true);
    const size = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, `/${image}`);
    expect(size).toEqual([1200, 630]);
  }
});
