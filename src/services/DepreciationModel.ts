import { AssetCategory, AssetCondition } from '@/types';

/**
 * DepreciationModel — "aldığım şey eskidi, reel olarak ne kadar kaldı".
 *
 * Bu dosya SADECE reel değer kaybını modeller. Enflasyon düzeltmesi
 * InflationService'in işi; ikisi ValuationService'te çarpılır:
 *
 *   bugünkü değer = alış fiyatı × enflasyon çarpanı × reel oran × kondisyon
 *
 * ──────────────────────────────────────────────────────────────────────
 * DÜRÜSTLÜK NOTU — bu katsayılar ölçülmüş veri DEĞİLDİR.
 *
 * Altın gramajı gibi hesaplanabilir bir şey değil bu; ikinci el piyasasının
 * genel davranışına dayanan kabullerdir. Bu yüzden:
 *   - üretilen değer her zaman "tahmin" etiketiyle gösterilir,
 *   - güven skoru bilinçli olarak orta seviyede tutulur (bkz. RELIABILITY),
 *   - kullanıcı kendi fiyatını girdiği anda tahmin devreden çıkar.
 *
 * Kullanıcının girdiği fiyat her zaman bu modelden üstündür.
 * ──────────────────────────────────────────────────────────────────────
 *
 * Eğri: retention(t) = floor + (atZero − floor) · e^(−decay · t)
 *   atZero : mağazadan çıkar çıkmaz kalan oran ("ikinci el" damgası)
 *   floor  : dibi — çalışan bir mal hiçbir zaman sıfır etmez
 *   decay  : yıllık erime hızı
 */

export interface DepreciationCurve {
  /** Alındığı an kalan reel oran. */
  atZero: number;
  /** Asimptot — bundan aşağı inmez. */
  floor: number;
  /** Yıllık erime katsayısı. */
  decay: number;
  /** Bu kategoride tahmin üretilsin mi (altın/döviz canlı fiyatlı, gerekmez). */
  usesEstimate: boolean;
  /** Kullanıcıya gösterilecek kısa gerekçe. */
  note: string;
}

const CURVES: Record<AssetCategory, DepreciationCurve> = {
  // Canlı fiyatı olanlar bu yola hiç girmez.
  gold: { atZero: 1, floor: 1, decay: 0, usesEstimate: false, note: 'Altın gram fiyatından hesaplanır' },
  silver: { atZero: 1, floor: 1, decay: 0, usesEstimate: false, note: 'Gümüş gram fiyatından hesaplanır' },
  currency: { atZero: 1, floor: 1, decay: 0, usesEstimate: false, note: 'Kurdan hesaplanır' },
  crypto: { atZero: 1, floor: 1, decay: 0, usesEstimate: false, note: 'Piyasa fiyatından hesaplanır' },

  // Elektronik en hızlı eriyen kalem: yeni model çıktıkça eskisi çakılır.
  electronics: {
    atZero: 0.75,
    floor: 0.08,
    decay: 0.45,
    usesEstimate: true,
    note: 'Elektronikte yeni model çıktıkça eskisi hızlı değer kaybeder',
  },
  // Gövde değer kaybeder ama lens/objektif uzun süre para eder.
  photography: {
    atZero: 0.8,
    floor: 0.3,
    decay: 0.25,
    usesEstimate: true,
    note: 'Lens ve objektifler değerini uzun süre korur',
  },
  // Mekanik saat neredeyse eskimez; akıllı saat eskir — ortalaması alındı.
  watch: {
    atZero: 0.8,
    floor: 0.45,
    decay: 0.18,
    usesEstimate: true,
    note: 'Saatte değer kaybı yavaştır',
  },
  vehicle: {
    atZero: 0.88,
    floor: 0.18,
    decay: 0.16,
    usesEstimate: true,
    note: 'Araçta ilk yıl kaybı sert, sonrası yavaşlar',
  },
  bicycle: {
    atZero: 0.72,
    floor: 0.15,
    decay: 0.3,
    usesEstimate: true,
    note: 'Bisiklet/scooter ikinci elde belirgin kaybeder',
  },
  // Mobilyanın ikinci eli acımasızdır: taşıma masrafı alıcıyı caydırır.
  furniture: {
    atZero: 0.6,
    floor: 0.07,
    decay: 0.38,
    usesEstimate: true,
    note: 'Mobilya ve beyaz eşyada ikinci el çok düşüktür',
  },
  /**
   * Koleksiyonda eğri yok: plak, pul, antika reel olarak değer de kazanabilir.
   * Değer kazandığını iddia etmiyoruz, reel olarak sabit varsayıyoruz —
   * ama güven skoru bu kategoride düşük tutuluyor.
   */
  collectible: {
    atZero: 0.95,
    floor: 0.95,
    decay: 0,
    usesEstimate: true,
    note: 'Koleksiyonda reel değer sabit varsayıldı — gerçekte çok değişken',
  },
  // Pırlanta/taşta perakende marjı anında gider, taşın kendisi kalır.
  jewelry: {
    atZero: 0.7,
    floor: 0.5,
    decay: 0.08,
    usesEstimate: true,
    note: 'Takıda mağaza kârı satarken geri gelmez, taş değerini korur',
  },
  // Gayrimenkulde reel değer kabaca yatay; asıl hareket enflasyondan gelir.
  property: {
    atZero: 0.97,
    floor: 0.9,
    decay: 0.01,
    usesEstimate: true,
    note: 'Gayrimenkulde reel değer kabaca yatay varsayıldı',
  },
  other: {
    atZero: 0.7,
    floor: 0.12,
    decay: 0.28,
    usesEstimate: true,
    note: 'Genel ikinci el eğrisi uygulandı',
  },
};

