#!/usr/bin/env node
/* global __dirname */
/* eslint-disable no-console */
/**
 * KAPAMETRE kimlik görsellerini üretir (PNG).
 *
 * Önce `python3 scripts/brand/generate.py` çalışmış olmalı; bu betik oradan
 * çıkan SVG'leri tarayıcıda çizip ekran görüntüsünü alır. Playwright gerekir
 * (depo bağımlılığı değil; `npm i -g playwright` ya da hazır kurulu ortam).
 *
 * Çıktı:
 *   assets/icon.png, adaptive-icon.png, adaptive-icon-mono.png, splash.png, favicon.png
 *   brand/png/*.png            logoların PNG hâlleri
 *   brand/store/*.png          Play Store simgesi ve öne çıkan görsel
 *   brand/kimlik-sayfasi.png   tek sayfalık kimlik özeti
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const LOGO = path.join(ROOT, 'brand', 'logo');
const FONT_DIR = path.join(ROOT, 'node_modules', '@expo-google-fonts');

const C = {
  ink: '#14120F',
  inkRaised: '#26211A',
  ivory: '#F5F1E8',
  card: '#FFFDF9',
  onInk: '#F3EBDD',
  gold: '#B8935A',
  goldOnInk: '#D1B27A',
  goldText: '#7A5A1E',
  text: '#17140F',
  green: '#1E5B45',
  red: '#8E2B2B',
  sunken: '#EFE9DC',
};

/** SVG'yi verilen genişlikte gömülebilir hâle getirir. */
function svg(name, { width, height } = {}) {
  let source = fs.readFileSync(path.join(LOGO, name), 'utf8');
  const size = [width ? `width="${width}"` : '', height ? `height="${height}"` : ''].join(' ');
  source = source.replace(/ width="[\d.]+" height="[\d.]+"/, ` ${size}`);
  return source;
}

/** Tek renkli hâl (Android temalı simge): bütün dolgu ve çizgiler beyaz. */
function mono(source) {
  return source
    .replace(/<rect[^>]*\/>/, '')
    .replace(/(fill|stroke)="#[0-9A-Fa-f]{6}"/g, '$1="#FFFFFF"')
    .replace(/ opacity="[\d.]+"/g, '');
}

