/** Y-12 · Kutusunu açtığın an — alış fiyatından bugünkü değere. */
const { addItem, intro, outro, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ivory', state: 'premium',
  async run(v) {
    await intro(v, { lines: ['Kutusunu açtığın an', '<b>ucuzlamaya</b> başladı.'], sub: 'Bugün kaç para? KAPAMETRE söylüyor.', sell: 'KAPAMETRE: <b>ne zaman, kaça aldığını</b> yazıyorsun.' });
    let est = '';
    await addItem(v, {
      ...I.yeniTelefon, showEstimate: true, celebrate: 1.4,
      onStep: async (name) => {
        if (name === 'estimate') {
          est = ((await v.innerText()).match(/Bize kalırsa bugün bu kadar eder\n([\d.]+ ₺)/) || [])[1];
          await v.caption(`Geçen sene 85 bine aldın. Bugün: <b>${est}</b><small>KAPAMETRE tahmini: enflasyon ve eskime</small>`, 0);
        }
        if (name === 'add') await v.sec(0.9);
      },
    }, 'full');
    await v.scrollTo(v.text('Neyden ne kazandın?'), { align: 0.25 });
    await v.caption('Bugün kaç para ettiğini, <b>aradaki farkı</b> gösteriyor.', 0);
    await v.sec(2.3);
    await outro(v, { cta: 'Seninki bugün kaç para? <b>KAPAMETRE’yi ücretsiz indir.</b>', endLine: 'Seninki bugün kaç para? Ücretsiz indir.' });
    return { est };
  },
};