/**
 * Kondisyon çarpanı. Eğri zaten ORTALAMA yıpranmayı içeriyor, yani
 * "İyi durumda" eğrinin kendisidir (×1). Diğer şıklar ona göre oynar;
 * böylece eskime iki kez sayılmaz.
 */
const CONDITION_MULTIPLIER: Record<AssetCondition, number> = {
  new: 1.18,
  likeNew: 1.08,
  good: 1.0,
  fair: 0.82,
  poor: 0.58,
};

const CONDITION_LABEL: Record<AssetCondition, string> = {
  new: 'sıfır',
  likeNew: 'sıfır ayarında',
  good: 'iyi durumda',
  fair: 'idare eder',
  poor: 'epey yıpranmış',
};

/**
 * Tahminin temel güvenilirliği. Canlı maden fiyatı 0.95 alıyor;
 * bu model bilinçli olarak onun epey altında.
 */
export const ESTIMATE_RELIABILITY = 0.45;

/** Kategoriye özel ek sorular bu katsayılarla değere dönüşür. */
export interface AttributeAdjustment {
  multiplier: number;
  explanation: string;
}

export interface DepreciationResult {
  /** Alış fiyatına uygulanacak toplam reel oran (kondisyon ve ek sorular dahil). */
  retention: number;
  /** Eğrinin tek başına verdiği oran. */
  curveRetention: number;
  conditionMultiplier: number;
  attributeAdjustments: AttributeAdjustment[];
  years: number;
  usesEstimate: boolean;
  /** Kullanıcıya gösterilecek satırlar. */
  factors: string[];
}

export function depreciationCurve(category: AssetCategory): DepreciationCurve {
  return CURVES[category] ?? CURVES.other;
}

export function conditionLabel(condition: AssetCondition): string {
  return CONDITION_LABEL[condition] ?? CONDITION_LABEL.good;
}

/**
 * Araç için ek düzeltmeler. Kilometre ve hasar kaydı, ikinci el araç
 * fiyatını kondisyon şıkkından çok daha fazla belirler.
 */
