/** Y-22 · Ay sonu — karne. */
const { addMany, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ink', state: 'premium',
  async run(v) {
    await intro(v, { lines: ['Ay sonu.', '<b>Param yok.</b>'], sub: 'KAPAMETRE’yi açtım.', sell: 'KAPAMETRE: elindekileri yazıyorsun, <b>kaç paralık olduğunu</b> söylüyor.' });
    await addMany(v, [I.bisiklet], { speed: 1.5 });
    await v.caption('Bisiklet, oyun konsolu, kol saati…', 0);
    await addMany(v, [I.konsol, I.saat], { speed: 3 });
    const home = await readHome(v);
    await v.spot(v.text(home.line), 0);
    await v.caption(`Param yok ama <b>${home.line.replace('adamsın', 'adamım')}</b>`, 0);
    await v.sec(2.8);
    await outro(v, { cta: 'Ay sonunda moral lazım. <b>KAPAMETRE’yi ücretsiz indir.</b>', endLine: 'Ay sonunda moral lazım. Ücretsiz indir.' });
    return { line: home.line };
  },
};
