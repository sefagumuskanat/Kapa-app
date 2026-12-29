/** Uygulama içi ortak akışlar: kalem ekleme, karneyi okuma. */
const { sleep } = require('./studio.cjs');

/**
 * Bir kalem ekler.
 * mode: 'full' (harf harf yazar), 'fast' (alanlar bir anda dolar), 'off' (kayda girmez)
 * it: { group, type?, name?, model?, fills?: [[etiket, değer]], picks?: [metin],
 *       cost?, forgot?, when?, date?, how?, value?, showEstimate?, celebrate? (sn), onStep? }
 */
async function addItem(v, it, mode = 'full') {
  if (mode === 'off') return v.off(() => addItem(v, { ...it, onStep: null }, 'fast'));
  const fast = mode === 'fast';
  const tapOpt = fast ? { before: 3, after: 5 } : { before: 5, after: 9 };
  const step = async (name) => { if (it.onStep) await it.onStep(name); };
  const type = async (label, value) => {
    const loc = label instanceof RegExp ? v.app.getByLabel(label).last() : v.label(label);
    await v.scrollTo(loc, { frames: fast ? 5 : 9 });
    if (fast) { const c = await v.center(loc); await v.S('touch', c.x, c.y); v.sfx('tap', 0.1); await v.frame(3); await v.press(c); await loc.fill(String(value)); v.sfx('key'); await sleep(40); await v.frame(5); }
    else await v.type(loc, value);
  };
  const tap = async (loc, opt) => { await v.scrollTo(loc, { frames: fast ? 5 : 9 }); await v.tap(loc, { ...tapOpt, ...opt }); };

  await step('open');
  await v.tap(v.label('Varlık ekle'), { ...tapOpt, after: 0 });
  // Ücretsiz sürümde burada reklam ekranı çıkar. Normalde kayda girmez;
  // `showAd` verilirse (Premium'u anlatan videoda) kadrajda kalır.
  if (it.showAd) { await step('ad'); await v.dismissAd(); }
  else await v.off(async () => { await v.frame(12); if (v.hasAds) await v.dismissAd(); });
  await v.frame(fast ? 4 : 8);
  await step('group');
  await tap(v.label(`${it.group} ekle`));
  if (it.type) { await step('type'); await tap(v.text(it.type)); }
  await step('details');
  if (it.name) await type('Sen buna ne diyorsun?', it.name);
  if (it.model) await type('Nesi var, nasıl bir şey?', it.model);
  for (const [label, value] of it.fills || []) await type(label, value);
  for (const pick of it.picks || []) await tap(v.text(pick));
  await tap(v.text('Devam'), { after: fast ? 8 : 14 });
  await step('price');
  if (it.forgot) await tap(v.text('Valla hatırlamıyorum'));
  else if (it.cost != null) await type('Alış fiyatı (toplam)', it.cost);
  if (it.date) await type('Alış tarihi', it.date);
  else if (it.when) await tap(v.text(it.when));
  if (it.how) await tap(v.text(it.how));
  if (it.value != null) await type('Toplam güncel değeri', it.value);
  if (it.showEstimate) {
    await step('estimate');
    await v.scrollTo(v.text('Bize kalırsa bugün bu kadar eder'), { frames: fast ? 8 : 14, align: 0.3 });
    await v.frame(fast ? 18 : 40);
  }
  await step('add');
  await tap(v.app.getByText(/Ekle gitsin/).last(), { after: 0 });
  v.sfx('coin', 0.15);
  await step('celebrate');
  await v.sec(it.celebrate != null ? it.celebrate : fast ? 1.0 : 1.7);
  const text = await v.innerText();
  const gained = (text.match(/\n\+?([\d.,]+ ?[BM]? ₺)\nYENİ TOPLAMIN\n([\d.]+ ₺)/) || []).slice(1);
  await step('done');
  await v.tap(v.text('Eyvallah'), { ...tapOpt, after: fast ? 8 : 14 });
  return { gained: gained[0], total: gained[1] };
}

