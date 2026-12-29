/** Y-04 · Müze turu — her eşyaya değer, liste. Rehber sesi yerine altyazı. */
const { addItem, addMany, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ivory', state: 'premium',
  async run(v, vals) {
    await intro(v, {
      lines: ['Sağınızda:', '<b>2024 yapımı</b>', 'koltuk takımı.'],
      sub: `KAPAMETRE değeri: <b style="color:var(--gold)">${vals.koltuk || '…'}</b><br>Ev turumuz başlıyor.`,
      sell: 'Sergi kataloğu KAPAMETRE’dedir: eşyanızı yazarsınız, <b>değerini gösterir.</b>',
      seconds: 3.1,
    });
    v.speed = 1.5;
    const first = await addItem(v, { ...I.koltuk, celebrate: 1.2 }, 'fast');
    v.speed = 1;
    await v.caption('Solunuzda televizyon. İleride buzdolabı. Lütfen dokunmayınız.', 0);
    await addMany(v, [I.televizyon, I.buzdolabi], { speed: 3 });
    const home = await readHome(v);
    await v.scrollTo(v.text('Son eklediklerin'), { align: 0.1 });
    await v.caption('Sergideki bütün eserler <b>listede.</b>', 0);
    await v.sec(2.0);
    await v.scrollTo(v.text(home.total), { align: 0.3 });
    await v.spot(v.text(home.total), 0);
    await v.caption(`Koleksiyonun tamamı: <b>${home.total}</b><small>KAPAMETRE tahmini</small>`, 0);
    await v.sec(2.4);
    await outro(v, { cta: 'Kendi serginizi açın. <b>KAPAMETRE’yi indirin, giriş ücretsiz.</b>', endLine: 'Kendi serginizi açın. Giriş ücretsiz.' });
    return { koltuk: (first.gained || '').replace(/^\+/, '') };
  },
};
