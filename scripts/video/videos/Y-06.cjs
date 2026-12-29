/** Y-06 · 60 saniyede karne — baştan sona akış, hızlandırılmış kayıt. */
const { addMany, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

module.exports = {
  theme: 'ivory', state: 'premium',
  async run(v) {
    await intro(v, { lines: ['60 saniyede', '<b>kaç paralık</b>', 'olduğumu öğreneceğim.'], sub: 'KAPAMETRE’yi açtım. Süre başladı.' });
    await v.caption('Süre: <b id="tm">0,0 sn</b><small>KAPAMETRE · hızlandırılmış kayıt</small>', 4);
    await v.S('timer', '#tm');
    await addMany(v, [I.araba, I.telefon, I.laptop, I.bisiklet, I.saat, I.koltuk, I.kamera, I.televizyon], { speed: 3, celebrate: 0.7 });
    const secs = Math.round(await v.S('timerStop'));
    const home = await readHome(v);
    await v.sec(0.5);
    await v.caption(`${secs} saniyede sekiz eşya: <b>${home.line}</b>`, 0);
    await v.sec(2.2);
    await v.caption('Neyin varsa yazıyorsun, <b>KAPAMETRE topluyor.</b>', 0);
    await v.sec(1.8);
    await outro(v, { cta: 'Senin bir dakikan var mı? <b>İndir, süreni tut.</b>', endLine: 'Senin bir dakikan var mı? İndir, süreni tut.' });
    return { secs, line: home.line };
  },
};
