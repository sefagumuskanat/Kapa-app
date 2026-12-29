/** Y-01 · Çekmecedeki servet — yazarak ekleme, toplam. */
const { addMany, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ivory', state: 'premium',
  async run(v, vals) {
    await intro(v, {
      lines: ['Çekmecemde', `<b>${(vals.line || '…').replace(' liralık adamsın', ' lira')}</b>`, 'yatıyormuş.'],
      sub: 'KAPAMETRE’ye yazınca gördüm.',
      sell: 'KAPAMETRE: çekmecende ne varsa yazıyorsun, <b>kaç para ettiğini</b> gösteriyor.',
    });
    await addMany(v, [{ ...I.telefon, name: 'Eski telefon' }], { speed: 1.5, celebrate: 1.1 });
    await v.caption('Eski telefon, kulaklık, kol saati…', 0);
    await addMany(v, [I.kulaklik, I.saat], { speed: 3 });
    const home = await readHome(v);
    await v.spot(v.text(home.total), 0);
    await v.caption(`Üç eşya, bir çekmece: <b>${home.total}</b><small>KAPAMETRE tahmini</small>`, 0);
    await v.sec(2.8);
    await outro(v, { cta: 'Seninkinde ne var? <b>KAPAMETRE’yi ücretsiz indir, say.</b>', endLine: 'Seninkinde ne var? Ücretsiz indir, say.' });
    return { line: home.line };
  },
};