function fontFace(family, pkg, file, weight) {
  const data = fs.readFileSync(path.join(FONT_DIR, pkg, file.split('_')[1].replace('.ttf', ''), file));
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/ttf;base64,${data.toString('base64')}) format('truetype');}`;
}

const FONTS = [
  fontFace('Fraunces', 'fraunces', 'Fraunces_500Medium.ttf', 500),
  fontFace('Fraunces', 'fraunces', 'Fraunces_600SemiBold.ttf', 600),
  fontFace('Inter', 'inter', 'Inter_400Regular.ttf', 400),
  fontFace('Inter', 'inter', 'Inter_500Medium.ttf', 500),
  fontFace('Inter', 'inter', 'Inter_600SemiBold.ttf', 600),
].join('');

const page = (body, extra = '') =>
  `<!doctype html><meta charset="utf-8"><style>${FONTS}*{box-sizing:border-box}html,body{margin:0;background:transparent}` +
  `.center{display:flex;align-items:center;justify-content:center}${extra}</style><body>${body}</body>`;

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ deviceScaleFactor: 1 });
  const tab = await context.newPage();

  async function shot(file, width, height, body, extra, { transparent = true, fullPage = false } = {}) {
    await tab.setViewportSize({ width, height });
    await tab.setContent(page(body, extra));
    await tab.evaluate(() => document.fonts.ready);
    const target = path.join(ROOT, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    await tab.screenshot({ path: target, omitBackground: transparent, fullPage });
    console.log('yazıldı', file);
  }

  const box = (w, h, inner, style = '') =>
    `<div class="center" style="width:${w}px;height:${h}px;${style}">${inner}</div>`;
  const iconBg = `background:radial-gradient(circle at 50% 36%, ${C.inkRaised} 0%, ${C.ink} 68%)`;

  // --- Uygulama simgeleri ------------------------------------------------
  const iconMark = (size) => svg('simge-ikon.svg', { width: size, height: size }).replace(/<rect[^>]*\/>/, '');
  const markOnInk = (size) => svg('simge-koyu.svg', { width: size, height: size }).replace(/<rect[^>]*\/>/, '');
  await shot('assets/icon.png', 1024, 1024, box(1024, 1024, iconMark(740), iconBg), '', { transparent: false });
  // Uyarlanabilir simge: içerik ortadaki %66'lık güvenli alanda kalmalı.
  await shot('assets/adaptive-icon.png', 1024, 1024, box(1024, 1024, iconMark(600)));
  await shot('assets/adaptive-icon-mono.png', 1024, 1024, box(1024, 1024, mono(svg('simge-ikon.svg', { width: 600, height: 600 }))));
  await shot('assets/favicon.png', 96, 96, box(96, 96, svg('simge-sade-koyu.svg', { width: 84, height: 84 }).replace(/<rect[^>]*\/>/, ''), `background:${C.ink};border-radius:20px`));

  // Açılış görseli: Android 12+ ortadaki dairenin dışını kırpar; her şey o dairenin içinde.
  await shot(
    'assets/splash.png',
    1242,
    1242,
    box(
      1242,
      1242,
      `<div style="display:flex;flex-direction:column;align-items:center;margin-top:-30px">${svg('simge-acik.svg', { width: 330, height: 330 })}<div style="margin-top:-28px">${svg('yazi-acik.svg', { width: 500 })}</div></div>`,
    ),
  );

  // --- Logo PNG'leri -----------------------------------------------------
  const logos = [
    ['simge-acik.svg', 1024],
    ['simge-koyu.svg', 1024],
    ['simge-murekkep.svg', 1024],
    ['simge-fildisi.svg', 1024],
    ['yazi-acik.svg', 1600],
    ['yazi-koyu.svg', 1600],
    ['yazi-slogansiz-acik.svg', 1600],
    ['yazi-slogansiz-koyu.svg', 1600],
    ['logo-dikey-acik.svg', 1400],
    ['logo-dikey-koyu.svg', 1400],
    ['logo-yatay-acik.svg', 2000],
    ['logo-yatay-koyu.svg', 2000],
  ];
  for (const [source, width] of logos) {
    const target = source.replace('.svg', '.png');
    const raw = fs.readFileSync(path.join(LOGO, source), 'utf8');
    const [, w, h] = raw.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    const height = Math.round((width * Number(h)) / Number(w));
    await shot(`brand/png/${target}`, width, height, svg(source, { width, height }));
  }

  // --- Play Store --------------------------------------------------------
  await shot('brand/store/play-simge-512.png', 512, 512, box(512, 512, iconMark(370), iconBg), '', { transparent: false });
  await shot(
    'brand/store/play-one-cikan-1024x500.png',
    1024,
    500,
    `<div style="width:1024px;height:500px;position:relative;${iconBg};display:flex;align-items:center;justify-content:center;gap:36px">
       <div style="position:absolute;inset:18px;border:1px solid rgba(209,178,122,.3);border-radius:10px"></div>
       ${markOnInk(330)}
       ${svg('yazi-koyu.svg', { width: 470 })}
     </div>`,
    '',
    { transparent: false },
  );

  // --- Kimlik sayfası ----------------------------------------------------
  const swatch = (hex, name, role, dark) =>
    `<div class="sw"><div class="chip" style="background:${hex};${dark ? '' : 'border:1px solid rgba(23,20,15,.12)'}"></div>
       <b>${name}</b><span>${hex}</span><span>${role}</span></div>`;
  const sheetCss = `
    body{background:${C.ivory};color:${C.text};font:400 18px/1.5 Inter}
    .sheet{width:1600px;padding:88px 96px 96px}
    h1{font:500 58px/1.1 Fraunces;margin:0 0 10px;letter-spacing:-1px}
    h2{font:600 13px Inter;letter-spacing:3px;color:${C.goldText};margin:76px 0 22px;text-transform:uppercase}
    h2:after{content:'';display:block;height:1px;background:rgba(23,20,15,.14);margin-top:14px}
    p{margin:0;color:rgba(23,20,15,.7);max-width:880px}
    .row{display:flex;gap:28px;align-items:stretch}
    .tile{flex:1;border-radius:14px;padding:44px;display:flex;align-items:center;justify-content:center;min-height:300px}
    .light{background:${C.card};border:1px solid rgba(23,20,15,.1)}
    .dark{background:${C.ink}}
    .cap{font:400 15px Inter;color:rgba(23,20,15,.62);margin-top:12px}
    .sw{flex:1;display:flex;flex-direction:column;gap:3px;font:400 14px Inter;color:rgba(23,20,15,.66)}
    .sw b{font:600 16px Inter;color:${C.text};margin-top:12px}
    .chip{height:112px;border-radius:10px}
    .type{flex:1;background:${C.card};border:1px solid rgba(23,20,15,.1);border-radius:14px;padding:36px 40px}
    .type small{font:600 12px Inter;letter-spacing:2.4px;color:${C.goldText};text-transform:uppercase}
    .icons{display:flex;gap:44px;align-items:flex-end}
    .icons figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:12px;font:400 14px Inter;color:rgba(23,20,15,.62)}
    ul{margin:0;padding-left:20px;color:rgba(23,20,15,.74)} li{margin:6px 0}
    .two{display:grid;grid-template-columns:1fr 1fr;gap:28px}
    .rule{background:${C.card};border:1px solid rgba(23,20,15,.1);border-radius:14px;padding:30px 36px}
    .rule b{font:600 15px Inter;letter-spacing:.4px}
  `;
  const iconTile = (size, radius, label) =>
    `<figure><div class="center" style="width:${size}px;height:${size}px;border-radius:${radius};${iconBg}">${iconMark(Math.round(size * 0.72))}</div>${label}</figure>`;

  await shot(
    'brand/kimlik-sayfasi.png',
    1600,
    1200,
    `<div class="sheet">
      <div style="display:flex;justify-content:space-between;align-items:flex-end">
        <div><h1>Kurumsal kimlik</h1><p>K.A.P.A. METRE — “Kaç Paralık Adam” ölçer. Sürüm 3.0</p></div>
        ${svg('simge-acik.svg', { width: 120, height: 120 })}
      </div>

      <h2>Logo</h2>
      <div class="row">
        <div class="tile light">${svg('logo-dikey-acik.svg', { height: 400 })}</div>
        <div class="tile dark">${svg('logo-dikey-koyu.svg', { height: 400 }).replace(/<rect[^>]*\/>/, '')}</div>
      </div>
      <p class="cap">Ana logo, alt alta: simge · <b>K.A.P.A.</b> · <b>METRE</b> · açıklama. Üç yazı satırı aynı genişliktedir. Açık zeminde mürekkep ve altın, koyu zeminde fildişi ve altın.</p>
      <div class="row" style="margin-top:28px">
        <div class="tile light" style="min-height:220px">${svg('logo-yatay-acik.svg', { width: 560 })}</div>
        <div class="tile dark" style="min-height:220px">${svg('logo-yatay-koyu.svg', { width: 560 }).replace(/<rect[^>]*\/>/, '')}</div>
      </div>
      <p class="cap">Yatay hâl: yalnızca yüksekliğin dar olduğu yerlerde (mağaza kapağı, antet). Yazı bloğu burada da alt altadır.</p>

      <h2>Simge</h2>
      <div class="row">
        <div class="tile light" style="flex:1.1">${svg('simge-acik.svg', { width: 260, height: 260 })}</div>
        <div class="tile dark" style="flex:1.1">${markOnInk(260)}</div>
        <div class="tile light" style="flex:.8;flex-direction:column;gap:18px">${svg('simge-sade-acik.svg', { width: 84, height: 84 })}<span class="cap" style="margin:0">Sade hâl · 72 px altı</span></div>
        <div class="rule" style="flex:1.6">
          <b>Ne anlatıyor</b>
          <ul style="margin-top:10px">
            <li><b>Kadran:</b> altı açık ölçü yayı ve çentikler — adın “metre”si.</li>
            <li><b>K.A. / P.A.:</b> kadranın ölçtüğü şey — Kaç Paralık Adam.</li>
            <li><b>İbre ucu:</b> sağ üstteki kama — ölçüm yapıldı, sonuç iyi.</li>
          </ul>
        </div>
      </div>

      <h2>Yazı logosu</h2>
      <div class="row">
        <div class="tile light" style="min-height:260px">${svg('yazi-acik.svg', { width: 400 })}</div>
        <div class="tile dark" style="min-height:260px">${svg('yazi-koyu.svg', { width: 400 })}</div>
        <div class="tile light" style="min-height:260px;flex-direction:column;gap:14px">${svg('yazi-slogansiz-acik.svg', { width: 190 })}<span class="cap" style="margin:0">Slogansız · 200 px altı</span></div>
      </div>
      <p class="cap">Yazılış: üstte <b>K.A.P.A.</b>, altında <b>METRE</b>, en altta <b>KAÇ PARALIK ADAMSIN?</b> Noktalar KAPA’nın bir kısaltma olduğunu söyler ve her zaman altındır. Düz metinde (mağaza adı, cümle içi) <b>KAPAMETRE</b> yazılır.</p>

      <h2>Renk</h2>
      <div class="row">
        ${swatch(C.ink, 'Mürekkep', 'Koyu zemin, ana düğme', true)}
        ${swatch(C.ivory, 'Fildişi', 'Ana zemin')}
        ${swatch(C.card, 'Kâğıt', 'Kart')}
        ${swatch(C.gold, 'Altın', 'Tek vurgu: çizgi, simge', true)}
        ${swatch(C.goldOnInk, 'Açık altın', 'Koyu zeminde altın', true)}
        ${swatch(C.goldText, 'Koyu altın', 'Açık zeminde altın yazı', true)}
        ${swatch(C.green, 'Zümrüt', 'Yalnızca kâr', true)}
        ${swatch(C.red, 'Bordo', 'Yalnızca zarar, uyarı', true)}
      </div>

      <h2>Yazı tipi</h2>
      <div class="row">
        <div class="type"><small>Başlık ve rakam · Fraunces</small>
          <div style="font:600 64px/1.15 Fraunces;letter-spacing:-1.2px;margin-top:14px">6.750.401 ₺</div>
          <div style="font:500 26px Fraunces;color:rgba(23,20,15,.7)">6,8 milyon liralık adamsın</div></div>
        <div class="type"><small>Gövde ve etiket · Inter</small>
          <div style="font:500 22px Inter;margin-top:18px">Neyin var, yaz. Kaç para eder, biz söyleyelim.</div>
          <div style="font:400 17px Inter;color:rgba(23,20,15,.66);margin-top:8px">Altın, telefon, bisiklet, yüzük… aklına ne geliyorsa.</div>
          <div style="font:600 12px Inter;letter-spacing:2.2px;color:${C.goldText};margin-top:18px">ELİNDEKİLERİN TOPLAMI</div></div>
      </div>

      <h2>Uygulama simgesi</h2>
      <div class="icons">
        ${iconTile(200, '46px', 'Kare (iOS, mağaza)')}
        ${iconTile(160, '50%', 'Daire (Android)')}
        ${iconTile(96, '22px', '96 px')}
        ${iconTile(56, '13px', '56 px')}
        <div class="rule" style="flex:1;align-self:stretch"><b>Kural</b><ul style="margin-top:10px">
          <li>Simge her zaman mürekkep zemin üstünde altın kadran ve fildişi harflerdir.</li>
          <li>Simgede K.A. / P.A. dışında yazı ya da slogan olmaz.</li>
          <li>Simgede kalın çizgili “ikon” hâli kullanılır (simge-ikon.svg).</li></ul></div>
      </div>

      <h2>Kullanım</h2>
      <div class="two">
        <div class="rule"><b style="color:${C.green}">YAP</b><ul style="margin-top:10px">
          <li>Logonun çevresinde en az bir “K” harfi yüksekliği kadar boşluk bırak.</li>
          <li>Açık zeminde mürekkep, koyu zeminde fildişi hâli kullan.</li>
          <li>Altını tek vurgu olarak tut; ekranda bir tane “ağır” koyu yüzey olsun.</li>
          <li>Dil: samimi, esprili, sen diye konuşan. Görünüş ciddi, laf şakacı.</li></ul></div>
        <div class="rule"><b style="color:${C.red}">YAPMA</b><ul style="margin-top:10px">
          <li>Simgeyi döndürme, esnetme, gölge ya da parlama ekleme; harfleri kadranın dışına taşıma.</li>
          <li>Noktaları kaldırma; KAPA ile METRE’yi tek satıra dizme; satır sırasını değiştirme.</li>
          <li>Altının yanına ikinci bir parlak renk koyma.</li>
          <li>Banka, yatırım danışmanı ya da borsa gibi görünmeye çalışma.</li></ul></div>
      </div>
    </div>`,
    sheetCss,
    { transparent: false, fullPage: true },
  );

  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
