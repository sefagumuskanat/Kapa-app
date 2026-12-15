import { describe, expect, it } from 'vitest';

import { computeLotGains, summarizeGains } from '@/services/gains';
import { quantityKey, quantityToInput, withLots } from '@/services/lots';
import { valuationService } from '@/services/ValuationService';
import type { AcquisitionLot, Asset } from '@/types';
import { parseNumber } from '@/utils/number';

/**
 * Alım alım kâr/zarar.
 *
 * Kullanıcının sorusu: "Geçen ay da altın aldım, bugün de. Hangi gün aldığım
 * ne kazandırdı, altından toplamda ne kazandım?" Buradaki testler o sorunun
 * cevabının tutarlı kaldığını bekliyor: alımların toplamı varlığı, varlıkların
 * toplamı kategoriyi, kategorilerin toplamı kasayı vermeli — ve bilinmeyen
 * bir maliyet asla sıfır sayılmamalı.
 */

const NOW = '2026-06-01T00:00:00.000Z';

function lot(over: Partial<AcquisitionLot> = {}): AcquisitionLot {
  return {
    id: 'l1',
    assetId: 'a1',
    acquiredAt: '2026-05-01T12:00:00.000Z',
    quantity: 10,
    unitCost: 5_000,
    currency: 'TRY',
    source: 'purchase',
    ...over,
  };
}

/** Değeri kullanıcının girdiği gram altın: 15 gram, bugün 90.000 ₺ (gramı 6.000). */
function gold(over: Partial<Asset> = {}): Asset {
  return {
    id: 'a1',
    name: 'Gram altın',
    typeId: 'gold_gram',
    category: 'gold',
    condition: 'good',
    quantity: 15,
    unit: 'gram',
    attributes: { gram: '15' },
    components: [],
    lots: [
      lot({ id: 'eski', acquiredAt: '2026-05-01T12:00:00.000Z', quantity: 10, unitCost: 5_000 }),
      lot({ id: 'yeni', acquiredAt: '2026-06-01T12:00:00.000Z', quantity: 5, unitCost: 6_200 }),
    ],
    declaredSaleValue: 90_000,
    manualPrices: null,
    createdAt: NOW,
    updatedAt: NOW,
    isArchived: false,
    ...over,
  };
}

describe('alım alım kâr/zarar', () => {
  it('her alım kendi maliyetiyle kıyaslanır', () => {
    const gains = computeLotGains(gold(), 90_000, { comparable: true });

    // Geçen ay: 10 gr × 5.000 = 50.000 verildi, bugün 60.000 → +10.000
    expect(gains[0]).toMatchObject({ lotId: 'eski', cost: 50_000, currentValue: 60_000, gain: 10_000 });
    expect(gains[0].gainRatio).toBeCloseTo(0.2);
    // Bugün: 5 gr × 6.200 = 31.000 verildi, bugün 30.000 → −1.000
    expect(gains[1]).toMatchObject({ lotId: 'yeni', cost: 31_000, currentValue: 30_000, gain: -1_000 });
  });

  it('alımların toplamı varlığın toplamını verir', () => {
    const summary = summarizeGains(computeLotGains(gold(), 90_000, { comparable: true }));
    expect(summary).toMatchObject({ cost: 81_000, value: 90_000, gain: 9_000, lotCount: 2, unknownLotCount: 0 });
    expect(summary.gainRatio).toBeCloseTo(9_000 / 81_000);
  });

  it('maliyeti bilinmeyen alım sıfır sayılmaz, toplamdan düşer', () => {
    const asset = gold({
      lots: [
        lot({ id: 'eski', quantity: 10, unitCost: 5_000 }),
        lot({ id: 'meçhul', quantity: 5, unitCost: null, source: 'unknown' }),
      ],
    });
    const gains = computeLotGains(asset, 90_000, { comparable: true });
    expect(gains[1].cost).toBeNull();
    expect(gains[1].gain).toBeNull();
    // Değeri yine de biliniyor: 5 gram bugün 30.000 eder.
    expect(gains[1].currentValue).toBe(30_000);

    const summary = summarizeGains(gains);
    // Yalnızca bilinen alım: 60.000 − 50.000. Meçhul alımın 30.000'i kâr diye eklenmez.
    expect(summary.gain).toBe(10_000);
    expect(summary.unknownLotCount).toBe(1);
  });

  it('hiçbir alımın maliyeti bilinmiyorsa kâr rakamı yoktur', () => {
    const asset = gold({ lots: [lot({ unitCost: null })] });
    const summary = summarizeGains(computeLotGains(asset, 90_000, { comparable: true }));
    expect(summary.gain).toBeNull();
    expect(summary.gainRatio).toBeNull();
  });

  it('değer hesaplanamadıysa "hepsi zarar" denmez', () => {
    const gains = computeLotGains(gold(), 0, { comparable: false });
    expect(gains.every((g) => g.gain === null)).toBe(true);
    expect(summarizeGains(gains).gain).toBeNull();
  });

  it('hediye (0 ₺) alımda kâr var ama oran yok', () => {
    const asset = gold({ lots: [lot({ quantity: 15, unitCost: 0, source: 'gift' })] });
    const [gain] = computeLotGains(asset, 90_000, { comparable: true });
    expect(gain.gain).toBe(90_000);
    expect(gain.gainRatio).toBeNull();
  });

  it('eski kayıtta alım miktarı 1 yazılmış olsa da değerin tamamı o alıma düşer', () => {
    // Bir zamanlar lot miktarı sabit 1 yazılıyordu; varlık 20 gram, alım "1".
    const asset = gold({ quantity: 20, lots: [lot({ quantity: 1, unitCost: 80_000 })] });
    const [gain] = computeLotGains(asset, 120_000, { comparable: true });
    expect(gain.currentValue).toBe(120_000);
    expect(gain.gain).toBe(40_000);
  });

  it('tahminde her alım kendi tarihinden hesaplanan değeri alır', () => {
    const gains = computeLotGains(gold(), 999, {
      comparable: true,
      lotValues: { eski: 70_000, yeni: 31_500 },
    });
    expect(gains.map((g) => g.currentValue)).toEqual([70_000, 31_500]);
    expect(gains.map((g) => g.gain)).toEqual([20_000, 500]);
  });
});

