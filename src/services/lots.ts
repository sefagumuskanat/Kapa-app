import { AcquisitionLot, Asset } from '@/types';
import { nowIso } from '@/utils/id';
import { parseNumber } from '@/utils/number';

/**
 * Bir varlığın alımlarını (lot) ekler, değiştirir, siler.
 *
 * Kural tek: varlığın miktarı alımlarının toplamıdır. 10 gram altının üstüne
 * 5 gram daha alındıysa varlık 15 gramdır; ikisi ayrı ayrı tutulmaz, ayrı
 * ayrı da kaybolmaz.
 */

const QUANTITY_KEYS = ['adet', 'gram', 'miktar'] as const;

/**
 * Formdaki miktar alanının adı türe göre değişiyor. `parseQuantity` ile aynı
 * sırayı izler; miktarı olmayan türde (ev, araba) null döner.
 */
export function quantityKey(
  attributes: Record<string, string>,
  unit?: string | null,
): string | null {
  /**
   * Gramla ölçülen şeyde (bilezik, külçe, takı) miktar GRAMDIR. Bu türlerin
   * formunda "kaç tane?" de var ve eskiden o öne geçiyordu: 20 gramlık
   * bileziğe 15 gram alım ekleyince "adet" 16 oluyor, bilezik 20 g × 16 = 320
   * gram diye değerleniyordu (105 bin ₺'lik bilezik 1,7 milyon ₺ görünüyordu).
   */
  if (unit === 'gram' && filled(attributes.gram)) return 'gram';
  for (const key of QUANTITY_KEYS) {
    if (filled(attributes[key])) return key;
  }
  return null;
}

function filled(value: string | undefined): boolean {
  return value != null && value !== '';
}

/**
 * Varlığın gerçek miktarı. Gramla ölçülen türde toplam gram: tanesi 20 gram
 * olan 2 bilezik 40 gramdır. Miktarı olmayan türde (ev, araba) null.
 */
export function effectiveQuantity(
  attributes: Record<string, string>,
  unit?: string | null,
): number | null {
  const key = quantityKey(attributes, unit);
  if (!key) return null;
  const base = parseNumber(attributes[key]);
  if (base == null || !(base > 0)) return null;
  if (key !== 'gram') return base;
  const count = parseNumber(attributes.adet);
  return Number((base * (count != null && count > 0 ? count : 1)).toFixed(8));
}

/** Miktar alanını (ve gramla ölçülende "kaç tane"yi) yeni toplamla yazar. */
export function withQuantity(
  attributes: Record<string, string>,
  unit: string | null | undefined,
  quantity: number,
): Record<string, string> {
  const key = quantityKey(attributes, unit);
  if (!key) return attributes;
  const next = { ...attributes, [key]: quantityToInput(quantity) };
  // Toplam gram yazıldı; "kaç tane" 1'e iner ki değerleme gram × adet'i iki kez çarpmasın.
  if (key === 'gram' && filled(attributes.adet)) next.adet = '1';
  return next;
}

/**
 * Eski kayıtların tek alımını onarır.
 *
 * Eskiden alımın miktarı varlığın miktarından bağımsız yazılıyordu: 2000
 * dolarlık kaydın alımı "1 adet", maliyeti de toplam bedeldi. O hâliyle yeni
 * alım eklenince varlık 2000 + 500 değil 1 + 500 = 501 dolar oluyordu. Tek
 * alımlı kayıtta doğrusu belli: alım varlığın tamamıdır. Toplam maliyet
 * korunur, birim maliyet ona göre yeniden bölünür.
 */
export function repairLegacyLots(asset: Asset): Asset {
  const quantity = effectiveQuantity(asset.attributes, asset.unit);
  if (quantity == null) return asset;

  const lot = asset.lots.length === 1 ? asset.lots[0] : null;
  const lotOff = lot != null && Math.abs(lot.quantity - quantity) > 1e-9;
  const assetOff = asset.lots.length <= 1 && Math.abs(asset.quantity - quantity) > 1e-9;
  if (!lotOff && !assetOff) return asset;

  return {
    ...asset,
    quantity: assetOff ? quantity : asset.quantity,
    lots:
      lot && lotOff
        ? [
            {
              ...lot,
              quantity,
              unitCost:
                lot.unitCost == null
                  ? null
                  : (lot.unitCost * (lot.quantity > 0 ? lot.quantity : 1)) / quantity,
            },
          ]
        : asset.lots,
  };
}

/** Sayıyı `parseNumber`'ın geri okuyabileceği biçimde yazar (ondalık virgül). */
export function quantityToInput(value: number): string {
  return String(Number(value.toFixed(8))).replace('.', ',');
}

/**
 * Parayı form alanına yazar: kuruşa yuvarlar, binlikleri noktayla ayırır,
 * kuruşu virgülle. "127999" kutuda okunmuyor — 127 bin mi, 12 bin mi belli
 * değil; "127.999" belli. `parseNumber` bu yazımı aynen geri okur.
 */
export function moneyToInput(value: number): string {
  const [whole, fraction] = String(Math.round(value * 100) / 100).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fraction ? `${grouped},${fraction}` : grouped;
}

export function sumLotQuantity(lots: AcquisitionLot[]): number {
  const total = lots.reduce(
    (sum, lot) => sum + (Number.isFinite(lot.quantity) && lot.quantity > 0 ? lot.quantity : 0),
    0,
  );
  return Number(total.toFixed(8));
}

/**
 * Varlığı yeni alım listesiyle yeniden kurar.
 *
 * Miktar değiştiyse kullanıcının elle girdiği güncel değer de aynı oranda
 * ölçeklenir: 10 gram için "60.000 ₺ eder" demiş birinin 15 gramı 90.000 ₺
 * eder. Ölçeklemeseydik yeni alınan 5 gram bedavaya gelmiş, eskisi de değer
 * kaybetmiş gibi görünürdü. Rakam yine kullanıcının kendi birim fiyatıdır;
 * ekranda "güncellemek istersen" diye ayrıca söyleniyor.
 */
export function withLots(asset: Asset, lots: AcquisitionLot[]): Asset {
  if (lots.length === 0) return asset;

  const key = quantityKey(asset.attributes, asset.unit);
  // Miktarı olmayan türde (ev, araba) alım sayısı miktarı değiştirmez.
  const quantity = key ? sumLotQuantity(lots) : asset.quantity;
  if (!(quantity > 0)) return asset;

  const ratio = asset.quantity > 0 ? quantity / asset.quantity : 1;
  const scale = (value: number) => Math.round(value * ratio * 100) / 100;
  const changed = Math.abs(ratio - 1) > 1e-9;

  return {
    ...asset,
    quantity,
    attributes: key ? withQuantity(asset.attributes, asset.unit, quantity) : asset.attributes,
    lots: lots.map((lot) => ({ ...lot, assetId: asset.id })),
    declaredSaleValue:
      changed && asset.declaredSaleValue != null
        ? scale(asset.declaredSaleValue)
        : asset.declaredSaleValue,
    manualPrices:
      changed && asset.manualPrices
        ? {
            fast: scale(asset.manualPrices.fast),
            normal: scale(asset.manualPrices.normal),
            patient: scale(asset.manualPrices.patient),
          }
        : asset.manualPrices,
    updatedAt: nowIso(),
  };
}
