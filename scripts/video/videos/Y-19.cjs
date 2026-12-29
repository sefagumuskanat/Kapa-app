/** Y-19 · E-posta bile istemiyor — gizlilik, hızlı başlangıç. */
const { intro, outro, tab } = require('../flows.cjs');

module.exports = {
  theme: 'ivory', state: 'fresh', dry: false,
  async run(v) {
    const ph = (t) => v.app.getByPlaceholder(t).last();
    await intro(v, { lines: ['KAPAMETRE senden', '<b>e-posta bile</b>', 'istemiyor.'], sell: 'KAPAMETRE: neyin var, kaç para eder, <b>onu gösterir.</b>' });
    await v.tap('Boş ver, geç');
    await v.tap('Kayıt olalım', { after: 14 });
    await v.caption('Kayıt: <b>ad, doğum yılı, meslek.</b> Hepsi bu.', 0);
    await v.type(ph('Mehmet'), 'Deniz');
    await v.type(ph('1990'), '1994');
    const m = (await v.innerText()).match(/(\d+) \+ (\d+) kaç eder/);
    await v.scrollTo(ph('?'));
    await v.type(ph('?'), String(Number(m[1]) + Number(m[2])));
    await v.scrollTo(v.text('Listeden seç'));
    await v.tap('Listeden seç', { after: 12 });
    await v.type(ph(/Meslek ara/), 'grafik');
    await v.tap(v.app.getByText(/Grafik/).first(), { after: 12 });
    await v.caption('E-posta yok. Şifre yok. <b>Telefon numarası yok.</b>', 0);
    await v.scrollTo(v.text('Başlayalım'));
    await v.tap('Başlayalım', { after: 24 });
    await tab(v, 'Ayarlar');
    await v.scrollTo(v.text('Neyin nerede duruyor'), { align: 0.08, frames: 18 });
    await v.spot(v.text('Hesap bilgilerin'), 0, { minH: 90 });
    await v.caption('Ayarlarda da yazıyor: <b>e-posta hiç istenmiyor.</b>', 0);
    await v.sec(2.0);
    await v.spot(v.text('Varlıkların ve alımların'), 0, { minH: 90 });
    await v.caption('Yazdıkların <b>telefonunda kalır.</b> Sunucu yok.', 0);
    await v.sec(2.0);
    await outro(v, { cta: 'Hesap açmadan başla. <b>KAPAMETRE’yi indir.</b>', endLine: 'Hesap açmadan başla. İndir.' });
  },
};
