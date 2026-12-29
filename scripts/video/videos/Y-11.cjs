/** Y-11 · Üç satıcı — üç fiyat, üç çizgi karakter. */
const { addMany, intro, outro, readHome, ITEMS: I } = require('../flows.cjs');

const face = (mouth, brows) => `<svg viewBox="0 0 100 100" width="92" height="92" fill="none" stroke="#14120F" stroke-width="5" stroke-linecap="round">
<circle cx="50" cy="50" r="42" fill="#FFFDF9"/>${brows}<circle cx="35" cy="45" r="3.5" fill="#14120F"/><circle cx="65" cy="45" r="3.5" fill="#14120F"/>${mouth}</svg>`;
const FACES = {
  telasli: face('<ellipse cx="50" cy="70" rx="9" ry="7"/>', '<path d="M24 30l16 6M76 30l-16 6"/><path d="M86 22q5 8 0 13" stroke="#B8935A"/>'),
  sakin: face('<path d="M38 68h24"/>', '<path d="M27 33h14M59 33h14"/>'),
  tok: face('<path d="M34 64q16 16 32 0"/>', '<path d="M27 34q7-6 14 0M59 34q7-6 14 0"/>'),
};

module.exports = {
  theme: 'ink', state: 'premium',
  async run(v) {
    const row = Object.entries({ telasli: 'Telaşlı', sakin: 'Sakin', tok: 'Tok' })
      .map(([k, n]) => `<span style="display:inline-flex;flex-direction:column;align-items:center;gap:8px;margin:0 26px">${FACES[k]}<span>${n}</span></span>`).join('');
    await intro(v, { lines: ['KAPAMETRE’deki', '<b>üç fiyat.</b>'], sub: `Aynı telefon, üç satıcı.<br><br>${row}`, sell: 'KAPAMETRE’ye eşyanı yazıyorsun, <b>üç fiyatını birden</b> gösteriyor.', seconds: 3.2 });
    await addMany(v, [I.yeniTelefon], { speed: 1.6, celebrate: 1.0 });
    const home = await readHome(v);
    await v.scrollTo(v.text('HIZLI'), { align: 0.3 });
    const steps = [['HIZLI', 'telasli', 'Telaşlı', '“Bugün satmam lazım!”'], ['NORMAL', 'sakin', 'Sakin', '“Acelem yok, değerinde giderse olur.”'], ['TOK SATICI', 'tok', 'Tok', '“Alıcısı gelsin, beklerim.”']];
    for (let i = 0; i < 3; i += 1) {
      const [card, key, name, says] = steps[i];
      await v.S('layer', `<div id="who" class="bub in" style="top:1010px;left:190px;display:flex;align-items:center;gap:22px;max-width:700px">${FACES[key]}<span><small>${name}</small>${says}</span></div>`);
      await v.S('set', '#who', { opacity: 0, y: 30, scale: 0.92 });
      await v.S('anim', '#who', { opacity: 1, y: 0, scale: 1 }, 240, 'back');
      await v.spot(v.text(card), 0, { minH: 95 });
      await v.caption(`${name} satıcının fiyatı: <b>${home.three[i]}</b>`, 0);
      await v.sec(1.9);
    }
    await v.S('anim', '#who', { opacity: 0 }, 180);
    await outro(v, { cta: 'Sen hangi satıcısın? <b>KAPAMETRE’yi indir, öğren.</b>', endLine: 'Sen hangi satıcısın? İndir, öğren.' });
    return { three: home.three.join(' / ') };
  },
};