describe('değerleme servisi', () => {
  it('varlığın değerlemesinde alım kırılımı gelir ve toplamı tutar', async () => {
    const snapshot = await valuationService.valuateAsset(gold(), false);
    expect(snapshot.normalValue).toBe(90_000);
    expect(snapshot.lotGains).toHaveLength(2);
    const sum = snapshot.lotGains.reduce((total, g) => total + (g.gain ?? 0), 0);
    expect(sum).toBe(snapshot.unrealizedGain);
  });

  it('kategori kâr/zararı o kategorideki bütün alımların toplamıdır', async () => {
    const bilezik = gold({
      id: 'a2',
      name: 'Bilezik',
      quantity: 20,
      attributes: { gram: '20' },
      lots: [lot({ id: 'b1', assetId: 'a2', quantity: 20, unitCost: 4_000 })],
      declaredSaleValue: 100_000,
    });
    const araba = gold({
      id: 'a3',
      name: 'Araba',
      typeId: 'manual_other',
      category: 'vehicle',
      quantity: 1,
      unit: 'piece',
      attributes: {},
      lots: [lot({ id: 'c1', assetId: 'a3', quantity: 1, unitCost: 900_000 })],
      declaredSaleValue: null,
      manualPrices: { fast: 700_000, normal: 800_000, patient: 850_000 },
    });
    const assets = [gold(), bilezik, araba];
    const valuations = await valuationService.valuateAll(assets, false);
    const portfolio = valuationService.buildPortfolioSnapshot(assets, valuations);

    const altin = portfolio.byCategory.find((entry) => entry.category === 'gold');
    const arac = portfolio.byCategory.find((entry) => entry.category === 'vehicle');
    // Altın: (90.000 − 81.000) + (100.000 − 80.000) = +29.000, üç alımdan
    expect(altin?.gain).toMatchObject({ gain: 29_000, cost: 161_000, value: 190_000, lotCount: 3 });
    // Araba: 800.000 − 900.000 = −100.000
    expect(arac?.gain.gain).toBe(-100_000);

    // Kategorilerin toplamı kasanın toplamıdır; arada açıklanamayan fark kalmaz.
    const categorySum = portfolio.byCategory.reduce((total, entry) => total + (entry.gain.gain ?? 0), 0);
    expect(portfolio.unrealizedGain).toBe(categorySum);
    expect(portfolio.unrealizedGain).toBe(-71_000);
    expect(portfolio.knownAcquisitionCost).toBe(1_061_000);
  });

  it('bir alımı meçhul olan varlığın bilinen alımı yine de toplama girer', async () => {
    const asset = gold({
      lots: [
        lot({ id: 'eski', quantity: 10, unitCost: 5_000 }),
        lot({ id: 'meçhul', quantity: 5, unitCost: null, source: 'unknown' }),
      ],
    });
    const valuations = await valuationService.valuateAll([asset], false);
    const portfolio = valuationService.buildPortfolioSnapshot([asset], valuations);
    // Varlığın tam maliyeti bilinmiyor…
    expect(valuations[0].unrealizedGain).toBeNull();
    expect(portfolio.unknownCostAssetCount).toBe(1);
    // …ama bilinen 10 gramın kârı kaybolmuyor.
    expect(portfolio.unrealizedGain).toBe(10_000);
    expect(portfolio.byCategory[0].gain.unknownLotCount).toBe(1);
  });
});

