const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('i18n:changed', () => { window.__i18nReady = true; });
  });
  await page.goto('/apps/mi-pos/');
  await page.waitForFunction(() => window.__i18nReady === true);
});

test('la página de Mi POS presenta el dolor, los precios y un único llamado a escribir', async ({ page }) => {
  await expect(page.locator('[data-i18n="miposPage.tagline"]'))
    .toHaveText('Cobra rápido, aunque se caiga internet');
  await expect(page.locator('#precios')).toContainText('$24.990 + IVA / mes');
  await expect(page.locator('#precios')).toContainText('$34.990 + IVA / mes');
  await expect(page.locator('#precios')).toContainText('$69.990 + IVA');
  await expect(page.locator('#precios')).toContainText('$349.990 + IVA');
  await expect(page.locator('#precios')).toContainText('$489.990 + IVA');

  const ctas = page.locator('a[href^="mailto:soofiaa.menzel@gmail.com"]');
  await expect(ctas).toHaveCount(2);
  for (const cta of await ctas.all()) {
    await expect(cta).toHaveText('Escríbeme por Mi POS');
    await expect(cta).toHaveAttribute('href', /subject=Consulta%20por%20Mi%20POS$/);
  }
});

test('la página de Mi POS usa capturas reales con texto alternativo y declara sus límites', async ({ page }) => {
  const shots = page.locator('#capturas .shot img');
  await expect(shots).toHaveCount(3);
  for (const img of await shots.all()) {
    expect(((await img.getAttribute('alt')) || '').length).toBeGreaterThan(10);
    await expect(img).toHaveAttribute('src', /^\/assets\/mi-pos\/.+\.webp$/);
  }
  await expect(page.locator('#caso')).toContainText('Región Metropolitana');
  await expect(page.locator('#transparencia')).toContainText('prueba completa en vivo con dos máquinas sigue pendiente');
  await expect(page.locator('#transparencia')).toContainText('no viene incluida en los precios');
});

test('la página de Mi POS cambia de idioma y de metadatos', async ({ page }) => {
  await expect(page).toHaveTitle(/Mi POS — Cobro rápido/);
  await page.click('.lang-btn[data-lang="en"]');
  await expect(page.locator('[data-i18n="miposPage.tagline"]'))
    .toHaveText('Check out fast, even if the internet goes down');
  await expect(page.locator('#precios')).toContainText('CLP $24,990 + VAT / month');
  await expect(page.locator('#precios')).toContainText('CLP $489,990 + VAT');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle(/Mi POS — Fast checkout/);
});

test('la portada y el índice de apps enlazan a la página de Mi POS', async ({ page }) => {
  await page.goto('/');
  await page.locator('a[href="apps/mi-pos/"]').click();
  await expect(page).toHaveURL(/\/apps\/mi-pos\/$/);
  await page.locator('nav a[href="/apps/"]').click();
  await expect(page).toHaveURL(/\/apps\/$/);
  await page.locator('.app-card', { hasText: 'Mi POS' }).click();
  await expect(page).toHaveURL(/\/apps\/mi-pos\/$/);
});
