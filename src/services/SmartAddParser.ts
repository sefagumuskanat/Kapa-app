import { ASSET_TYPES, getAssetType, normalizeTr } from '@/catalog';
import type { AssetTypeDef } from '@/catalog';
import { parsePurchaseDate, purchaseDateToInput } from '@/utils/date';

/**
 * Akıllı ürün ekleme — okunan metinden alım taslağı çıkarır.
 *
 * Girdi bir fişin, faturanın ya da ekran görüntüsünün ÜZERİNDEKİ YAZIDIR;
 * görselin kendisi buraya hiç gelmez. Yazıyı telefon okur (bkz. `src/ocr`),
 * burası onu anlamlandırır. Sunucu yok, yapay zekâ servisi yok: hepsi kural.
 *
 * Kuralın sınırı belli, o yüzden iki söz veriyoruz:
 *  1. Bulamadığımız alanı UYDURMAYIZ — null kalır, ekranda "bulamadık" yazar.
 *  2. Hiçbir şeyi kendiliğimizden kaydetmeyiz — çıkan şey taslaktır, kullanıcı
 *     formda görür, düzeltir, "ekle" der.
 *
 * İyi okunanlar: kripto/döviz alım ekranları (düzenli, etiketli), uygulama
 * sipariş ekranları. Zor olan: kasa fişi — tarih ve toplam genelde bulunur,
 * ürün adı çoğu zaman tahmindir.
 */

export type QuantityUnit = 'adet' | 'gram' | 'miktar';

export interface PurchaseDraft {
  /** Katalogdaki tür; bulunamadıysa null (kullanıcı seçer). */
  typeId: string | null;
  name: string | null;
  quantity: number | null;
  quantityUnit: QuantityUnit | null;
  /** Ödenen toplam, TL. Tutar TL değilse null kalır. */
  totalCost: number | null;
  /** Form alanına yazılacak biçimde: "15.03.2024". */
  dateText: string | null;
  acquiredAt: string | null;
  /** Kullanıcıya gösterilecek uyarılar ("tutar TL değil" gibi). */
  notes: string[];
}

const EMPTY: PurchaseDraft = {
  typeId: null,
  name: null,
  quantity: null,
  quantityUnit: null,
  totalCost: null,
  dateText: null,
  acquiredAt: null,
  notes: [],
};

export function parsePurchaseText(input: string | string[], now: Date = new Date()): PurchaseDraft {
  const raw = Array.isArray(input) ? input.join('\n') : input;
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (lines.length === 0) return { ...EMPTY, notes: ['Okunacak yazı bulamadık.'] };

  const draft: PurchaseDraft = { ...EMPTY, notes: [] };

  const date = findDate(lines, now);
  if (date) {
    draft.acquiredAt = date.iso;
    draft.dateText = purchaseDateToInput(date.iso);
  }

  // Sıra önemli: borsa ekranı da "Toplam" der, fiş de. Önce düzenli olanlara
  // (kripto, döviz, altın) bakıyoruz; tutmazsa mağaza alışverişi sayıyoruz.
  const storeInvoice = looksLikeStoreInvoice(lines);
  const market = findCrypto(lines, storeInvoice) ?? (storeInvoice ? null : findFx(lines)) ?? findMetal(lines);
  if (market) {
    draft.typeId = market.type.id;
    draft.name = market.type.label;
    draft.quantity = market.quantity;
    draft.quantityUnit = market.unit;
    if (market.quoteCurrency && !isLira(market.quoteCurrency)) {
      draft.notes.push(
        `Tutar ${market.quoteCurrency} cinsinden görünüyor. Kaç lira ödediğini sen yaz.`,
      );
    } else {
      draft.totalCost = findMarketTotal(lines, market.quantity);
    }
    if (market.quantity == null) draft.notes.push('Miktarı okuyamadık, sen yaz.');
  } else {
    const product = findProduct(lines);
    draft.typeId = product.typeId;
    draft.name = product.name;
    const total = findReceiptTotal(lines);
    draft.totalCost = total;
    /**
     * Faturada telefonun yanında kılıf, koruyucu, garanti de olur. Toplamı
     * ürünün fiyatı diye yazarsak kâr/zarar baştan yanlış başlar. Kalemler
     * toplamı tutuyorsa en pahalısını ürünün fiyatı sayıp bunu söylüyoruz.
     */
    const items = total != null ? findItemAmounts(lines, total) : null;
    if (items && total != null) {
      draft.totalCost = Math.max(...items);
      draft.notes.push(
        `Faturada ${items.length} kalem var gibi; toplamı ${formatPlain(total)} ₺. ` +
          `En pahalısını (${formatPlain(draft.totalCost)} ₺) bu ürünün fiyatı saydık, yanlışsa düzelt.`,
      );
    }
    /**
     * Ne tür, ne tutar, ne tarih bulunduysa bu bir alışveriş belgesi değil;
     * sayfadaki en uzun cümleyi "ürün adı" diye sunmak uydurmak olur.
     */
    if (product.guessed && draft.totalCost == null && draft.dateText == null) {
      draft.name = null;
    } else if (product.guessed && product.name) {
      draft.notes.push('Ürün adı tahmin. Yanlışsa düzelt.');
    }
  }

  if (draft.totalCost == null && !draft.notes.some((note) => note.includes('cinsinden'))) {
    draft.notes.push('Kaç para ödediğini bulamadık, sen yaz.');
  }
  if (draft.dateText == null) draft.notes.push('Alış tarihini bulamadık, sen yaz.');
  if (draft.typeId == null) draft.notes.push('Ne olduğunu çıkaramadık, türünü sen seç.');

  return draft;
}

