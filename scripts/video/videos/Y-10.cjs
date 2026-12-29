/** Y-10 · Aynı araba, üç fiyat — hızlı / normal / tok satıcı. */
const { addMany, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ink', state: 'premium',
  async run(v) {
    await intro(v, { lines: ['Aynı araba,', '<b>üç ayrı fiyat.</b>'], sub: 'KAPAMETRE üçünü de gösteriyor.', sell: 'KAPAMETRE: arabanı yaz, <b>bugün kaç para ettiğini</b> görsün.' });
    await addMany(v, [{ ...I.araba, showEstimate: true }], { speed: 1.5 });
    const home = await readHome(v);
    await v.scrollTo(v.text('HIZLI'), { align: 0.42 });
    const steps = [['HIZLI', 'Acil satarsan'], ['NORMAL', 'Normal satarsan'], ['TOK SATICI', 'Alıcıyı beklersen']];
    for (let i = 0; i < 3; i += 1) {
      await v.spot(v.text(steps[i][0]), 0, { minH: 95 });
      await v.caption(`${steps[i][1]}: <b>${home.three[i]}</b>`, 0);
      await v.sec(1.5);
    }
    await v.S('spotOff');
    await v.caption('KAPAMETRE eşyanın değerini <b>üç hâlde</b> gösterir.', 0);
    await v.sec(1.7);
    await outro(v, { cta: 'Senin arabanın üç fiyatı ne? <b>İndir, yaz, gör.</b>', endLine: 'Senin arabanın üç fiyatı ne? İndir, yaz, gör.' });
    return { three: home.three.join(' / ') };
  },
};
