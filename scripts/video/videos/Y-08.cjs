/** Y-08 · Hesapta 3 bin lira — toplam karne. */
const { addMany, intro, outro, worth, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ink', state: 'premium',
  async run(v, vals) {
    await intro(v, {
      lines: ['Hesabımda', '<b>3 bin lira</b> var.'],
      sub: `KAPAMETRE’ye göre <b style="color:var(--gold)">${worth(vals.line) || '…'}</b> adamım.`,
      sell: 'KAPAMETRE paranı değil <b>paralığını</b> sayar.',
    });
    await addMany(v, [I.araba], { speed: 1.6 });
    await v.caption('Neyin varsa yazıyorsun, <b>toplamını gösteriyor.</b>', 0);
    await addMany(v, [I.laptop, I.saat], { speed: 3 });
    const home = await readHome(v);
    await v.sec(0.4);
    await v.spot(v.text(home.line), 0);
    await v.caption(`Hesapta 3 bin lira. Karnede: <b>${home.line}</b>`, 0);
    await v.sec(2.6);
    await outro(v, { cta: 'Senin paralığın kaç? <b>KAPAMETRE’yi indir, öğren.</b>', endLine: 'Senin paralığın kaç? İndir, öğren.' });
    return { line: home.line };
  },
};
