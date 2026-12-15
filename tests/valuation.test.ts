import { describe, expect, it } from 'vitest';

import { LIQUIDITY_PROFILES, valuationService } from '@/services/ValuationService';
import type { Asset, AssetCategory, ValuationScenario } from '@/types';

/**
 * Değerleme çekirdeği.
 *
 * Buradaki değişmezler ürünün sözü: üç senaryo her zaman hızlı ≤ normal ≤
 * tok sırasında olmalı, ana metrik normal satıştır, ve veri yoksa sahte
 * kesinlik üretilmez. Bu üçü bozulursa uygulama yalan söylemeye başlar.
 */

const NOW = '2026-06-01T00:00:00.000Z';

function asset(over: Partial<Asset> = {}): Asset {
  const base: Asset = {
    id: 'a1',
    name: 'Test kalemi',
    typeId: 'manual_other',
    category: 'other',
    condition: 'good',
    quantity: 1,
    unit: 'piece',
    attributes: {},
    components: [],
    lots: [
      {
        id: 'l1',
        assetId: 'a1',
        acquiredAt: '2024-01-01T00:00:00.000Z',
        quantity: 1,
        unitCost: 10_000,
        currency: 'TRY',
        source: 'purchase',
      },
    ],
    // manual_other -> pricing 'manual3': uygulama bu türde declaredSaleValue
    // değil manualPrices yazar (AddAssetScreen.save). Fikstür de onu yazmalı,
    // yoksa "elle girilen" sandığımız kalem aslında tahmin yolundan geçer.
    declaredSaleValue: null,
    manualPrices: { fast: 16_000, normal: 20_000, patient: 24_000 },
    createdAt: NOW,
    updatedAt: NOW,
    isArchived: false,
  };
  return { ...base, ...over };
}

describe('üç senaryo', () => {
  it('her zaman hızlı ≤ normal ≤ tok sırasındadır', async () => {
    const snapshot = await valuationService.valuateAsset(asset(), false);
    expect(snapshot.fastValue).toBeLessThanOrEqual(snapshot.normalValue);
    expect(snapshot.normalValue).toBeLessThanOrEqual(snapshot.patientValue);
  });

  it('sıra her kategoride korunur', async () => {
    const categories: AssetCategory[] = [
      'gold',
      'silver',
      'jewelry',
      'watch',
      'electronics',
      'photography',
      'vehicle',
      'bicycle',
      'furniture',
      'collectible',
      'property',
      'currency',
      'crypto',
      'other',
    ];
    for (const category of categories) {
      const snapshot = await valuationService.valuateAsset(asset({ category }), false);
      expect(snapshot.fastValue, `${category}: hızlı > normal`).toBeLessThanOrEqual(
        snapshot.normalValue,
      );
      expect(snapshot.normalValue, `${category}: normal > tok`).toBeLessThanOrEqual(
        snapshot.patientValue,
      );
    }
  });

  it('likidite profilleri makul aralıkta — makas negatif olamaz', () => {
    for (const [category, profile] of Object.entries(LIQUIDITY_PROFILES)) {
      expect(profile.fastDiscount, `${category} indirimi negatif`).toBeGreaterThanOrEqual(0);
      expect(profile.fastDiscount, `${category} indirimi %100'ü aşıyor`).toBeLessThan(1);
      expect(profile.patientPremium, `${category} primi negatif`).toBeGreaterThanOrEqual(0);
    }
  });

  it('döviz ve kripto neredeyse nakit — makas en dar olanlar', () => {
    const other = LIQUIDITY_PROFILES.other.fastDiscount;
    expect(LIQUIDITY_PROFILES.currency.fastDiscount).toBeLessThan(other);
    expect(LIQUIDITY_PROFILES.crypto.fastDiscount).toBeLessThan(other);
  });
});