/** Taslakta işe yarar tek bir şey var mı? Hiçbiri yoksa forma aktarmanın anlamı yok. */
export function draftHasAnything(draft: PurchaseDraft): boolean {
  return (
    draft.typeId != null ||
    draft.name != null ||
    draft.totalCost != null ||
    draft.dateText != null ||
    draft.quantity != null
  );
}

/* ------------------------------------------------------------------ */
/* Sayı                                                                */
/* ------------------------------------------------------------------ */

/**
 * Fişteki/ekrandaki sayıyı okur. Türkçe (1.234,56) ve İngilizce (1,234.56)
 * yazımın ikisi de çıkıyor — borsa uygulamaları dile göre değiştiriyor.
 *
 *  - İki ayırıcı da varsa SONUNCUSU ondalıktır.
 *  - Tek ayırıcı varsa: önünde yalnızca 0 varsa ondalık (0,0125); ardından
 *    tam 3 hane geliyorsa binlik (1.250 / 1,250); değilse ondalık (12,5).
 */
export function parseLooseNumber(text: string): number | null {
  const cleaned = text.replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, '');
  if (!/\d/.test(cleaned)) return null;

  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  let normalized: string;

  if (lastDot >= 0 && lastComma >= 0) {
    const decimal = lastDot > lastComma ? '.' : ',';
    const thousands = decimal === '.' ? ',' : '.';
    normalized = cleaned.split(thousands).join('').replace(decimal, '.');
  } else if (lastDot >= 0 || lastComma >= 0) {
    const separator = lastDot >= 0 ? '.' : ',';
    const parts = cleaned.split(separator);
    const allGroupsOfThree = parts.slice(1).every((part) => part.length === 3);
    const leadingZero = /^0*$/.test(parts[0]);
    if (parts.length > 2 || (allGroupsOfThree && !leadingZero)) {
      normalized = parts.join('');
    } else {
      normalized = `${parts[0]}.${parts[1]}`;
    }
  } else {
    normalized = cleaned;
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/**
 * PARA tutarını okur. Miktardan farkı: liranın kuruşu en fazla iki hanedir.
 *
 * `parseLooseNumber` 0,0125 BTC gibi küsuratlı miktarlar için yazıldı;
 * para için fazla serbest. Okuyucu virgülü kaçırıp "127.99900" verince onu
 * 127 lira 999 kuruş sanıyordu — gerçek bir faturada 127.999 ₺'lik telefon
 * böyle 128 ₺ oldu. Burada kural kuruşa göre kurulu:
 *
 *  - Son ayırıcıdan sonra 1-2 hane varsa o kuruştur, öncekilerin hepsi binlik:
 *    127.999,00 · 127.999.00 (virgül nokta okunmuş) · 127,999.00
 *  - 3 hane varsa binliktir: 127.999 · 1.250.000
 *  - 4-5 hane varsa araya girmesi gereken virgül kaçmıştır: 127.99900 → 127.999,00
 */
export function parseMoney(text: string): number | null {
  const cleaned = text.replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, '');
  if (!/\d/.test(cleaned)) return null;

  const groups = cleaned.split(/[.,]/);
  if (groups.length === 1) return finite(Number(cleaned));

  const head = groups.slice(0, -1).join('');
  const tail = groups[groups.length - 1];
  // "0,125" gibi sıfırla başlayan küsurat para değil, olduğu gibi kalsın.
  if (/^0*$/.test(head)) return parseLooseNumber(text);

  if (tail.length <= 2) return finite(Number(`${head}.${tail}`));
  if (tail.length === 3) return finite(Number(head + tail));
  if (tail.length <= 5) return finite(Number(`${head}${tail.slice(0, 3)}.${tail.slice(3)}`));
  return parseLooseNumber(text);
}