function vehicleAdjustments(
  attributes: Record<string, string>,
  years: number,
): AttributeAdjustment[] {
  const out: AttributeAdjustment[] = [];

  const km = toNumber(attributes.kilometre);
  if (km != null && km > 0 && years > 0.25) {
    /**
     * Türkiye'de yılda ~15.000 km normal kabul edilir. Beklenenden az
     * kullanılmışsa değer yukarı, fazlaysa aşağı gider. Her 10.000 km
     * sapma yaklaşık %2 — sınırı ±%20 ile kapatıyoruz ki uç değerler
     * saçma sonuç üretmesin.
     */
    const expected = years * 15_000;
    const deviation = expected - km;
    const raw = (deviation / 10_000) * 0.02;
    const multiplier = 1 + clamp(raw, -0.2, 0.2);
    const perYear = Math.round(km / Math.max(years, 1)).toLocaleString('tr-TR');
    out.push({
      multiplier,
      explanation: `Yılda ortalama ${perYear} km — beklenenin ${
        deviation >= 0 ? 'altında' : 'üstünde'
      } (${formatMultiplier(multiplier)})`,
    });
  }

  // Boyalı parça: her parça yaklaşık %1,5, en fazla %15.
  const painted = toNumber(attributes.boyali);
  if (painted != null && painted > 0) {
    const multiplier = 1 - Math.min(painted * 0.015, 0.15);
    out.push({
      multiplier,
      explanation: `${painted} boyalı parça (${formatMultiplier(multiplier)})`,
    });
  }

  // Değişen parça boyadan ağır basar: her parça %3, en fazla %25.
  const replaced = toNumber(attributes.degisen);
  if (replaced != null && replaced > 0) {
    const multiplier = 1 - Math.min(replaced * 0.03, 0.25);
    out.push({
      multiplier,
      explanation: `${replaced} değişen parça (${formatMultiplier(multiplier)})`,
    });
  }

  // Ağır hasar kaydı alıcıyı en çok kaçıran şey.
  const record = attributes.hasar;
  if (record === 'agir') {
    out.push({ multiplier: 0.7, explanation: 'Ağır hasar kaydı var (%30 düşüş)' });
  } else if (record === 'var') {
    out.push({ multiplier: 0.9, explanation: 'Hasar kaydı var (%10 düşüş)' });
  } else if (record === 'yok') {
    out.push({ multiplier: 1.05, explanation: 'Hasar kaydı yok (%5 artı)' });
  }

  return out;
}

/** Elektronikte kutu/fatura ve ekran durumu alıcı için belirleyici. */
function electronicsAdjustments(attributes: Record<string, string>): AttributeAdjustment[] {
  const out: AttributeAdjustment[] = [];
  if (attributes.kutu === 'var') {
    out.push({ multiplier: 1.06, explanation: 'Kutusu ve faturası var (%6 artı)' });
  }
  if (attributes.ekran === 'kirik') {
    out.push({ multiplier: 0.55, explanation: 'Ekran kırık/değişmiş (%45 düşüş)' });
  }
  const battery = toNumber(attributes.pil);
  if (battery != null && battery > 0 && battery < 100) {
    // %80 altı pil alıcıyı caydırır; %100'den her 10 puan düşüş ~%3.
    const multiplier = 1 - Math.min(((100 - battery) / 10) * 0.03, 0.25);
    out.push({ multiplier, explanation: `Pil sağlığı %${battery} (${formatMultiplier(multiplier)})` });
  }
  return out;
}

/**
 * Tahmini reel oranı hesaplar.
 *
 * @param category Varlık kategorisi — eğriyi seçer
 * @param condition Kullanıcının seçtiği durum
 * @param years Alıştan bu yana geçen yıl (ondalıklı)
 * @param attributes Türe özel cevaplar (kilometre, boyalı parça…)
 */
