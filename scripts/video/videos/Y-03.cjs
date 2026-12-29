/** Y-03 · Konuşan eski telefon — eşyanın bugünkü değeri, üç fiyat. */
const { addItem, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ink', state: 'premium',
  async run(v) {
    await intro(v, {
      lines: ['“Üç yıldır', '<b>çekmecedeyim.</b>”'],
      sub: 'Eski telefonun diyor ki:<br>“KAPAMETRE’ye bir yaz da kaç para ettiğimi öğren.”',
      sell: 'KAPAMETRE: <b>ne zaman, kaça aldığını</b> yazıyorsun.',
      seconds: 3.2,
    });
    v.speed = 1.4;
    await addItem(v, {
      ...I.telefon, name: 'Eski telefon', showEstimate: true, celebrate: 1.2,
      onStep: async (name) => {
        if (name === 'estimate') {
          const est = ((await v.innerText()).match(/Bize kalırsa bugün bu kadar eder\n([\d.]+ ₺)/) || [])[1];
          await v.caption(`2023’te 32 bine alınmıştı. Bugün: <b>${est}</b><small>KAPAMETRE tahmini: enflasyon ve eskime</small>`, 0);
        }
        if (name === 'add') await v.sec(1.2);
      },
    }, 'fast');
    v.speed = 1;
    const home = await readHome(v);
    await v.scrollTo(v.text('HIZLI'), { align: 0.42 });
    const steps = [['HIZLI', 'Acil satarsan'], ['NORMAL', 'Normal satarsan'], ['TOK SATICI', 'Alıcıyı beklersen']];
    for (let i = 0; i < 3; i += 1) {
      await v.spot(v.text(steps[i][0]), 0, { minH: 95 });
      await v.caption(`${steps[i][1]}: <b>${home.three[i]}</b>`, 0);
      await v.sec(1.25);
    }
    await outro(v, { cta: 'Çekmecendekiler seni bekliyor. <b>KAPAMETRE’yi indir.</b>', endLine: 'Çekmecendekiler seni bekliyor. İndir.' });
    return { three: home.three.join(' / ') };
  },
};
