/**
 * Bir reklam videosunu üretir:  node scripts/video/render.cjs Y-02
 * Önce kayıtsız bir prova yapar (uygulamanın gösterdiği rakamları öğrenmek
 * için), sonra aynı senaryoyu kayda alır.
 */
const fs = require('fs');
const path = require('path');
const { Studio, ROOT } = require('./studio.cjs');

async function main() {
  const id = process.argv[2];
  const file = fs.readdirSync(path.join(__dirname, 'videos')).find((f) => f.startsWith(id));
  if (!file) throw new Error('senaryo yok: ' + id);
  const video = require(path.join(__dirname, 'videos', file));
  const base = path.join(ROOT, 'sosyal medya');
  const has = (dir) => fs.readdirSync(dir).find((f) => f.startsWith(id + '-'));
  let folder = has(base);
  if (!folder) {
    // Videosu ilk kez üretilen reklam bekleyenlerden üst klasöre taşınır.
    folder = has(path.join(base, 'bekleyenler'));
    if (!folder) throw new Error('klasör yok: ' + id);
    fs.renameSync(path.join(base, 'bekleyenler', folder), path.join(base, folder));
  }
  const out = path.join(base, folder, `${folder}.mp4`);
  const open = (capture) => Studio.open({ id, out, theme: video.theme, state: video.state || 'free', capture });
  let vals = {};
  if (video.dry !== false) {
    const d = await open(false);
    d.hasAds = (video.state || 'free') === 'free';
    await d.freeze();
    vals = (await video.run(d, {})) || {};
    await d.finish();
    console.log('prova:', JSON.stringify(vals));
  }
  const v = await open(true);
  v.hasAds = (video.state || 'free') === 'free';
  await v.freeze();
  const got = (await video.run(v, vals)) || {};
  for (const k of Object.keys(vals)) if (String(vals[k]) !== String(got[k])) console.log(`UYARI: ${k} provada ${vals[k]}, kayıtta ${got[k]}`);
  const res = await v.finish();
  console.log('bitti:', res.out, res.seconds.toFixed(1) + ' sn');
}

main().catch((e) => { console.error(e); process.exit(1); });