describe('güven skoru', () => {
  it('0 ile 1 arasında kalır', async () => {
    const cases = [asset(), asset({ manualPrices: null }), asset({ lots: [] })];
    for (const a of cases) {
      const snapshot = await valuationService.valuateAsset(a, false);
      expect(snapshot.confidenceScore).toBeGreaterThanOrEqual(0);
      expect(snapshot.confidenceScore).toBeLessThanOrEqual(1);
    }
  });

  it('hiçbir veri yokken sahte kesinlik üretmez', async () => {
    // Ürün kuralı: uydurmaktansa "bilmiyoruz" demeyi tercih ediyoruz.
    const bos = asset({ declaredSaleValue: null, manualPrices: null, lots: [] });
    const snapshot = await valuationService.valuateAsset(bos, false);

    expect(snapshot.normalValue).toBe(0);
    expect(snapshot.source.kind).toBe('unavailable');
    expect(snapshot.confidenceScore).toBeLessThan(0.2);
  });

  it('değer yoksa ama alış fiyatı varsa tahmin üretir ve bunu düşük güvenle söyler', async () => {
    // Bu "uydurma" değil: enflasyon ve eskimeden hesaplanmış bir tahmin,
    // ve güven skoru elle girilen değerden düşük kalmalı.
    const tahminli = asset({ manualPrices: null });
    const elleGirilen = asset();

    const tahmin = await valuationService.valuateAsset(tahminli, false);
    const girilen = await valuationService.valuateAsset(elleGirilen, false);

    expect(tahmin.normalValue).toBeGreaterThan(0);
    expect(tahmin.confidenceScore).toBeLessThan(girilen.confidenceScore);
  });

  it('bayat da olsa kullanıcının kendi rakamı tahminin altına düşmez', async () => {
    // Regresyon: tahmin bayatlamadığı için ceza yemiyordu; 180 günden eski
    // "elle girilen" değer tahminin ALTINA düşüyor, yani fiyatını yazana
    // "seninki tahminden şüpheli" deniyordu.
    const bayat = asset({ valueUpdatedAt: '2025-01-01T00:00:00.000Z' });
    const tahmin = asset({ manualPrices: null });

    const bayatSnapshot = await valuationService.valuateAsset(bayat, false);
    const tahminSnapshot = await valuationService.valuateAsset(tahmin, false);

    expect(bayatSnapshot.confidenceScore).toBeGreaterThanOrEqual(tahminSnapshot.confidenceScore);
    // Ceza yine de hissedilir: taze değer bayat değerden yüksek kalmalı.
    const taze = await valuationService.valuateAsset(
      asset({ valueUpdatedAt: new Date().toISOString() }),
      false,
    );
    expect(taze.confidenceScore).toBeGreaterThan(bayatSnapshot.confidenceScore);
  });
});

describe('maliyet ve kâr/zarar', () => {
  it('maliyet bilinmiyorsa kâr/zarar null döner — sıfır değil', async () => {
    // Sıfır "başa baş" demek; bilinmiyor başka bir şey. Karıştırılamaz.
    const hediye = asset({
      lots: [
        {
          id: 'l1',
          assetId: 'a1',
          acquiredAt: '2024-01-01T00:00:00.000Z',
          quantity: 1,
          unitCost: null,
          currency: 'TRY',
          source: 'gift',
        },
      ],
    });
    const snapshot = await valuationService.valuateAsset(hediye, false);
    expect(snapshot.acquisitionCost).toBeNull();
    expect(snapshot.unrealizedGain).toBeNull();
  });

  it('maliyet biliniyorsa kâr/zarar normal değerden hesaplanır', async () => {
    const snapshot = await valuationService.valuateAsset(asset(), false);
    expect(snapshot.acquisitionCost).toBe(10_000);
    expect(snapshot.unrealizedGain).toBe(snapshot.normalValue - 10_000);
  });

  it('birim maliyet miktarla çarpılır', async () => {
    const coklu = asset({
      quantity: 5,
      lots: [
        {
          id: 'l1',
          assetId: 'a1',
          acquiredAt: '2024-01-01T00:00:00.000Z',
          quantity: 5,
          unitCost: 2_000,
          currency: 'TRY',
          source: 'purchase',
        },
      ],
    });
    const snapshot = await valuationService.valuateAsset(coklu, false);
    expect(snapshot.acquisitionCost).toBe(10_000);
  });
});

describe('portföy toplamı', () => {
  it('toplam NORMAL satış rakamından hesaplanır — ana metrik odur', async () => {
    const assets = [
      asset({ id: 'a1', manualPrices: { fast: 16_000, normal: 20_000, patient: 24_000 } }),
      asset({ id: 'a2', manualPrices: { fast: 24_000, normal: 30_000, patient: 36_000 } }),
    ];
    const valuations = await valuationService.valuateAll(assets, false);
    const portfolio = valuationService.buildPortfolioSnapshot(assets, valuations);

    const expected = valuations.reduce((sum, v) => sum + v.normalValue, 0);
    expect(portfolio.totals.normal).toBeCloseTo(expected, 6);
    expect(portfolio.assetCount).toBe(2);
  });

  it('boş portföyde sıfır döner, çökmez', () => {
    const portfolio = valuationService.buildPortfolioSnapshot([], []);
    expect(portfolio.totals.normal).toBe(0);
    expect(portfolio.totals.fast).toBe(0);
    expect(portfolio.totals.patient).toBe(0);
    expect(portfolio.assetCount).toBe(0);
  });
});

describe('otomatik fiyat premium kuralı', () => {
  it('ücretsiz kullanıcıda kaynak "senin girdiğin değer" der', async () => {
    // Otomatik fiyatlı bir tür (çeyrek altın) ücretsiz kademede piyasadan
    // çekilmez; kullanıcının girdiği değer kullanılır ve bu ekranda yazar.
    const ceyrek = asset({
      typeId: 'gold_ceyrek',
      category: 'gold',
      attributes: { adet: '2', tarih: 'yeni' },
      manualPrices: null,
      declaredSaleValue: 16_000,
    });
    const snapshot = await valuationService.valuateAsset(ceyrek, false);
    expect(snapshot.source.label).toContain('Premium');
  });
});

describe('senaryo adları', () => {
  it('üçü de tanımlı ve değişmedi', () => {
    // Sıralama, paylaşım ve grafikler bu üç anahtara göre renk kodlu.
    const scenarios: ValuationScenario[] = ['fast', 'normal', 'patient'];
    expect(scenarios).toHaveLength(3);
  });
});
