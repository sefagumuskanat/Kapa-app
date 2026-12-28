import { AssetCategory, MeasurementUnit } from '@/types';

/**
 * Varlık türü tanımı.
 *
 * Uygulamanın "listeden seç" tarafı buradan beslenir. Eski katalog yalnızca
 * kullanıcının daha önce eklediklerine benzer birkaç satır içeriyordu; artık
 * her tür kendi sorularını ve fiyatlama modelini kendi taşıyor.
 */

export type FieldType = 'number' | 'text' | 'select';

export interface FieldOption {
  value: string;
  label: string;
  /** Fiyat modelinde kullanılan sayısal karşılık (ör. ayar milyemi). */
  factor?: number;
}

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: FieldOption[];
  suffix?: string;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  /** Sayısal alanlar için varsayılan. */
  defaultValue?: string;
  /**
   * Sayısal alanda sıfır geçerli bir cevap mı.
   * "Kaç parça boyalı?" için 0 anlamlı; "Kaç tane?" için değil.
   */
  allowZero?: boolean;
}

/**
 * Fiyatlama modeli:
 *  - `metal`     : canlı maden fiyatından hesaplanır (altın, gümüş)
 *  - `manualSale`: kullanıcı tek bir güncel satış değeri girer, 3 senaryo türetilir
 *  - `manual3`   : kullanıcı üç senaryoyu da kendi girer
 */
/**
 * Fiyatlama modu:
 *  - `metal`      : altın/gümüş — saf gram × gram fiyatı
 *  - `quote`      : döviz/kripto — miktar × birim fiyat
 *  - `manualSale` : kullanıcı tek güncel değer girer
 *  - `manual3`    : kullanıcı üç senaryoyu da girer
 * İlk ikisi otomatik güncellenebilir (premium); son ikisi her zaman elle.
 */
export type PricingMode = 'metal' | 'quote' | 'manualSale' | 'manual3';

/**
 * Piyasada herkes için aynı, belli bir fiyatı var mı (altın, gümüş, döviz,
 * kripto)? Böyle kalemde hızlı/normal/tok ayrımı yapılmaz: gram altın acil
 * satılsa da beklense de o günkü fiyattan gider. Fiyatın premium'da otomatik
 * çekilmesi ya da ücretsiz sürümde elle girilmesi bunu değiştirmez.
 */
export function hasMarketPrice(type: { pricing: PricingMode } | null | undefined): boolean {
  return type != null && (type.pricing === 'metal' || type.pricing === 'quote');
}

/** Döviz/kripto fiyat referansı. */
export interface QuotePricing {
  kind: 'fx' | 'crypto';
  /** USD, EUR, BTC, ETH… */
  symbol: string;
}

export type MetalKind = 'gold' | 'silver';

export interface MetalPricing {
  metal: MetalKind;
  /**
   * Saf maden ağırlığı nasıl bulunur:
   *  - `byGram`  : kullanıcının girdiği gram × ayar milyemi
   *  - `fixed`   : sabit ağırlıklı sikke (çeyrek, tam vb.)
   */
  weightMode: 'byGram' | 'fixed';
  /** `fixed` için gram cinsinden saf maden ağırlığı. */
  fixedPureGram?: number;
  /**
   * Piyasa çarpanı. Sikkelerde darphane primi (>1), işçilikli üründe
   * satarken işçiliğin tamamı geri alınamadığı için geri dönüş oranı (<1).
   */
  marketFactor: number;
  /** Hangi alan ayar/milyem taşıyor (byGram için). */
  purityField?: string;
  /** Hangi alan gram taşıyor (byGram için). */
  gramField?: string;
  /** Seçilen opsiyonun `factor` değeriyle çarpılacak alanlar (ör. eski/yeni tarih). */
  multiplierFields?: string[];
  /**
   * Fiyat beslemesindeki gerçek ürün adı (ör. 'Çeyrek', 'Ziynet Lira').
   * Varsa gram hesabı yerine DOĞRUDAN piyasa fiyatı kullanılır — sikkede
   * gram üzerinden hesap yapmak hatalı sonuç veriyordu.
   *
   * `tarih` alanı eski/yeni ayrımı taşıyorsa besleme "(Yeni)"/"(Eski)"
   * ekiyle sorgulanır.
   */
  feedKey?: string;
  /** feedKey eski/yeni tarih ayrımı yapıyor mu. */
  feedKeyHasMintDate?: boolean;
}

export interface AssetTypeDef {
  id: string;
  label: string;
  category: AssetCategory;
  emoji: string;
  /** Arama için ek anahtar kelimeler. */
  keywords: string[];
  unit: MeasurementUnit;
  pricing: PricingMode;
  metal?: MetalPricing;
  quote?: QuotePricing;
  /** Türe özel sorular. */
  fields: FieldDef[];
  /** Listede kısa açıklama. */
  hint?: string;
}

/** Ayar → milyem (saflık) karşılıkları. Kapalıçarşı'da kullanılan standart. */
export const KARAT_OPTIONS: FieldOption[] = [
  { value: '24', label: '24 ayar (has)', factor: 0.995 },
  { value: '22', label: '22 ayar', factor: 0.916 },
  { value: '18', label: '18 ayar', factor: 0.75 },
  { value: '14', label: '14 ayar', factor: 0.585 },
  { value: '8', label: '8 ayar', factor: 0.333 },
];

export const SILVER_PURITY_OPTIONS: FieldOption[] = [
  { value: '999', label: '999 (saf)', factor: 0.999 },
  { value: '925', label: '925 (sterling)', factor: 0.925 },
  { value: '900', label: '900', factor: 0.9 },
];

/**
 * Eski tarihli sikke yeni tarihliden biraz UCUZDUR (Kapalıçarşı'da ölçülen
 * fark: çeyrek yeni 9.475 ₺, eski 9.354 ₺ → %1,3). Burada eskiden 1,02
 * yazıyordu; yani bağlantı yokken eski tarihli sikke yenisinden %2 pahalı
 * gösteriliyordu — canlı fiyatın tam tersi yönde. Bu çarpan yalnızca canlı
 * sikke fiyatı okunamayıp gram hesabına düşüldüğünde kullanılır.
 */
export const MINT_DATE_OPTIONS: FieldOption[] = [
  { value: 'yeni', label: 'Yeni tarih', factor: 1 },
  { value: 'eski', label: 'Eski tarih', factor: 0.987 },
];

export const CONDITION_FIELD: FieldDef = {
  key: 'durum',
  label: 'Durumu',
  type: 'select',
  required: true,
  options: [
    { value: 'new', label: 'Sıfır' },
    { value: 'likeNew', label: 'Sıfır ayarında' },
    { value: 'good', label: 'İyi durumda' },
    { value: 'fair', label: 'İdare eder' },
    { value: 'poor', label: 'Epey yıpranmış' },
  ],
};
