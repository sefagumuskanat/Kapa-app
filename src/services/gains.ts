import { AcquisitionLot, Asset, GainSummary, LotGain } from '@/types';

/**
 * Alım alım kâr/zarar.
 *
 * Soru şu: "Geçen ay da altın aldım, bugün de. Hangisi ne kazandırdı,
 * altından toplamda ne kazandım?" Cevabı üç katta veriyoruz — alım, varlık,
 * kategori — ve üçü de aynı satırlardan toplanıyor. Böylece ekrandaki alım
 * satırlarını toplayan kişi kategori rakamını, kategorileri toplayan da
 * kasanın toplamını bulur; arada açıklanamayan bir fark kalmaz.
 *
 * İki şeyi asla yapmıyoruz:
 *  - Maliyeti bilinmeyen alıma "0 ₺ ödemişsin" demek (hepsi kâr görünürdü).
 *  - Değeri hesaplanamayan varlığa "hepsi zarar" demek.
 * İkisinde de `gain` null'dır ve toplamlara girmez.
 */

export interface LotGainOptions {
  /**
   * Bu değer alış fiyatıyla kıyaslanabilir mi? Değer hesaplanamadıysa ya da
   * doğrudan alış fiyatının kendisiyse kıyasın anlamı yok.
   */
  comparable: boolean;
  /**
   * Alımların bugünkü değeri ayrı ayrı biliniyorsa (tahmin motoru her alımı
   * kendi tarihinden hesaplıyor) buraya verilir. Verilmezse değer alımlara
   * miktarlarıyla orantılı bölüştürülür — gram altında, dolarda, kriptoda
   * doğrusu da budur: bugünkü birim fiyat hepsi için aynı.
   */
  lotValues?: Record<string, number>;
}

export function computeLotGains(
  asset: Pick<Asset, 'lots'>,
  normalValue: number,
  options: LotGainOptions,
): LotGain[] {
  const lots = asset.lots;
  if (lots.length === 0) return [];

  /**
   * Payda varlığın miktarı değil, alımların toplamıdır. Eski kayıtlarda alım
   * miktarı sabit 1 yazılmıştı (20 gram altının tek alımı "1" görünüyordu);
   * varlık miktarına bölseydik o alıma değerin yirmide biri düşerdi.
   */
  const totalQuantity = lots.reduce((sum, lot) => sum + positive(lot.quantity), 0);

  return lots.map((lot) => {
    const share =
      totalQuantity > 0 ? positive(lot.quantity) / totalQuantity : 1 / lots.length;
    const currentValue = options.lotValues
      ? (options.lotValues[lot.id] ?? 0)
      : normalValue * share;
    const cost = lotCost(lot);
    /**
     * Tahminde maliyeti bilinmeyen alımın değeri de bilinmez (tahmin alış
     * fiyatından üretiliyor); onu 0 ₺ değer diye kıyaslamak yanlış olur.
     */
    const gain = options.comparable && cost != null ? currentValue - cost : null;

    return {
      lotId: lot.id,
      acquiredAt: lot.acquiredAt,
      quantity: lot.quantity,
      cost: cost == null ? null : round(cost),
      currentValue: round(currentValue),
      gain: gain == null ? null : round(gain),
      gainRatio: gain != null && cost != null && cost > 0 ? gain / cost : null,
    };
  });
}

/** Bir alıma ödenen toplam; bilinmiyorsa null. */
export function lotCost(lot: AcquisitionLot): number | null {
  if (lot.unitCost == null || !Number.isFinite(lot.unitCost)) return null;
  return lot.unitCost * positive(lot.quantity);
}

export function summarizeGains(lotGains: LotGain[]): GainSummary {
  let cost = 0;
  let value = 0;
  let known = 0;

  for (const lot of lotGains) {
    if (lot.gain == null || lot.cost == null) continue;
    cost += lot.cost;
    value += lot.currentValue;
    known += 1;
  }

  const gain = known > 0 ? round(value - cost) : null;
  return {
    cost: round(cost),
    value: round(value),
    gain,
    gainRatio: gain != null && cost > 0 ? gain / cost : null,
    lotCount: lotGains.length,
    unknownLotCount: lotGains.length - known,
  };
}

function positive(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