function finite(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

/**
 * Okuyucunun rakamların arasına soktuğu boşlukları kapatır: "127. 999, 00".
 * Tarihe dokunmaz ("24. 07. 2026"da noktadan sonra üç hane yok).
 */
function tightenAmounts(line: string): string {
  return fixDigits(line)
    .replace(/(\d)\.\s(?=\d{3}(?!\d))/g, '$1.')
    .replace(/(\d),\s(?=\d{2}(?!\d))/g, '$1,')
    // "130.698,.00" — okuyucu lekeyi ikinci bir ayırıcı sanmış
    .replace(/(\d)[.,]{2,}(?=\d)/g, (match, digit: string) => `${digit}${match.includes(',') ? ',' : '.'}`);
}

/**
 * Rakamların arasına karışmış harfleri rakama çevirir: "I27.999,o" → "127.999,0".
 *
 * Bulanık ya da sıkıştırılmış görselde okuyucu 1'i I/l/|, 0'ı O/o, 5'i S,
 * 8'i B okur (emülatörde bulanık faturada birebir bunlar çıktı). Yalnızca
 * zaten rakam gibi duran parçalara dokunuyoruz: en az iki gerçek rakamı olan
 * ve bu harflerle ayırıcılardan başka bir şey içermeyen kelimeler. "SATIS"e,
 * "T076"ya, ürün adına dokunmaz — zaten ad için bu fonksiyon çağrılmıyor.
 */
const DIGIT_LOOKALIKES: Record<string, string> = { O: '0', o: '0', I: '1', l: '1', '|': '1', S: '5', B: '8' };

function fixDigits(line: string): string {
  return line.replace(/(?<![^\s*₺(])[\dOoIl|SB.,]+(?![^\s)₺])/g, (token) => {
    const digits = token.replace(/\D/g, '').length;
    if (digits < 2 || !/[OoIl|SB]/.test(token)) return token;
    return token.replace(/[OoIl|SB]/g, (char) => DIGIT_LOOKALIKES[char]);
  });
}

const NUMBER = String.raw`\d[\d.,]*`;
const LIRA = String.raw`(?:₺|TL|TRY)`;

function isLira(code: string): boolean {
  return /^(TL|TRY|₺)$/i.test(code);
}

/** Satırdaki TL tutarları: "₺1.250,00", "1.250,00 TL", "43.125 TRY". */
function liraAmounts(line: string): number[] {
  const found: number[] = [];
  const pattern = new RegExp(
    String.raw`${LIRA}\s*(${NUMBER})|(${NUMBER})\s*${LIRA}(?![A-Za-zÇĞİÖŞÜçğıöşü])`,
    'gi',
  );
  for (const match of tightenAmounts(line).matchAll(pattern)) {
    const value = parseMoney(match[1] ?? match[2]);
    if (value != null && value > 0) found.push(value);
  }
  return found;
}

/** Para birimi yazmayan ama kuruşu olan sayılar: fişteki "*1.250,00". */
function decimalAmounts(line: string): number[] {
  const found: number[] = [];
  /**
   * Sırayla: 1.250,00 · 1.250.00 (virgül nokta okunmuş) · 1.25000 (virgül
   * kaçmış) · 1,250.00 (İngilizce yazım). Kaçık virgüllü iki kalıp, stok
   * kodu ve seri numarasıyla karışmasın diye rakamın başından tutuyor.
   */
  const pattern =
    /\d[\d.]*,\d{1,2}(?!\d)|(?<![\d.,])\d{1,3}(?:\.\d{3})+\.\d{2}(?![\d.,])|(?<![\d.,])\d{1,3}(?:\.\d{3})+\d{2}(?![\d.,])|\d[\d,]*\.\d{2}(?!\d)/g;
  for (const match of tightenAmounts(line).matchAll(pattern)) {
    const value = parseMoney(match[0]);
    if (value != null && value > 0) found.push(value);
  }
  return found;
}

/**
 * Kuruşsuz, para birimsiz ama binlik noktalı sayılar: "127.999".
 * Okuyucu ",00"ı düşürünce ya da belge kuruş yazmayınca tutar böyle kalır.
 * Tek başına zayıf bir işaret; o yüzden yalnızca sağlamada ve etiketli
 * satırda kullanılıyor, "en büyük sayı toplamdır" tahmininde değil.
 */
function bareThousands(line: string): number[] {
  const found: number[] = [];
  const pattern = /(?<![\d.,/:-])\d{1,3}(?:\.\d{3})+(?![\d.,/:-])(?!\s*[A-Za-zÇĞİÖŞÜçğıöşü%])/g;
  /**
   * Ardından harf gelen sayı para değil, miktardır: "1.000 USD", "1.250 gram",
   * "2.000 adet". (TL/₺ yazanları `liraAmounts` zaten alıyor.)
   */
  for (const match of tightenAmounts(line).matchAll(pattern)) {
    const value = parseMoney(match[0]);
    if (value != null && value > 0) found.push(value);
  }
  return found;
}

/** Satırdaki bütün para adayları, aynı rakam iki kalıba uysa da bir kez. */
function anyAmounts(line: string): number[] {
  return [...new Set([...liraAmounts(line), ...decimalAmounts(line), ...bareThousands(line)])];
}

/* ------------------------------------------------------------------ */
/* Tarih                                                               */
/* ------------------------------------------------------------------ */

const MONTHS: Record<string, number> = {
  oca: 1, ocak: 1, jan: 1, january: 1,
  sub: 2, subat: 2, feb: 2, february: 2,
  mar: 3, mart: 3, march: 3,
  nis: 4, nisan: 4, apr: 4, april: 4,
  may: 5, mayis: 5,
  haz: 6, haziran: 6, jun: 6, june: 6,
  tem: 7, temmuz: 7, jul: 7, july: 7,
  agu: 8, agustos: 8, aug: 8, august: 8,
  eyl: 9, eylul: 9, sep: 9, sept: 9, september: 9,
  eki: 10, ekim: 10, oct: 10, october: 10,
  kas: 11, kasim: 11, nov: 11, november: 11,
  ara: 12, aralik: 12, dec: 12, december: 12,
};

const DATE_HINT = /tarih|date|siparis|islem|zaman|olusturul|duzenle/;

function findDate(lines: string[], now: Date): { iso: string } | null {
  const candidates: { iso: string; hinted: boolean }[] = [];

  lines.forEach((line, index) => {
    /**
     * Yazı okuyucu sütunları ayırır: "Tarih:" bir satırda, tarihin kendisi
     * bir-iki satır aşağıda kalır. Etiket hemen üstteyse de ipucu sayıyoruz.
     */
    const hinted = [line, lines[index - 1] ?? '', lines[index - 2] ?? ''].some((nearby) =>
      DATE_HINT.test(normalizeTr(nearby)),
    );
    const push = (day: number, month: number, year: number) => {
      const parsed = parsePurchaseDate(`${day}.${month}.${year}`, now);
      if (parsed) candidates.push({ iso: parsed.iso, hinted });
    };

    // 2026-12-14 (borsa ekranları, e-arşiv)
    for (const m of line.matchAll(/(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/g)) {
      push(Number(m[3]), Number(m[2]), Number(m[1]));
    }
    // 14.12.2026 · 14/12/2026 · 14-12-2026 · "24. 07. 2026" (e-arşiv faturalar boşluklu yazar)
    // Bulanık görselde nokta virgül okunur ("24.07, 2026"), rakam harf okunur ("2O26").
    for (const m of fixDigits(line).matchAll(/(?<!\d)(\d{1,2})(?:[/-]|[.,]\s?)(\d{1,2})(?:[/-]|[.,]\s?)(\d{4})(?!\d)/g)) {
      push(Number(m[1]), Number(m[2]), Number(m[3]));
    }
    // 14.12.26 — yazarkasa fişlerinde iki haneli yıl
    for (const m of line.matchAll(/(?<![\d.,])(\d{1,2})[./-](\d{1,2})[./-](\d{2})(?![\d.,])/g)) {
      push(Number(m[1]), Number(m[2]), 2000 + Number(m[3]));
    }
    // 14 Aralık 2026 · 14 Ara 2026 · 14 Dec 2026
    for (const m of normalizeTr(line).matchAll(/(?<!\d)(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})(?!\d)/g)) {
      const month = MONTHS[m[2]];
      if (month) push(Number(m[1]), month, Number(m[3]));
    }
  });

  /**
   * Birden fazla tarih varsa: önce "tarih / sipariş / işlem" yazan satırdaki,
   * yoksa metinde ilk geçen. Sipariş ekranında sipariş tarihi teslimat
   * tarihinden önce yazar; ileri tarihler (son iade günü) zaten elenmiş olur.
   */
  return candidates.find((candidate) => candidate.hinted) ?? candidates[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Kripto, döviz, altın                                                */
/* ------------------------------------------------------------------ */

interface MarketHit {
  type: AssetTypeDef;
  quantity: number | null;
  unit: QuantityUnit;
  /** İşlem çiftinin karşı tarafı (TRY, USDT…); bilinmiyorsa null. */
  quoteCurrency: string | null;
}

const CRYPTO_TYPES = ASSET_TYPES.filter((type) => type.quote?.kind === 'crypto');
const FX_TYPES = ASSET_TYPES.filter((type) => type.quote?.kind === 'fx');
const QUOTE_CODES = ['TRY', 'TL', 'USDT', 'USDC', 'USD', 'EUR', 'BUSD', 'FDUSD'];

function quantityBefore(lines: string[], symbol: string, flags = 'i'): number | null {
  const pattern = new RegExp(String.raw`(?<![\d.,])(${NUMBER})\s*${symbol}(?![A-Za-z])`, flags);
  /**
   * "Miktar / Adet / Alınan" yazan satır önceliklidir: aynı ekranda
   * "1 BTC = 3.450.000 TRY" gibi kur satırı da olur, onu miktar sanmamalıyız.
   */
  const ordered = [
    ...lines.filter((line) => /miktar|adet|alinan|amount|quantity|filled|gerceklesen/.test(normalizeTr(line))),
    ...lines.filter((line) => !/=|kur|fiyat|price|rate/.test(normalizeTr(line))),
    ...lines,
  ];
  for (const line of ordered) {
    const match = line.match(pattern);
    const value = match ? parseLooseNumber(match[1]) : null;
    if (value != null && value > 0) return value;
  }
  return null;
}

function findCrypto(lines: string[], storeInvoice: boolean): MarketHit | null {
  const text = lines.join('\n');

  // 1) İşlem çifti en güvenilir işaret: BTC/TRY, ETH_USDT, BTCTRY
  for (const type of CRYPTO_TYPES) {
    const symbol = type.quote!.symbol;
    const pair = text.match(
      new RegExp(String.raw`(?<![A-Za-z])${symbol}\s*[/_\-]?\s*(${QUOTE_CODES.join('|')})(?![A-Za-z])`, 'i'),
    );
    if (pair && pair[1].toUpperCase() !== symbol) {
      return {
        type,
        quantity: quantityBefore(lines, symbol),
        unit: 'miktar',
        quoteCurrency: pair[1].toUpperCase(),
      };
    }
  }

  /**
   * Buradan sonrası daha gevşek işaretler. Mağaza faturasında bunlara
   * bakmıyoruz: "2 sol ayakkabı" Solana değildir. Sembol de BÜYÜK harfle
   * aranıyor; borsa ekranları öyle yazar.
   */
  if (storeInvoice) return null;

  // 2) "0,0125 BTC" gibi miktar + sembol. USDT hem coin hem karşı para olduğu
  //    için sona bırakılıyor: "100 USDT" yazan ekran çoğu zaman bir ödemedir.
  const bySymbol = [...CRYPTO_TYPES].sort(
    (a, b) => Number(a.quote!.symbol === 'USDT') - Number(b.quote!.symbol === 'USDT'),
  );
  for (const type of bySymbol) {
    const quantity = quantityBefore(lines, type.quote!.symbol, '');
    if (quantity != null) return { type, quantity, unit: 'miktar', quoteCurrency: null };
  }

  // 3) Adı geçiyor mu ("Bitcoin satın alındı")
  const normalized = normalizeTr(text);
  for (const type of CRYPTO_TYPES) {
    const label = normalizeTr(type.label);
    if (label.length >= 4 && new RegExp(String.raw`(?<![a-z])${escapeRegExp(label)}(?![a-z])`).test(normalized)) {
      return { type, quantity: null, unit: 'miktar', quoteCurrency: null };
    }
  }
  return null;
}

function findFx(lines: string[]): MarketHit | null {
  const normalized = normalizeTr(lines.join('\n'));
  /**
   * Döviz kodu her faturada geçebilir ("Garanti: 2 yıl, fiyat 999 USD").
   * Döviz ALIMI saymak için alım/kur kelimesi de arıyoruz.
   */
  if (
    !/doviz|(?<![a-z])(?:alis|alim|kur|kuru)(?![a-z])|satin al|exchange|bozdur|(?<![a-z])cevir/.test(
      normalized,
    )
  ) {
    return null;
  }

  for (const type of FX_TYPES) {
    const symbol = type.quote!.symbol;
    const quantity = quantityBefore(lines, symbol);
    if (quantity != null) return { type, quantity, unit: 'miktar', quoteCurrency: 'TRY' };
  }
  return null;
}

/**
 * Altın/gümüş adları. Tek kelimeye güvenmiyoruz: "Cumhuriyet Cd." bir
 * adrestir, "Reşat" bir isimdir, "çeyrek" bir dönerdir. Gerçek bir faturada
 * bunu denedik ve telefon faturası Cumhuriyet altını çıktı; o yüzden hem
 * kalıp dar, hem de metinde altından/gümüşten söz edilmesi şart.
 */
const METAL_ALIASES: { pattern: RegExp; typeId: string; unit: QuantityUnit }[] = [
  { pattern: /(?<![a-z])ceyrek(?![a-z])/, typeId: 'gold_ceyrek', unit: 'adet' },
  { pattern: /yarim altin|(?<![a-z])yarim ziynet/, typeId: 'gold_yarim', unit: 'adet' },
  { pattern: /tam altin|(?<![a-z])tam ziynet/, typeId: 'gold_tam', unit: 'adet' },
  { pattern: /resat altin|(?<![a-z])resat lira/, typeId: 'gold_resat', unit: 'adet' },
  { pattern: /cumhuriyet altin|cumhuriyet ata|ata cumhuriyet|cumhuriyet lira|ata altin|ata lira/, typeId: 'gold_ata', unit: 'adet' },
  { pattern: /gram altin|gr altin|has altin|24 ayar altin|kulce altin/, typeId: 'gold_gram', unit: 'gram' },
  { pattern: /gram gumus|gr gumus|has gumus/, typeId: 'silver_gram', unit: 'gram' },
];

const METAL_CONTEXT = /(?<![a-z])altin(?:i|in|lar|lari)?(?![a-z])|kuyum|ziynet|sarraf|(?<![a-z])gumus/;

function findMetal(lines: string[]): MarketHit | null {
  const normalized = normalizeTr(lines.join('\n'));
  if (!METAL_CONTEXT.test(normalized)) return null;
  const alias = METAL_ALIASES.find((entry) => entry.pattern.test(normalized));
  const type = alias ? getAssetType(alias.typeId) : null;
  if (!alias || !type) return null;

  let quantity: number | null = null;
  const pattern =
    alias.unit === 'gram'
      ? new RegExp(String.raw`(?<![\d.,])(${NUMBER})\s*(?:gram|gr|g)(?![a-z])`)
      : new RegExp(String.raw`(?<![\d.,])(${NUMBER})\s*(?:adet|ad|tane|x)(?![a-z])`);
  const match = normalized.match(pattern);
  if (match) quantity = parseLooseNumber(match[1]);

  return { type, quantity, unit: alias.unit, quoteCurrency: 'TRY' };
}

/**
 * Borsa/kuyumcu ekranındaki ödenen toplam.
 *
 * "En büyük TL rakamı" burada YANLIŞ cevaptır: 0,0125 BTC alınan ekranda en
 * büyük rakam birim fiyattır (3.450.000 ₺), ödenen 43.125 ₺'dir. O yüzden
 * önce etikete, sonra tutarlılığa (fiyat × miktar ≈ toplam) bakıyoruz;
 * ikisi de tutmazsa ve birden fazla rakam varsa tahmin etmiyoruz.
 */
function findMarketTotal(lines: string[], quantity: number | null): number | null {
  const labelled = amountOnLabelledLine(lines, [/toplam|total|odenen|harcanan|islem tutari|tutar/]);
  if (labelled != null) return labelled;

  const amounts = lines.flatMap(liraAmounts);
  const unique = [...new Set(amounts)];
  if (unique.length === 1) return unique[0];

  if (quantity != null && quantity > 0) {
    for (const total of unique) {
      const matches = unique.some(
        (price) => price !== total && Math.abs(price * quantity - total) / total < 0.03,
      );
      if (matches) return total;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Mağaza fişi, fatura, sipariş ekranı                                 */
/* ------------------------------------------------------------------ */

/** Toplam sanılmaması gereken satırlar. */
const NOT_TOTAL =
  /kdv|ara toplam|aratoplam|indirim|para ustu|paraustu|nakit|kargo|puan|taksit|iskonto|matrah|mal hizmet|mal degeri|haric/;

function amountOnLabelledLine(
  lines: string[],
  labels: RegExp[],
  mode: 'both' | 'same-line' | 'column' = 'both',
): number | null {
  for (const label of labels) {
    for (let index = 0; index < lines.length; index += 1) {
      const normalized = normalizeTr(lines[index]);
      if (!label.test(normalized) || NOT_TOTAL.test(normalized)) continue;

      const here = anyAmounts(lines[index]);
      if (here.length > 0) {
        if (mode === 'column') continue;
        return Math.max(...here);
      }
      if (mode === 'same-line') continue;

      /**
       * Yazı okuyucu sütunları ayrı bloklara böler: "TOPLAM" bir satırda,
       * rakamı bir sonrakinde kalır. Hemen altındaki satır yalnızca bir
       * tutardan ibaretse onu alıyoruz.
       */
      const paired = columnAmount(lines, index);
      if (paired != null) return paired;
    }
  }
  return null;
}

const AMOUNT_ONLY = /^[^A-Za-zÇĞİÖŞÜçğıöşü]*(?:₺|TL|TRY)?[^A-Za-zÇĞİÖŞÜçğıöşü]*(?:TL|TRY)?$/i;

function amountOnly(line: string | undefined): number | null {
  if (!line || !AMOUNT_ONLY.test(line)) return null;
  const found = anyAmounts(line);
  return found.length > 0 ? Math.max(...found) : null;
}

/** Rakamsız, kısa satır: "KDV Toplam:", "Toplam:", "Ödenen". */
function labelOnly(line: string | undefined): boolean {
  return line != null && line.length <= 30 && !/\d/.test(line) && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(line);
}

/**
 * Etiketin rakamı aynı satırda değilse sütundan bulur.
 *
 * Faturada etiketler solda alt alta, rakamlar sağda alt alta durur; okuyucu
 * bunları iki ayrı blok verir:
 *
 *     KDV Toplam:        21.783,00
 *     Toplam:      →    130.698,00
 *
 * "Toplam"ın hemen altındaki rakamı almak KDV'yi toplam sanmak olur (gerçek
 * bir faturada oldu). Etiket, kendi bloğunda kaçıncı sıradaysa rakam
 * bloğunda da o sıradakini alıyoruz.
 */
function columnAmount(lines: string[], labelIndex: number): number | null {
  let first = labelIndex;
  while (labelOnly(lines[first - 1])) first -= 1;
  let last = labelIndex;
  while (labelOnly(lines[last + 1])) last += 1;

  const amounts: number[] = [];
  for (let index = last + 1; index < lines.length; index += 1) {
    const value = amountOnly(lines[index]);
    if (value == null) break;
    amounts.push(value);
  }
  return amounts[labelIndex - first] ?? null;
}

/** KDV'li fiyatın içindeki vergi ve matrah payları: bunlar kalem değildir. */
const VAT_RATES = [0.01, 0.08, 0.1, 0.18, 0.2];

/**
 * Faturadaki kalem tutarları — yalnızca toplamı tam tutuyorlarsa.
 *
 * Kalem satırını sütunlardan güvenle seçemiyoruz; onun yerine sağlama
 * yapıyoruz: KDV ve matrah gibi duranları eleyip, toplamı veren iki ya da
 * daha fazla tutar arıyoruz. Bulamazsak null — tahmin yürütmüyoruz.
 */
function findItemAmounts(lines: string[], total: number): number[] | null {
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.02, b * 0.0005);
  const candidates = lines
    /**
     * "Kargo" / "Ara Toplam" yazan satır da, hemen altına düşen rakamı da
     * kalem değildir. Ama yalnızca etiket-rakam-etiket-rakam diye sıralı
     * okunmuşsa: rakamlar blok hâlinde alt alta geliyorsa bir üstteki etiket
     * o rakamın etiketi değildir, eleme yapmıyoruz.
     */
    .filter(
      (line, index) =>
        !NOT_TOTAL.test(normalizeTr(line)) &&
        !(
          labelOnly(lines[index - 1]) &&
          NOT_TOTAL.test(normalizeTr(lines[index - 1])) &&
          amountOnly(lines[index + 1]) == null
        ),
    )
    .flatMap(anyAmounts)
    .filter((amount) => amount < total && !near(amount, total))
    .filter(
      (amount) =>
        !VAT_RATES.some(
          (rate) => near(amount, (total * rate) / (1 + rate)) || near(amount, total / (1 + rate)),
        ),
    )
    .slice(0, 10);

  let best: number[] | null = null;
  const count = candidates.length;
  for (let mask = 1; mask < 1 << count; mask += 1) {
    const picked = candidates.filter((_, bit) => (mask >> bit) & 1);
    if (picked.length < 2) continue;
    const sum = picked.reduce((acc, value) => acc + value, 0);
    if (near(sum, total) && (best == null || picked.length < best.length)) best = picked;
  }
  return best;
}

function formatPlain(value: number): string {
  const [whole, fraction] = value.toFixed(2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fraction === '00' ? grouped : `${grouped},${fraction}`;
}

/**
 * Mağaza faturası / kasa fişi mi? Öyleyse içindeki kısa kelimeleri kripto
 * ya da döviz sanmıyoruz.
 */
function looksLikeStoreInvoice(lines: string[]): boolean {
  return /fatura|e-arsiv|(?<![a-z])kdv|mersis|vergi dairesi|ticaret sicil|kasiyer|(?<![a-z])fis no|yazarkasa|irsaliye/.test(
    normalizeTr(lines.join('\n')),
  );
}

/**
 * Etiketsiz de bulunabilen toplam: sağlaması tutan tutar.
 *
 * Faturada toplamın yanında hep şahitleri olur — KDV'si, matrahı, kalemlerin
 * toplamı, bir de çoğu zaman kendisi ikinci kez yazar. Okuyucu sütunları
 * hangi sırayla verirse versin bu ilişki bozulmaz; o yüzden etiket rakamın
 * yanında değilse önce buna bakıyoruz.
 */
function consistentTotal(lines: string[]): number | null {
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.02, b * 0.0005);
  /**
   * Şahit olarak (aday olarak değil) iki ayırıcısı da kaçmış rakamları da
   * sayıyoruz: tek başına duran "10891500", 108.915,00 olabilir.
   */
  const stripped = lines
    .filter((line) => /^\d{5,11}$/.test(line))
    .map((line) => Number(line) / 100);
  const all = [...lines.flatMap(anyAmounts), ...stripped];
  /**
   * Toplamın kendi rakamı bozuk okunmuş olabilir. Matrah ile KDV'si ikisi de
   * sayfadaysa (biri ötekinin %1/8/10/18/20'si) toplam onların toplamıdır —
   * toplam satırını hiç okuyamasak bile.
   */
  const derived: number[] = [];
  for (const net of all) {
    for (const vat of all) {
      if (vat < net && VAT_RATES.some((rate) => near(vat, net * rate))) {
        derived.push(Math.round((net + vat) * 100) / 100);
      }
    }
  }
  const candidates = [
    ...new Set([
      ...lines.filter((line) => !NOT_TOTAL.test(normalizeTr(line))).flatMap(anyAmounts),
      ...derived,
    ]),
  ];

  let best: { total: number; score: number } | null = null;
  for (const total of candidates) {
    let score = 0;
    if (VAT_RATES.some((rate) => all.some((a) => near(a, (total * rate) / (1 + rate))))) score += 2;
    if (VAT_RATES.some((rate) => all.some((a) => near(a, total / (1 + rate))))) score += 2;
    if (all.filter((a) => a === total).length >= 2) score += 1;
    if (findItemAmounts(lines, total) != null) score += 2;
    if (score < 2) continue;
    if (best == null || score > best.score || (score === best.score && total > best.total)) {
      best = { total, score };
    }
  }
  return best?.total ?? null;
}

/**
 * Yazıyla tutar: "YALNIZ Yüzotuzbinaltıyüzdoksansekiz TL".
 *
 * Faturada toplam bir de yazıyla yazar ve orada nokta da virgül de yoktur;
 * rakamı yanlış okumanın yolu kalmaz. Bulursak toplam odur.
 */
const NUMBER_WORDS: [string, number][] = [
  ['milyar', 1e9], ['milyon', 1e6], ['bin', 1000], ['yuz', 100],
  ['doksan', 90], ['seksen', 80], ['yetmis', 70], ['altmis', 60], ['elli', 50],
  ['kirk', 40], ['otuz', 30], ['yirmi', 20], ['on', 10],
  ['dokuz', 9], ['sekiz', 8], ['yedi', 7], ['alti', 6], ['bes', 5],
  ['dort', 4], ['uc', 3], ['iki', 2], ['bir', 1],
];

export function parseTurkishNumberWords(text: string): number | null {
  let rest = normalizeTr(text).replace(/[^a-z]/g, '');
  if (!rest) return null;

  let total = 0;
  let group = 0; // binlik grubun içi (0-999)
  let seen = false;
  while (rest) {
    const hit = NUMBER_WORDS.find(([word]) => rest.startsWith(word));
    if (!hit) return null;
    const [word, value] = hit;
    rest = rest.slice(word.length);
    seen = true;
    if (value === 100) {
      // "yüz" tek başına 100'dür, önünde rakam varsa onu yüzler: "altıyüz".
      if (group === 0) group = 100;
      else if (group < 10) group *= 100;
      else return null;
    } else if (value >= 1000) {
      total += (group || 1) * value;
      group = 0;
    } else group += value;
  }
  return seen ? total + group : null;
}

function totalInWords(lines: string[]): number | null {
  for (const line of lines) {
    const match = normalizeTr(line).match(/yalniz\s*:?\s*(.+?)\s*(?:tl|turk lirasi|lira)(?![a-z])(.*)$/);
    if (!match) continue;
    const lira = parseTurkishNumberWords(match[1]);
    if (lira == null || lira <= 0) continue;
    const kurusText = match[2].match(/([a-z\s]+?)\s*(?:kurus|kr)(?![a-z])/);
    const kurus = kurusText ? parseTurkishNumberWords(kurusText[1]) : null;
    return lira + (kurus != null && kurus < 100 ? kurus / 100 : 0);
  }
  return null;
}

function findReceiptTotal(lines: string[]): number | null {
  // 0) Yazıyla tutar varsa tartışma biter.
  const inWords = totalInWords(lines);
  if (inWords != null) return inWords;

  const strong = [
    /odenecek tutar|odenen tutar|genel toplam|vergiler dahil/,
    /toplam tutar|siparis tutari|odeme tutari/,
    /toplam|total/,
  ];
  const weak = [/tutar|odenen|amount/];

  // 1) "Toplam" etiketi rakamıyla aynı satırda: en sağlam hâl.
  const sameLine = amountOnLabelledLine(lines, strong, 'same-line');
  if (sameLine != null) return sameLine;

  // 2) Sağlaması tutan tutar (KDV'si, matrahı, kalemleri onu doğruluyor).
  const consistent = consistentTotal(lines);
  if (consistent != null) return consistent;

  // 3) Zayıf etiket aynı satırda, sonra sütundan eşleştirme.
  const labelled =
    amountOnLabelledLine(lines, weak, 'same-line') ??
    amountOnLabelledLine(lines, [...strong, ...weak], 'column');
  if (labelled != null) return labelled;

  /**
   * Etiket yoksa en büyük tutar. Mağaza alışverişinde ödenen, kalemlerin
   * her birinden büyüktür; "verilen nakit" gibi daha büyük olabilecek
   * satırlar baştan eleniyor.
   */
  const usable = lines.filter((line) => !NOT_TOTAL.test(normalizeTr(line)));
  const amounts = usable.flatMap((line) => {
    const lira = liraAmounts(line);
    return lira.length > 0 ? lira : decimalAmounts(line);
  });
  if (amounts.length > 0) return Math.max(...amounts);

  /**
   * Kuruşlu ya da "TL" yazan tek bir rakam yok. Kuruşsuz binlikli sayıya
   * yalnızca TEK bir tane varsa güveniyoruz; birden fazlaysa hangisinin
   * tutar olduğunu bilemeyiz, boş bırakmak uydurmaktan iyidir.
   */
  const bare = [...new Set(usable.flatMap(bareThousands))];
  return bare.length === 1 ? bare[0] : null;
}

/**
 * Ürün türünü ele veren kelimeler. Kataloğun kendi anahtar kelimeleri
 * burada kullanılamıyor: "saat" her fişte geçer (Saat: 14:32), "kart" da
 * (kredi kartı), "para" da (para üstü). Buradakiler bilerek dar tutuldu.
 */
const PRODUCT_HINTS: { typeId: string; words: string[] }[] = [
  {
    typeId: 'manual_photo',
    words: ['fotograf makinesi', 'kamera', 'objektif', 'lens', 'gopro', 'tripod'],
  },
  {
    typeId: 'manual_watch',
    words: ['kol saati', 'rolex', 'omega', 'seiko', 'casio', 'tissot', 'akilli saat', 'apple watch'],
  },
  {
    typeId: 'manual_electronics',
    words: [
      'iphone', 'galaxy', 'xiaomi', 'redmi', 'huawei', 'telefon', 'laptop', 'notebook', 'macbook',
      'ipad', 'tablet', 'bilgisayar', 'monitor', 'televizyon', 'playstation', 'ps5', 'xbox',
      'nintendo', 'kulaklik', 'airpods', 'ekran karti', 'hoparlor', 'drone', 'konsol', 'smart tv',
    ],
  },
  { typeId: 'manual_bicycle', words: ['bisiklet', 'scooter'] },
  {
    typeId: 'manual_furniture',
    words: [
      'koltuk', 'kanepe', 'yemek masasi', 'sandalye', 'yatak', 'gardirop', 'buzdolabi',
      'camasir makinesi', 'bulasik makinesi', 'kurutma makinesi', 'firin', 'klima', 'mobilya',
      'sehpa', 'kitaplik', 'supurge',
    ],
  },
  { typeId: 'manual_vehicle', words: ['otomobil', 'motosiklet'] },
  { typeId: 'gem_solitaire', words: ['tektas', 'pirlanta'] },
  { typeId: 'manual_collectible', words: ['koleksiyon', 'antika', 'plak'] },
  { typeId: 'manual_hobby', words: ['gitar', 'olta', 'cadir', 'kamp'] },
];

/** Ürün adı olamayacak satırlar: fişin kendi lafı. */
const NOT_A_PRODUCT =
  /toplam|kdv|tarih|saat|fis|fatura|vergi|adres|tel|mersis|tesekkur|kredi|nakit|siparis|kargo|teslim|odeme|banka|musteri|kasiyer|magaza|a\.s\.|ltd|www|http|@|iade|tutar|indirim|puan|taksit|onay|z no|eku|sicil/;

function findProduct(lines: string[]): { typeId: string | null; name: string | null; guessed: boolean } {
  /**
   * Kelimeler özelden genele dizili ("iphone" önce, "telefon" sonra) ve önce
   * kelimeye, sonra satıra bakıyoruz. Faturada "AKILLI TELEFONLAR (APPLE)"
   * diye bir grup başlığı, altında asıl ürün satırı olur; ad olarak başlığı
   * değil "IPHONE 17 PRO MAX" yazan satırı istiyoruz.
   */
  for (const hint of PRODUCT_HINTS) {
    if (!getAssetType(hint.typeId)) continue;
    for (const word of hint.words) {
      const pattern = new RegExp(String.raw`(?<![a-z])${escapeRegExp(word)}`);
      const line = lines.find((candidate) => pattern.test(normalizeTr(candidate)));
      if (line) {
        return { typeId: hint.typeId, name: cleanProductName(fromModelWord(line, word)), guessed: false };
      }
    }
  }

  /**
   * Tür çıkmadı. Ad için en uzun "ürün gibi duran" satırı öneriyoruz:
   * sipariş ekranlarında ürün başlığı sayfanın en uzun yazısıdır. Bu bir
   * tahmin, ekranda da öyle yazıyor.
   */
  const candidates = lines
    .map(cleanProductName)
    .filter((line): line is string => line != null)
    .filter((line) => {
      const normalized = normalizeTr(line);
      const letters = normalized.replace(/[^a-z]/g, '').length;
      return (
        line.length >= 8 &&
        letters / line.length > 0.55 &&
        line.split(' ').length >= 2 &&
        !NOT_A_PRODUCT.test(normalized)
      );
    })
    .sort((a, b) => b.length - a.length);

  return { typeId: null, name: candidates[0] ?? null, guessed: candidates.length > 0 };
}

/**
 * Model adı satırın ortasında başlıyorsa ve önündeki şey stok koduysa
 * (içinde rakam var) adı model adından başlatır:
 * "APPLE MFYN4TUIA IPHONE 17 PRO MAX" → "IPHONE 17 PRO MAX".
 * "Samsung Galaxy S25"e dokunmaz: önünde kod değil marka var.
 */
const MODEL_WORDS = new Set([
  'iphone', 'galaxy', 'redmi', 'macbook', 'ipad', 'playstation', 'ps5', 'xbox', 'nintendo',
  'airpods', 'gopro', 'apple watch', 'rolex', 'omega', 'seiko', 'casio', 'tissot',
]);

function fromModelWord(line: string, word: string): string {
  if (!MODEL_WORDS.has(word)) return line;
  const at = line.toLowerCase().indexOf(word);
  if (at <= 0 || !/\d/.test(line.slice(0, at))) return line;
  return line.slice(at);
}

/** Satır sonundaki fiyatı, adedi ve fiş işaretlerini atıp adı bırakır. */
function cleanProductName(line: string): string | null {
  const cleaned = line
    .replace(new RegExp(String.raw`\s*[*x×]?\s*(?:${LIRA}\s*)?${NUMBER}\s*(?:${LIRA})?\s*$`, 'i'), (tail) =>
      /[.,]\d{2}\s*(?:₺|TL|TRY)?\s*$|₺|TL|TRY/i.test(tail) ? '' : tail,
    )
    .replace(/%\d{1,2}\s*$/, '')
    .replace(/^[\d\s*x×.-]+(?=[A-Za-zÇĞİÖŞÜçğıöşü])/, '')
    // Baştaki stok kodu: "APPLE.MFYN4TU/A IPHONE 17 PRO MAX" → "IPHONE 17 PRO MAX"
    .replace(/^(?=\S*\d)(?=\S*[./])\S{6,}\s+(?=\S+\s+\S)/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 3) return null;
  return cleaned.length > 60 ? `${cleaned.slice(0, 60).trim()}…` : cleaned;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
