#!/usr/bin/env node
/* global __dirname */
/* eslint-disable no-console */
// Ham kareleri (shots.cjs) başlıklı 1080x1920 mağaza görsellerine çevirir.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const RAW = process.argv[2];
const OUT = process.argv[3];
const FONT_DIR = path.join(ROOT, 'node_modules', '@expo-google-fonts');
const face = (family, pkg, weightName, weight) => {
  const data = fs.readFileSync(path.join(FONT_DIR, pkg, weightName, `${family}_${weightName}.ttf`));
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/ttf;base64,${data.toString('base64')}) format('truetype');}`;
};
const FONTS = face('Fraunces', 'fraunces', '500Medium', 500) + face('Inter', 'inter', '500Medium', 500);
const img = (name) => 'data:image/png;base64,' + fs.readFileSync(path.join(RAW, name + '.png')).toString('base64');
const SHOTS = [
  ['01-karnem', 'home', 'Kaç paralık adamsın?', 'Elindekilerin toplamı tek ekranda.'],
  ['02-mal-varligi', 'assets', 'Neyin var, yaz.', 'Altın, araba, telefon, yüzük… hepsi listede.'],
  ['03-ekle', 'celebration-b', 'Altın ekle, altın yağsın.', 'Her kalemin kendi kutlaması var.'],
  ['04-kar-zarar', 'detail', 'Kâr mı ettin, zarar mı?', 'Her alımın getirisi ayrı ayrı.'],
  ['05-paylas', 'share-detailed', 'Düşman çatlat.', 'Karneni story olarak paylaş.'],
  ['06-turler', 'add-type', 'Fiyatı biz takip ederiz.', 'Altın, döviz, kripto. Otomatik güncelleme Premium’da.'],
];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [file, raw, title, sub] of SHOTS) {
    await p.setContent(`<!doctype html><meta charset="utf-8"><style>${FONTS}
      html,body{margin:0}
      body{width:1080px;height:1920px;overflow:hidden;background:radial-gradient(circle at 50% 18%, #2A241C 0%, #14120F 62%);position:relative}
      .frame{position:absolute;inset:26px;border:1.5px solid rgba(209,178,122,.28);border-radius:22px}
      h1{font:500 78px/1.08 Fraunces;color:#F3EBDD;margin:0;letter-spacing:-1.2px;text-align:center}
      p{font:500 34px/1.3 Inter;color:#D1B27A;margin:22px 0 0;text-align:center}
      .head{position:absolute;top:120px;left:70px;right:70px}
      .phone{position:absolute;left:140px;top:430px;width:800px;height:1600px;border-radius:54px 54px 0 0;overflow:hidden;
        border:10px solid #2E2820;border-bottom:none;box-shadow:0 30px 90px rgba(0,0,0,.55);background:#F5F1E8}
      .phone img{width:100%;display:block}
    </style><div class="frame"></div>
    <div class="head"><h1>${title}</h1><p>${sub}</p></div>
    <div class="phone"><img src="${img(raw)}"></div>`);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(OUT, file + '.png') });
    console.log('yazıldı', file);
  }
  await b.close();
})();
