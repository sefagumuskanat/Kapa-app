/** Y-02 · Altın yağdı — kutlama ve altın değeri. */
const { addItem, readHome } = require('../flows.cjs');

module.exports = {
  theme: 'ink',
  state: 'premium', // altın fiyatı otomatik gelsin; videoda bunun Premium olduğu yazıyor
  async run(v, vals) {
    await v.S('coinRain', 3200, 80);
    for (let i = 0; i < 9; i += 1) v.sfx('coin', 0.25 + i * 0.3, 0.55);
    await v.hook(['KAPAMETRE’ye', '<b>“gram altın”</b>', 'yazdım.'], '', 3.0);
    await v.caption('<b>KAPAMETRE:</b> neyin varsa yaz, kaç para ettiğini gör.', 14);
    const res = await addItem(v, {
      group: 'Altın', type: 'Gram Altın', fills: [['Kaç gram? *', '10']], picks: ['24 ayar (has)'],
      cost: '52000', when: 'Geçen sene', how: 'Satın aldım', celebrate: 2.0,
      onStep: async (name) => {
        if (name === 'price') { await v.caption('Altın fiyatı <b>Premium</b>’da kendiliğinden gelir.', 0); await v.pulse(); }
        if (name === 'add') await v.caption('Altın yazarsan <b>altın yağar.</b>', 0);
      },
    });
    const home = await readHome(v);
    await v.caption(`10 gram altın, bugün <b>${home.total || vals.total || ''}</b>`, 0);
    await v.sec(1.6);
    await v.caption('Arabayı yazınca ne yağıyor? <b>İndir, gör.</b>', 0);
    await v.pulse();
    await v.sec(1.7);
    await v.end('Arabayı yazınca ne yağıyor? İndir, gör.');
    return { total: home.total, gained: res.gained };
  },
};
