/** Y-21 · Taşınırken fark ettim — toplam ve kategori dökümü. */
const { addMany, intro, outro, worth, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ivory', state: 'premium',
  async run(v, vals) {
    await intro(v, {
      lines: ['Taşınırken yazdım:', `bu ev <b>${worth(vals.line) || '…'}</b>`, 'eşyayla doluymuş.'],
      sub: 'Beş eşya. KAPAMETRE’ye tek tek yazdım.',
      sell: 'KAPAMETRE: eşyanı yazıyorsun, <b>kaç para ettiğini</b> çıkarıyor.',
    });
    await addMany(v, [I.koltuk], { speed: 1.5 });
    await v.caption('Koltuk, buzdolabı, çamaşır makinesi, televizyon, bilgisayar…', 0);
    await addMany(v, [I.buzdolabi, I.camasir, I.televizyon, I.laptop], { speed: 3.5, celebrate: 0.7 });
    const home = await readHome(v);
    await v.spot(v.text(home.line), 0);
    await v.caption(`Beş eşya: <b>${home.line.replace(' adamsın', '')}</b>`, 0);
    await v.sec(1.8);
    await v.S('spotOff');
    await v.scrollTo(v.text('Paran nerede duruyor?'), { align: 0.1, frames: 16 });
    await v.caption('Toplamını tutuyor, <b>neyin nerede durduğunu</b> gösteriyor.', 0);
    await v.sec(2.2);
    await outro(v, { cta: 'Taşınmayı bekleme. <b>KAPAMETRE’yi indir, evini say.</b>', endLine: 'Taşınmayı bekleme. İndir, evini say.' });
    return { line: home.line };
  },
};
