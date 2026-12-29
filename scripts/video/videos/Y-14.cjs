/** Y-14 · İki bilezik — alım bazında kâr/zarar. */
const { addMany, intro, outro, readHome } = require('../flows.cjs');

const bilezik = (name, cost, when) => ({ group: 'Altın', type: 'Altın Bilezik', name, fills: [['Kaç gram geldi? *', '10']], picks: ['22 ayar'], cost, when, how: 'Satın aldım' });

module.exports = {
  theme: 'ivory', state: 'premium',
  async run(v) {
    await intro(v, { lines: ['İkisi de', '<b>aynı bilezik.</b>'], sub: 'Biri kazandırdı, öbürü henüz değil.<br>KAPAMETRE ikisini ayrı gösteriyor.', sell: 'KAPAMETRE <b>her alımını ayrı</b> tutar: ne zaman, kaça aldın.' });
    await addMany(v, [bilezik('2023 bileziği', '17000', '2023')], { speed: 1.5 });
    await v.caption('Altın fiyatı <b>Premium</b>’da kendiliğinden gelir.', 0);
    await addMany(v, [bilezik('Bu seneki bilezik', '58000', 'Bu sene')], { speed: 3 });
    const home = await readHome(v);
    const diff = (n) => (home.text.match(new RegExp(`\\n${n}\\n.+\\n.+ ₺\\n([+-][\\d.]+ ₺)\\n`)) || [])[1];
    const a = diff('2023 bileziği'); const b = diff('Bu seneki bilezik');
    await v.scrollTo(v.text('Son eklediklerin'), { align: 0.1 });
    await v.spot(v.text('2023 bileziği'), 0, { minH: 90 });
    await v.caption(`2023’te alınan: <b>${a}</b>`, 0);
    await v.sec(1.8);
    await v.spot(v.text('Bu seneki bilezik'), 0, { minH: 90 });
    await v.caption(`Bu sene alınan: <b>${b}</b><small>bilezikte işçilik payı düşülür</small>`, 0);
    await v.sec(2.2);
    await outro(v, { cta: 'Senin altınların ne durumda? <b>İndir, alımlarını yaz.</b>', endLine: 'Senin altınların ne durumda? İndir, alımlarını yaz.' });
    return { a: a && a[0], b: b && b[0] };
  },
};