describe('alım ekleme', () => {
  it('yeni alım miktarı büyütür, formdaki miktar alanını da günceller', () => {
    const base = gold({ quantity: 10, attributes: { gram: '10' }, lots: [lot({ id: 'eski' })] });
    const next = withLots(base, [...base.lots, lot({ id: 'yeni', quantity: 5, unitCost: 6_200 })]);
    expect(next.quantity).toBe(15);
    expect(parseNumber(next.attributes.gram)).toBe(15);
    expect(next.lots).toHaveLength(2);
  });

  it('elle girilen güncel değer aynı birim fiyattan ölçeklenir', () => {
    // 10 gram için 60.000 ₺ demişti (gramı 6.000); 5 gram daha → 15 gram = 90.000 ₺
    const base = gold({
      quantity: 10,
      attributes: { gram: '10' },
      lots: [lot({ id: 'eski' })],
      declaredSaleValue: 60_000,
    });
    const next = withLots(base, [...base.lots, lot({ id: 'yeni', quantity: 5 })]);
    expect(next.declaredSaleValue).toBe(90_000);
  });

  it('üç senaryolu fiyat da ölçeklenir', () => {
    const base = gold({
      quantity: 2,
      attributes: { adet: '2' },
      lots: [lot({ id: 'eski', quantity: 2 })],
      declaredSaleValue: null,
      manualPrices: { fast: 800, normal: 1_000, patient: 1_200 },
    });
    const next = withLots(base, [...base.lots, lot({ id: 'yeni', quantity: 2 })]);
    expect(next.manualPrices).toEqual({ fast: 1_600, normal: 2_000, patient: 2_400 });
  });

  it('alım silinince miktar ve değer geri küçülür', () => {
    const base = gold();
    const next = withLots(base, [base.lots[0]]);
    expect(next.quantity).toBe(10);
    expect(next.declaredSaleValue).toBe(60_000);
  });

  it('miktarı olmayan türde (araba) alım tarihi düzeltilince miktar ve değer değişmez', () => {
    const araba = gold({
      quantity: 1,
      attributes: { marka: 'x' },
      lots: [lot({ quantity: 1, unitCost: 900_000 })],
      declaredSaleValue: 800_000,
    });
    const next = withLots(araba, [lot({ quantity: 1, unitCost: 850_000, acquiredAt: '2024-03-15T12:00:00.000Z' })]);
    expect(next.quantity).toBe(1);
    expect(next.declaredSaleValue).toBe(800_000);
    expect(next.lots[0].unitCost).toBe(850_000);
  });

  it('son alım silinemez — varlık alımsız kalmaz', () => {
    const base = gold();
    expect(withLots(base, [])).toBe(base);
  });

  it('küsuratlı miktar bozulmadan geri okunur', () => {
    // Kripto: 0,1 + 0,2 → 0,30000000000000004 olmamalı; 1234,567 binlik sanılmamalı.
    expect(parseNumber(quantityToInput(0.1 + 0.2))).toBe(0.3);
    expect(parseNumber(quantityToInput(1234.567))).toBe(1234.567);
    expect(parseNumber(quantityToInput(0.0015))).toBe(0.0015);
  });

  it('miktar alanını parseQuantity ile aynı sırada bulur', () => {
    expect(quantityKey({ gram: '5', adet: '2' })).toBe('adet');
    expect(quantityKey({ miktar: '0,5' })).toBe('miktar');
    expect(quantityKey({ marka: 'x' })).toBeNull();
  });
});
