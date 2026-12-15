import { AcquisitionLot, Asset } from '@/types';
import { nowIso } from '@/utils/id';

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
export function quantityKey(attributes: Record<string, string>): string | null {
  for (const key of QUANTITY_KEYS) {
    if (attributes[key] != null && attributes[key] !== '') return key;
  }
  return null;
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

  const key = quantityKey(asset.attributes);
  // Miktarı olmayan türde (ev, araba) alım sayısı miktarı değiştirmez.
  const quantity = key ? sumLotQuantity(lots) : asset.quantity;
  if (!(quantity > 0)) return asset;

  const ratio = asset.quantity > 0 ? quantity / asset.quantity : 1;
  const scale = (value: number) => Math.round(value * ratio * 100) / 100;
  const changed = Math.abs(ratio - 1) > 1e-9;

  return {
    ...asset,
    quantity,
    attributes: key ? { ...asset.attributes, [key]: quantityToInput(quantity) } : asset.attributes,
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
