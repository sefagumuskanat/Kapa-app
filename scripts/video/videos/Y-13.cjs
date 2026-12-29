/** Y-13 · Hangisi en pahalı? — dört eşyanın bugünkü değeri. */
const { addMany, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ink', state: 'premium',
  async run(v) {
    await intro(v, { lines: ['Hangisi', '<b>en pahalı?</b>'], sub: 'Bisiklet · Telefon · Koltuk · Kol saati<br>Cevap KAPAMETRE’de.', sell: 'KAPAMETRE: aldığın günü ve fiyatı yaz, <b>bugünkü değerini</b> görsün.' });
    await addMany(v, [I.bisiklet, I.telefon, I.koltuk, I.saat], { speed: 3, celebrate: 0.7 });
    const home = await readHome(v);
    const rows = [...home.text.matchAll(/\n(.+)\n(.+) verdin · bugün (.+ ₺)\n/g)].map((m) => ({ cat: m[1], paid: m[2], now: m[3] }));
    await v.scrollTo(v.text('Neyden ne kazandın?'), { align: 0.12 });
    await v.caption('Dördü de listede. <b>Bugünkü değerleri:</b>', 0);
    await v.sec(1.6);
    const top = rows[0];
    await v.spot(v.app.getByText(`${top.paid} verdin · bugün ${top.now}`), 0, { minH: 70 });
    await v.caption(`Alırken en ucuzu oydu. Bugün en pahalısı: <b>kol saati, ${top.now}</b>`, 0);
    await v.sec(2.8);
    await outro(v, { cta: 'Evindeki en pahalı şeyi bul. <b>KAPAMETRE’yi indir.</b>', endLine: 'Evindeki en pahalı şeyi bul. İndir.' });
    return { top: `${top.cat} ${top.now}`, rows: rows.map((r) => `${r.cat}:${r.now}`).join(' ') };
  },
};