export function estimateRetention(
  category: AssetCategory,
  condition: AssetCondition,
  years: number,
  attributes: Record<string, string> = {},
): DepreciationResult {
  const curve = depreciationCurve(category);
  const safeYears = Math.max(0, years);

  const curveRetention =
    curve.decay === 0
      ? curve.atZero
      : curve.floor + (curve.atZero - curve.floor) * Math.exp(-curve.decay * safeYears);

  const conditionMultiplier = CONDITION_MULTIPLIER[condition] ?? 1;

  const attributeAdjustments =
    category === 'vehicle'
      ? vehicleAdjustments(attributes, safeYears)
      : category === 'electronics'
        ? electronicsAdjustments(attributes)
        : [];

  const attributeProduct = attributeAdjustments.reduce((acc, a) => acc * a.multiplier, 1);

  /**
   * Üst sınır 1: tahmin, alış fiyatının reel olarak üstüne çıkamaz.
   * "Sıfır + hiç kullanılmamış" bile olsa reel kâr iddia etmiyoruz —
   * o iddia için kullanıcının kendi fiyatı gerekir.
   */
  const retention = clamp(curveRetention * conditionMultiplier * attributeProduct, 0.02, 1);

  const factors: string[] = [];
  /**
   * Eskime cümlesini EĞRİNİN ŞEKLİ belirler, kategori adı değil.
   *
   * Eğri düzse (decay 0 ya da atZero = floor) geçen yılın değere hiçbir
   * etkisi yoktur; o hâlde yılı anmak yanlış bilgi verir. İki örnek:
   *   - Altın/gümüş/döviz/kripto: düz ve oran 1 → söylenecek bir şey yok.
   *     Eskiden "3 yıl 5 ay eskimiş → reel olarak %100 kalmış" deniyordu,
   *     yani kullanıcıya altının eskidiği ima ediliyordu.
   *   - Koleksiyon: düz ama oran 0,95 → bu kesinti yaşlanmadan değil,
   *     baştan kabul ettiğimiz paydan geliyor. Yılı anarak söylemek
   *     "3 yılda %5 kaybetti" izlenimi veriyordu; hâlbuki 10 yıl da geçse
   *     aynı oran çıkıyor.
   */
  const curveIsFlat = curve.decay === 0 || curve.atZero === curve.floor;
  if (curveIsFlat) {
    if (curveRetention < 1) {
      factors.push(
        `Yıllar geçmekle eskimiyor; reel olarak ${formatRetention(curveRetention)} kabul ediyoruz`,
      );
    }
  } else if (safeYears >= 0.1) {
    /**
     * Ek kullanmıyoruz: yüzdeye gelen ek sayının OKUNUŞUNA göre değişiyor
     * (%15'i ama %47'si, %50'si ama %100'ü). Cümleyi eksiz kurmak,
     * sayıdan ek üretmeye çalışmaktan hem doğru hem basit.
     */
    factors.push(
      `${formatYears(safeYears)} eskimiş → reel olarak ${formatRetention(curveRetention)} kalmış`,
    );
  }
  if (conditionMultiplier !== 1) {
    factors.push(`${conditionLabel(condition)} (${formatMultiplier(conditionMultiplier)})`);
  }
  for (const adjustment of attributeAdjustments) factors.push(adjustment.explanation);

  return {
    retention,
    curveRetention,
    conditionMultiplier,
    attributeAdjustments,
    years: safeYears,
    usesEstimate: curve.usesEstimate,
    factors,
  };
}

/**
 * Çarpanı kullanıcı diline çevirir. Hedef kitle teknik değil: "×0,82" yerine
 * "%18 düşüş" demek lazım. Ayrıca ondalık ayracı virgül olmalı.
 */
export function formatMultiplier(multiplier: number): string {
  const percent = Math.round(Math.abs(1 - multiplier) * 100);
  if (percent === 0) return 'değişiklik yok';
  return multiplier < 1 ? `%${percent} düşüş` : `%${percent} artı`;
}

/** Kalan oranı yüzde olarak yazar: 0,153 → "%15". */
export function formatRetention(retention: number): string {
  return `%${Math.round(retention * 100)}`;
}

export function formatYears(years: number): string {
  if (years < 1) {
    const months = Math.max(1, Math.round(years * 12));
    return `${months} ay`;
  }
  const whole = Math.floor(years);
  const months = Math.round((years - whole) * 12);
  if (months === 0 || whole >= 5) return `${Math.round(years)} yıl`;
  return `${whole} yıl ${months} ay`;
}

function toNumber(raw: string | undefined): number | null {
  if (raw == null || raw === '') return null;
  const value = Number(String(raw).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export { CONDITION_MULTIPLIER as CONDITION_MULTIPLIERS, CURVES as DEPRECIATION_CURVES };
