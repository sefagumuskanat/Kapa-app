#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Mağaza ekran görüntülerinin HAM kareleri (400x800 @2.7 = 1080x2160).
 *
 * Uygulamanın web sürümünü tarayıcıda gezer: kayıt olur, örnek listeyi yükler
 * ve ekranları çeker. Önce web sürümü derlenip 8123 kapısından sunulmalı:
 *   CI=1 npx expo export --platform web --output-dir /tmp/kapa-web
 *   npx http-server /tmp/kapa-web -p 8123 -s &
 *   node scripts/store/shots.cjs /tmp/kapa-ham
 *   node scripts/store/compose.cjs /tmp/kapa-ham store/ekran-goruntuleri
 */
const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 2.7 });
  const p = await ctx.newPage();
  p.on('dialog', (d) => d.accept());
  const shot = async (name, wait = 700) => { await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${name}.png` }); };
  const tap = async (text, opts = {}) => {
    const l = p.getByText(text, { exact: opts.exact ?? true });
    await (opts.last ? l.last() : l.first()).click({ timeout: 8000 });
    await p.waitForTimeout(opts.wait ?? 600);
  };
  const tab = async (name, wait = 1200) => { await p.getByRole('tab', { name }).click({ timeout: 8000 }); await p.waitForTimeout(wait); };
  const step = async (name, fn) => { try { await fn(); } catch (e) { console.log('ADIM HATASI', name, String(e).split('\n')[0]); await p.screenshot({ path: `${out}/_err-${name}.png` }); } };
  const back = async () => { await p.getByLabel('Geri').last().click({ timeout: 5000 }); await p.waitForTimeout(800); };
  const skipAd = async () => { const s = p.getByText('Şimdilik geç'); try { await s.waitFor({ timeout: 9000 }); await s.click(); await p.waitForTimeout(900); } catch {} };

  await p.goto('http://localhost:8123/');
  await p.waitForTimeout(2500);
  await shot('onboarding');
  await tap('Boş ver, geç');
  await tap('Kayıt olalım');
  await p.getByPlaceholder('Mehmet').fill('Deniz');
  await p.getByPlaceholder('1990').fill('1990');
  const body = await p.evaluate(() => document.body.innerText);
  const m = body.match(/(\d+) \+ (\d+) kaç eder/);
  await p.getByPlaceholder('?').fill(String(Number(m[1]) + Number(m[2])));
  await tap('Listeden seç');
  await p.getByPlaceholder(/Meslek ara/).fill('yazılım');
  await p.waitForTimeout(500);
  await tap('Yazılım Geliştirici');
  await tap('Başlayalım', { wait: 1500 });
  await tab('Ayarlar');
  await tap('Örnek listeyi yükle', { wait: 2500 });
  await tab('Karnem', 2500);
  // Hatırlatma şeridini kapat: ilk kare temiz olsun.
  await step('banner', async () => { await p.getByLabel(/Kapat|kapat/).first().click({ timeout: 2500 }); });
  await shot('home');
  await tab('Mal Varlığım', 1200);
  await shot('assets');
  await tab('Sıralama', 1200);
  await shot('ranking');
  await step('detail', async () => {
    await tab('Mal Varlığım');
    await p.getByLabel(/^Bitcoin,/).first().click();
    await p.waitForTimeout(1500);
    await shot('detail');
    await back();
  });
  await step('share', async () => {
    await tab('Karnem', 1500);
    await p.getByLabel('Paylaş').first().click({ timeout: 6000 });
    await p.waitForTimeout(1000);
    await skipAd();
    await shot('share');
    await step('share2', async () => { await tap('Mal varlığıyla', { wait: 1200 }); await shot('share-detailed'); });
    await back();
  });
  await step('add', async () => {
    await p.getByLabel('Varlık ekle').last().click();
    await p.waitForTimeout(1200);
    await skipAd();
    await shot('add-group');
    await p.getByLabel('Altın ekle').click();
    await p.waitForTimeout(900);
    await shot('add-type');
    await p.getByText('Çeyrek Altın', { exact: true }).last().click({ timeout: 6000 });
    await p.waitForTimeout(900);
    await tap('Yeni tarih');
    await tap('Devam', { wait: 1500 });
    await p.getByLabel('Toplam güncel değeri').last().fill('9500');
    await p.getByText('Valla hatırlamıyorum').last().click();
    await p.waitForTimeout(400);
    await p.getByText(/Ekle gitsin/).last().click({ timeout: 6000 });
    await p.waitForTimeout(650);
    await p.screenshot({ path: `${out}/celebration-a.png` });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/celebration-b.png` });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/celebration-c.png` });
  });
  console.log('bitti');
  await b.close();
})().catch((e) => { console.error(String(e).split('\n').slice(0, 6).join('\n')); process.exit(1); });
