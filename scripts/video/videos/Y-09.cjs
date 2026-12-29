/** Y-09 · K.A.P.A. ne demek? — marka ve temel fikir. */
const { addMany, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ivory', state: 'premium',
  async run(v) {
    await v.S('hook', ['KAPAMETRE’deki', '<b>K.A.P.A.</b>', 'ne demek?'], '');
    v.sfx('whoosh', 0.05);
    await v.sec(1.9);
    await v.S('hook', ['<b>Ka</b>ç', '<b>Pa</b>ralık', '<b>A</b>dam'], 'KAPAMETRE: kaç paralık adam olduğunu ölçer.');
    for (let i = 0; i < 3; i += 1) v.sfx('pop', 0.15 + i * 0.26);
    await v.sec(2.3);
    await v.S('hookOut');
    v.sfx('whoosh');
    await v.frame(13);
    await v.caption('KAPAMETRE: neyin varsa yaz, <b>rakamı görsün.</b>', 10);
    await addMany(v, [I.yeniTelefon], { speed: 1.3, celebrate: 1.1 });
    const home = await readHome(v);
    await v.spot(v.text(home.line), 0);
    await v.caption(`Tek eşyayla bile: <b>${home.line}</b>`, 0);
    await v.sec(2.2);
    await outro(v, { cta: 'Kaç paralık adamsın? <b>KAPAMETRE’yi indir, ölç.</b>', endLine: 'Kaç paralık adamsın? İndir, ölç.' });
    return { line: home.line };
  },
};
