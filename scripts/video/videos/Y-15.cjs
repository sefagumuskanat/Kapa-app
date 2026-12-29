/** Y-15 · Düğün takıları — altın değeri, gizlilik. */
const { addMany, intro, outro, readHome } = require('../flows.cjs');

const gift = { forgot: true, how: 'Hediye geldi' };

module.exports = {
  theme: 'ink', state: 'premium',
  async run(v) {
    await intro(v, { lines: ['Düğünde takılanlar', '<b>bugün kaç para?</b>'], sub: 'KAPAMETRE’ye yazdım.', sell: 'KAPAMETRE: takını yazıyorsun, <b>bugünkü değerini</b> gösteriyor.' });
    await addMany(v, [{ group: 'Altın', type: 'Çeyrek Altın', name: 'Çeyrekler', fills: [[/^Kaç tane/, '12']], picks: ['Yeni tarih'], ...gift }], { speed: 1.5, celebrate: 1.1 });
    await v.caption('Altın fiyatı <b>Premium</b>’da kendiliğinden gelir.', 0);
    await addMany(v, [
      { group: 'Altın', type: 'Altın Bilezik', name: 'Bilezikler', fills: [['Kaç gram geldi? *', '30']], picks: ['22 ayar'], ...gift },
      { group: 'Altın', type: 'Yarım Altın', name: 'Yarımlar', fills: [[/^Kaç tane/, '2']], picks: ['Yeni tarih'], ...gift },
    ], { speed: 3 });
    const home = await readHome(v);
    await v.S('coinRain', 2600, 60);
    for (let i = 0; i < 6; i += 1) v.sfx('coin', 0.2 + i * 0.32, 0.5);
    await v.spot(v.text(home.total), 0);
    await v.caption(`12 çeyrek, 2 yarım, 30 gram bilezik: <b>${home.total}</b>`, 0);
    await v.sec(2.6);
    await v.caption('Yazdıkların <b>telefonunda kalıyor.</b>', 0);
    await v.sec(1.7);
    await outro(v, { cta: 'Kutuda dursun, rakamı sende olsun. <b>KAPAMETRE’yi indir.</b>', endLine: 'Kutuda dursun, rakamı sende olsun. İndir.' });
    return { line: home.line };
  },
};
