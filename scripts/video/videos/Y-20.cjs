/** Y-20 · Story'ye atınca — paylaşım kartı. Cevap balonları canlandırmadır. */
const { addItem, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ink', state: 'premium',
  async run(v) {
    for (const it of [I.araba, I.laptop, I.saat]) await addItem(v, it, 'off');
    await v.frame(6);
    await intro(v, { lines: ['Karnemi', '<b>story’ye</b> attım.'], sub: 'KAPAMETRE karnesi. Gelen cevaplar:', sell: 'KAPAMETRE: neyin varsa yaz, <b>karneni paylaş.</b>' });
    const home = await readHome(v);
    await v.sec(0.6);
    await v.tap('Paylaş', { after: 22 });
    await v.caption('Yalnızca toplam ya da <b>dökümüyle.</b> Sen seçersin.', 0);
    await v.sec(1.0);
    await v.tap('Mal varlığıyla', { after: 30 });
    await v.tap('Sadece toplam', { after: 22 });
    const bub = (id, cls, top, html) => `<div id="${id}" class="bub ${cls}" style="top:${top}px">${html}</div>`;
    await v.S('layer', bub('b1', 'in', 800, 'Uygulamanın adı ne?') + bub('b2', 'in', 916, 'Benimki kaç çıkar?')
      + bub('b3', 'out', 1040, 'Adı <b>KAPAMETRE</b>. Neyin varsa yazıyorsun, kaç paralık olduğunu söylüyor.'));
    for (const id of ['#b1', '#b2', '#b3']) await v.S('set', id, { opacity: 0, y: 30, scale: 0.9 });
    await v.caption('Story’ye atınca gelenler:<small>canlandırma</small>', 0);
    for (const id of ['#b1', '#b2', '#b3']) {
      await v.S('anim', id, { opacity: 1, y: 0, scale: 1 }, 260, 'back');
      v.sfx('pop', 0.03);
      await v.sec(id === '#b3' ? 2.6 : 0.95);
    }
    for (const id of ['#b1', '#b2', '#b3']) await v.S('anim', id, { opacity: 0 }, 200);
    await outro(v, { cta: 'Sıra sende. <b>KAPAMETRE’yi indir, karneni çıkar.</b>', endLine: 'Sıra sende. İndir, karneni çıkar.' });
    return { line: home.line };
  },
};
