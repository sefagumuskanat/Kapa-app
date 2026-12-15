import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  effectiveQuantity,
  quantityKey,
  repairLegacyLots,
  withLots,
} from '@/services/lots';
import { valuationService } from '@/services/ValuationService';
import type { AcquisitionLot, Asset } from '@/types';

/**
 * Alım ekleme ve miktar.
 *
 * Buradaki her test denetimde yakalanan gerçek bir hatadan: bileziğe alım
 * ekleyince değerin on altı katına çıkması, eski kayda alım ekleyince
 * miktarın küçülmesi, "1.500" doların 1,5 dolar diye değerlenmesi.
 */

const NOW = '2026-06-01T00:00:00.000Z';

function lot(id: string, quantity: number, unitCost: number | null): AcquisitionLot {
  return { id, assetId: 'a1', acquiredAt: NOW, quantity, unitCost, currency: 'TRY', source: 'purchase' };
}

function bilezik(over: Partial<Asset> = {}): Asset {
  return {
    id: 'a1',
    name: 'Bilezik',
    typeId: 'gold_bilezik',
    category: 'gold',
    condition: 'good',
    quantity: 20,
    unit: 'gram',
    attributes: { gram: '20', ayar: '22', adet: '1' },
    components: [],
    lots: [lot('l1', 20, 5000)],
    declaredSaleValue: 100_000,
    manualPrices: null,
    createdAt: NOW,
    updatedAt: NOW,
    isArchived: false,
    ...over,
  };
}

describe('gramla ölçülen türde miktar gramdır', () => {
  it('miktar alanı "kaç tane" değil gram', () => {
    expect(quantityKey({ gram: '20', adet: '1' }, 'gram')).toBe('gram');
    expect(quantityKey({ adet: '3' }, 'piece')).toBe('adet');
    expect(quantityKey({ miktar: '0,5' }, 'piece')).toBe('miktar');
    expect(quantityKey({}, 'piece')).toBeNull();
  });

  it('tanesi 20 gram olan 2 bilezik 40 gramdır', () => {
    expect(effectiveQuantity({ gram: '20', adet: '2' }, 'gram')).toBe(40);
    expect(effectiveQuantity({ gram: '20' }, 'gram')).toBe(20);
  });

  it('20 gramlık bileziğe 15 gram alım eklenince 35 gram olur, 320 gram değil', () => {
    const asset = bilezik();
    const next = withLots(asset, [...asset.lots, lot('l2', 15, 5200)]);

    expect(next.quantity).toBe(35);
    expect(next.attributes.gram).toBe('35');
    expect(next.attributes.adet).toBe('1');
    // Elle girilen değer gram oranında büyür: 100.000 × 35/20
    expect(next.declaredSaleValue).toBe(175_000);
  });

  it('2 tane 20 gramlığa alım eklenince toplam grama çevrilir, iki kez çarpılmaz', () => {
    const asset = bilezik({
      quantity: 40,
      attributes: { gram: '20', ayar: '22', adet: '2' },
      lots: [lot('l1', 40, 5000)],
    });
    const next = withLots(asset, [...asset.lots, lot('l2', 10, 5200)]);

    expect(next.quantity).toBe(50);
    expect(effectiveQuantity(next.attributes, next.unit)).toBe(50);
  });
});

describe('eski kayıtların tek alımı onarılır', () => {
  it('2000 dolarlık kaydın "1 adet" alımı 2000 olur, toplam maliyet korunur', () => {
    const legacy: Asset = {
      ...bilezik(),
      typeId: 'fx_usd',
      category: 'fx' as Asset['category'],
      unit: 'piece',
      quantity: 2000,
      attributes: { miktar: '2000' },
      lots: [lot('l1', 1, 66_000)],
      declaredSaleValue: 94_000,
    };
    const fixed = repairLegacyLots(legacy);

    expect(fixed.lots[0].quantity).toBe(2000);
    expect(fixed.lots[0].unitCost! * fixed.lots[0].quantity).toBeCloseTo(66_000, 6);

    // Asıl hata buydu: 500 dolar eklenince 501 dolar oluyordu.
    const next = withLots(fixed, [...fixed.lots, lot('l2', 500, 40)]);
    expect(next.quantity).toBe(2500);
    expect(next.declaredSaleValue).toBe(117_500);
  });

  it('eski bilezik kaydı (miktar 1, alım 1) grama çevrilir', () => {
    const legacy = bilezik({ quantity: 1, lots: [lot('l1', 1, 100_000)] });
    const fixed = repairLegacyLots(legacy);

    expect(fixed.quantity).toBe(20);
    expect(fixed.lots[0].quantity).toBe(20);
    expect(fixed.lots[0].unitCost).toBe(5000);
  });

  it('düzgün kayda, çok alımlı kayda ve miktarsız türe dokunmaz', () => {
    const fine = bilezik();
    expect(repairLegacyLots(fine)).toBe(fine);

    const multi = bilezik({ quantity: 35, attributes: { gram: '35', ayar: '22', adet: '1' }, lots: [lot('l1', 20, 5000), lot('l2', 15, 5200)] });
    expect(repairLegacyLots(multi)).toBe(multi);

    const house = bilezik({ unit: 'piece', attributes: {}, quantity: 1, lots: [lot('l1', 1, 3_000_000)] });
    expect(repairLegacyLots(house)).toBe(house);
  });
});

describe('miktar her yerde aynı okunur', () => {
  // Değerleme canlı fiyat ister; test ağa çıkmasın, hemen yedek fiyata düşsün.
  // (Ağ yavaşken gerçek istek zaman aşımına kadar bekleyip testi düşürüyordu.)
  beforeAll(() => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('çevrimdışı')));
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('"1.500" dolar 1500 dolar diye değerlenir, 1,5 dolar diye değil', async () => {
    const usd = (miktar: string): Asset => ({
      ...bilezik(),
      typeId: 'fx_usd',
      category: 'fx' as Asset['category'],
      unit: 'piece',
      quantity: 1500,
      attributes: { miktar },
      lots: [lot('l1', 1500, 40)],
      declaredSaleValue: null,
    });
    const dotted = await valuationService.valuateAsset(usd('1.500'), true);
    const plain = await valuationService.valuateAsset(usd('1500'), true);

    expect(plain.normalValue).toBeGreaterThan(10_000);
    expect(dotted.normalValue).toBeCloseTo(plain.normalValue, 2);
  });

  it('"1.250" gram gümüş 1250 gram diye değerlenir', async () => {
    const silver = (gram: string): Asset => ({
      ...bilezik(),
      typeId: 'silver_gram',
      category: 'silver' as Asset['category'],
      quantity: 1250,
      attributes: { gram },
      lots: [lot('l1', 1250, 40)],
      declaredSaleValue: null,
    });
    const dotted = await valuationService.valuateAsset(silver('1.250'), true);
    const plain = await valuationService.valuateAsset(silver('1250'), true);

    expect(plain.normalValue).toBeGreaterThan(0);
    expect(dotted.normalValue).toBeCloseTo(plain.normalValue, 2);
  });
});