/** Birkaç kalemi art arda ekler; `speed` > 1 hızlandırılmış kayıt demek. */
async function addMany(v, items, { mode = 'fast', speed = 1, celebrate = 0.8 } = {}) {
  const was = v.speed || 1; v.speed = speed;
  try { for (const it of items) await addItem(v, { celebrate, ...it }, mode); } finally { v.speed = was; }
}

/** Kanca, ardından uygulamanın ne olduğunu söyleyen satış cümlesi. */
async function intro(v, { lines, sub, sell, seconds = 2.8 }) {
  await v.hook(lines, sub || '', seconds);
  if (sell) await v.caption(sell, 16);
}

/** Çağrı: alt şerit zıplar, sonra ortak kapanış kartı. */
async function outro(v, { cta, endLine, hold = 1.8 }) {
  await v.S('spotOff');
  await v.caption(cta, 0);
  await v.pulse();
  await v.sec(hold);
  await v.end(endLine);
}

/** "972 bin liralık adamsın" → "972 bin liralık" */
const worth = (line) => (line || '').replace(/ adamsın$/, '');

/** Karnem ekranındaki toplamı ve "… liralık adamsın" cümlesini okur. */
async function readHome(v) {
  const text = await v.innerText();
  return {
    total: (text.match(/ELİNDEKİLERİN TOPLAMI\n([\d.]+ ₺)/) || [])[1],
    line: (text.match(/\n(.+ liralık adamsın)\n/) || [])[1],
    three: (text.match(/HIZLI\n(.+)\nNORMAL\n(.+)\nTOK SATICI\n(.+)\n/) || []).slice(1),
    text,
  };
}

async function tab(v, name, after = 12) {
  await v.tap(v.app.getByRole('tab', { name }), { after });
}

/** Sık kullanılan kalemler. */
const ITEMS = {
  araba: { group: 'Araç', name: 'Araba', picks: ['İyi durumda', 'Hiç yok'], fills: [['Kilometresi *', '62000']], cost: '520000', when: '2023', how: 'Satın aldım' },
  telefon: { group: 'Elektronik', name: 'Telefon', picks: ['İyi durumda'], cost: '32000', when: '2023', how: 'Satın aldım' },
  yeniTelefon: { group: 'Elektronik', name: 'Telefon', picks: ['İyi durumda'], cost: '85000', when: 'Geçen sene', how: 'Satın aldım' },
  laptop: { group: 'Elektronik', name: 'Dizüstü bilgisayar', picks: ['İyi durumda'], cost: '48000', when: '2024', how: 'Satın aldım' },
  televizyon: { group: 'Elektronik', name: 'Televizyon', picks: ['İyi durumda'], cost: '36000', when: '2024', how: 'Satın aldım' },
  konsol: { group: 'Elektronik', name: 'Oyun konsolu', picks: ['İyi durumda'], cost: '24000', when: '2024', how: 'Satın aldım' },
  bisiklet: { group: 'Bisiklet', name: 'Bisiklet', picks: ['İyi durumda'], cost: '28000', when: '2024', how: 'Satın aldım' },
  saat: { group: 'Saat', name: 'Kol saati', picks: ['Sıfır ayarında'], cost: '18000', when: '2023', how: 'Satın aldım' },
  koltuk: { group: 'Mobilya', name: 'Koltuk takımı', picks: ['İyi durumda'], cost: '70000', when: '2024', how: 'Satın aldım' },
  buzdolabi: { group: 'Mobilya', name: 'Buzdolabı', picks: ['İyi durumda'], cost: '42000', when: '2024', how: 'Satın aldım' },
  camasir: { group: 'Mobilya', name: 'Çamaşır makinesi', picks: ['İyi durumda'], cost: '26000', when: '2023', how: 'Satın aldım' },
  kulaklik: { group: 'Elektronik', name: 'Kulaklık', picks: ['İyi durumda'], cost: '9000', when: '2024', how: 'Satın aldım' },
  kamera: { group: 'Fotoğraf', name: 'Fotoğraf makinesi', picks: ['İyi durumda'], cost: '40000', when: '2023', how: 'Satın aldım' },
};

module.exports = { addItem, addMany, intro, outro, worth, readHome, tab, ITEMS };
