import { describe, expect, it } from 'vitest';

import {
  CONDITION_MULTIPLIERS,
  DEPRECIATION_CURVES,
  depreciationCurve,
  estimateRetention,
  formatMultiplier,
  formatRetention,
  formatYears,
} from '@/services/DepreciationModel';
import type { AssetCategory, AssetCondition } from '@/types';

/**
 * Eskime modeli tahminin omurgası. Buradaki kural basit ve bozulmamalı:
 * zaman geçtikçe değer artmaz, kondisyon kötüleştikçe değer artmaz ve
 * hiçbir şey sıfırın altına inmez. Bu üçü bozulursa tahmin saçmalar.
 */

const CATEGORIES: AssetCategory[] = [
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

describe('eğriler', () => {
  it('her kategorinin eğrisi tanımlı ve aralıkları tutarlı', () => {
    for (const category of CATEGORIES) {
      const curve = depreciationCurve(category);
      expect(curve, `${category} eğrisiz`).toBeTruthy();
      expect(curve.floor, `${category} tabanı negatif`).toBeGreaterThanOrEqual(0);
      expect(curve.atZero, `${category} sıfır anı tabanın altında`).toBeGreaterThanOrEqual(
        curve.floor,
      );
      expect(curve.decay, `${category} çürüme negatif`).toBeGreaterThanOrEqual(0);
    }
  });

  it('bilinmeyen kategoride "other" eğrisine düşer, çökmez', () => {
    expect(depreciationCurve('yok-boyle-kategori' as AssetCategory)).toBe(
      DEPRECIATION_CURVES.other,
    );
  });

  it('altın, döviz ve kripto eskimez — zaman geçince oran düşmez', () => {
    // Bunların gerçek piyasa fiyatı var; eskime eğrisi uygulanmaz.
    for (const category of ['gold', 'silver', 'currency', 'crypto'] as AssetCategory[]) {
      const now = estimateRetention(category, 'good', 0);
      const later = estimateRetention(category, 'good', 10);
      expect(later.curveRetention, `${category} eskiyor`).toBeCloseTo(now.curveRetention, 6);
      expect(now.usesEstimate, `${category} eskime tahmini kullanıyor`).toBe(false);
    }
  });
});

describe('zaman', () => {
  it('değer zamanla artmaz ve tabanın altına inmez', () => {
    for (const category of CATEGORIES) {
      const curve = depreciationCurve(category);
      let previous = Number.POSITIVE_INFINITY;
      for (const years of [0, 0.5, 1, 2, 5, 10, 25, 100]) {
        const { curveRetention } = estimateRetention(category, 'good', years);
        expect(curveRetention, `${category} @${years}y oran arttı`).toBeLessThanOrEqual(
          previous + 1e-9,
        );
        expect(curveRetention, `${category} @${years}y taban altı`).toBeGreaterThanOrEqual(
          curve.floor - 1e-9,
        );
        previous = curveRetention;
      }
    }
  });

  it('negatif yıl sıfır gibi işlenir — gelecek tarihli alış çökertmez', () => {
    const negatif = estimateRetention('electronics', 'good', -5);
    const sifir = estimateRetention('electronics', 'good', 0);
    expect(negatif.retention).toBeCloseTo(sifir.retention, 6);
    expect(negatif.years).toBeGreaterThanOrEqual(0);
  });
});

describe('kondisyon', () => {
  it('sıfırdan bozuğa doğru çarpan hiç artmaz', () => {
    const order: AssetCondition[] = ['new', 'likeNew', 'good', 'fair', 'poor'];
    let previous = Number.POSITIVE_INFINITY;
    for (const condition of order) {
      const multiplier = CONDITION_MULTIPLIERS[condition];
      expect(multiplier, `${condition} çarpanı yok`).toBeGreaterThan(0);
      expect(multiplier, `${condition} daha iyi durumdan yüksek`).toBeLessThanOrEqual(previous);
      previous = multiplier;
    }
  });

  it('kötü kondisyon sonucu düşürür', () => {
    const iyi = estimateRetention('electronics', 'new', 2);
    const kotu = estimateRetention('electronics', 'poor', 2);
    expect(kotu.retention).toBeLessThan(iyi.retention);
    expect(kotu.retention).toBeGreaterThanOrEqual(0);
  });
});

describe('ek sorular', () => {
  it('araçta çok kilometre değeri düşürür, az kilometre yükseltir', () => {
    const cok = estimateRetention('vehicle', 'good', 4, { kilometre: '200000' });
    const normal = estimateRetention('vehicle', 'good', 4, { kilometre: '60000' });
    const az = estimateRetention('vehicle', 'good', 4, { kilometre: '20000' });
    expect(cok.retention).toBeLessThan(normal.retention);
    expect(az.retention).toBeGreaterThan(normal.retention);
    expect(cok.attributeAdjustments.length).toBeGreaterThan(0);
  });

  it('bozuk kilometre girdisi düzeltme üretmez, çökmez', () => {
    const bos = estimateRetention('vehicle', 'good', 4, { kilometre: '' });
    const sacma = estimateRetention('vehicle', 'good', 4, { kilometre: 'çok' });
    const yok = estimateRetention('vehicle', 'good', 4);
    expect(bos.retention).toBeCloseTo(yok.retention, 6);
    expect(sacma.retention).toBeCloseTo(yok.retention, 6);
  });

  it('kategori dışı niteliklere bakılmaz', () => {
    const a = estimateRetention('furniture', 'good', 3, { kilometre: '200000' });
    const b = estimateRetention('furniture', 'good', 3);
    expect(a.retention).toBeCloseTo(b.retention, 6);
    expect(a.attributeAdjustments).toHaveLength(0);
  });
});

describe('kullanıcıya yazılan dil', () => {
  it('çarpan teknik değil, düz Türkçe', () => {
    expect(formatMultiplier(0.82)).toBe('%18 düşüş');
    expect(formatMultiplier(1.2)).toBe('%20 artı');
    expect(formatMultiplier(1)).toBe('değişiklik yok');
  });

  it('kalan oran yüzde yazılır', () => {
    expect(formatRetention(0.153)).toBe('%15');
    expect(formatRetention(1)).toBe('%100');
  });

  it('süre insan gibi yazılır', () => {
    expect(formatYears(0.25)).toBe('3 ay');
    expect(formatYears(0.01)).toBe('1 ay'); // "0 ay" demiyoruz
    expect(formatYears(1.5)).toBe('1 yıl 6 ay');
    expect(formatYears(2)).toBe('2 yıl');
    expect(formatYears(7.4)).toBe('7 yıl');
  });

  it('eskime uygulanan her kategoride kullanıcıya gösterilecek satır var', () => {
    // Altın/döviz/kripto hariç: onlarda eskime yok, açıklamayı
    // ValuationService "gerçek piyasa fiyatı var" diye kendisi yazıyor.
    for (const category of CATEGORIES) {
      const result = estimateRetention(category, 'good', 3);
      if (!result.usesEstimate) continue;
      expect(result.factors.length, `${category} açıklamasız`).toBeGreaterThan(0);
    }
  });
});
