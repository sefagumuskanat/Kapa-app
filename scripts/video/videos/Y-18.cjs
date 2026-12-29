/** Y-18 · Elle mi, kendiliğinden mi — Premium: otomatik fiyat, reklamsız. */
const { addItem, intro, outro, readHome, tab } = require('../flows.cjs');

module.exports = {
  theme: 'ivory', state: 'free', dry: false,
  async run(v) {
    v.hasAds = false; // reklam ekranı bu videoda bilerek kadrajda
    await intro(v, { lines: ['Altının fiyatını', '<b>her gün elle mi</b>', 'yazacaksın?'], sub: 'KAPAMETRE kendisi güncelliyor.', sell: 'KAPAMETRE: neyin varsa <b>kaç para ettiğini</b> gösterir.' });
    v.speed = 2;
    await addItem(v, {
      group: 'Altın', type: 'Gram Altın', fills: [['Kaç gram? *', '10']], picks: ['24 ayar (has)'], forgot: true, value: '59000', showAd: true, celebrate: 1.6,
      onStep: async (name) => {
        if (name === 'ad') await v.caption('Ücretsiz sürümde arada <b>bir reklam</b> çıkar.', 0);
        if (name === 'price') await v.caption('Altının bugünkü değerini de <b>sen yazarsın.</b>', 0);
      },
    }, 'fast');
    v.speed = 1;
    // Deneme mağazasından Premium'a geçiş kayda girmez.
    await v.off(async () => {
      await tab(v, 'Ayarlar', 30);
      await v.tap('Bedava sürümdesin', { after: 45 });
      await v.tap('Premium’a geç', { after: 90 });
      await v.tap(v.label('Geri'), { after: 30 });
      await tab(v, 'Karnem', 30);
    });
    await v.frame(4);
    await v.caption('<b>Premium:</b> reklam çıkmaz, fiyat kendiliğinden gelir.', 0);
    await v.pulse();
    v.speed = 1.6;
    await addItem(v, {
      group: 'Altın', type: 'Çeyrek Altın', fills: [[/^Kaç tane/, '4']], picks: ['Yeni tarih'], forgot: true, celebrate: 1.6,
      onStep: async (name) => {
        if (name === 'add') {
          await v.scrollTo(v.text('Fiyatı biz takip ederiz'), { align: 0.4 });
          await v.spot(v.text('Fiyatı biz takip ederiz'), 0, { minH: 150 });
          await v.sec(2.2);
          await v.S('spotOff');
        }
      },
    }, 'fast');
    v.speed = 1;
    const home = await readHome(v);
    await v.caption('Premium’da altın, döviz ve kripto <b>kendiliğinden güncellenir.</b>', 0);
    await v.sec(2.4);
    await outro(v, { cta: 'Önce ücretsiz indir, dene. <b>Premium’a sonra geçersin.</b>', endLine: 'Önce ücretsiz indir, dene. Premium’a sonra geçersin.' });
    return { total: home.total };
  },
};
