import { describe, expect, it } from 'vitest';

import {
  CATEGORY_LABEL,
  CONDITION_LABEL,
  confidenceLabel,
  formatCurrency,
  formatDate,
  formatPercent,
  formatQuantity,
  formatSignedCurrency,
  SCENARIO_HINT,
  SCENARIO_LABEL,
  unitLabel,
} from '@/utils/format';
import type { AssetCategory, AssetCondition } from '@/types';

/**
 * Biçimlendirme ekranda görünen her rakamın son durağı. Türkçe yazım
 * (binlik nokta, ondalık virgül) burada bozulursa uygulama baştan sona
 * yanlış görünür; kripto küsuratı yuvarlanırsa kullanıcı parasını kaybolmuş
 * sanır.
 */

describe('para', () => {
  it('binlik ayracı nokta, simge sonda', () => {
    expect(formatCurrency(1_234_567)).toBe('1.234.567 ₺');
    expect(formatCurrency(1000)).toBe('1.000 ₺');
    expect(formatCurrency(100)).toBe('100 ₺');
    expect(formatCurrency(0)).toBe('0 ₺');
  });

  it('negatif değerde eksi başta kalır', () => {
    expect(formatCurrency(-1500)).toBe('-1.500 ₺');
  });

  it('para birimi simgesi değişir', () => {
    expect(formatCurrency(250, 'USD')).toBe('250 $');
    expect(formatCurrency(250, 'EUR')).toBe('250 €');
  });

  it('kısa biçim binde B, milyonda Mn kullanır', () => {
    expect(formatCurrency(1_500_000, 'TRY', true)).toBe('1,5 Mn ₺');
    expect(formatCurrency(2_000_000, 'TRY', true)).toBe('2 Mn ₺');
    expect(formatCurrency(45_000, 'TRY', true)).toBe('45 B ₺');
    // 10.000 altı kısaltılmaz — "9 B" demek bilgi kaybı.
    expect(formatCurrency(9_500, 'TRY', true)).toBe('9.500 ₺');
  });

  it('kâr/zararda artı işareti görünür, eksi zaten görünür', () => {
    expect(formatSignedCurrency(5_000)).toBe('+5.000 ₺');
    expect(formatSignedCurrency(-5_000)).toBe('-5.000 ₺');
    expect(formatSignedCurrency(0)).toBe('0 ₺');
  });
});

describe('yüzde', () => {
  it('işaret başta, ondalık virgüllü', () => {
    expect(formatPercent(0.25)).toBe('%25');
    expect(formatPercent(0.1234, 1)).toBe('%12,3');
    expect(formatPercent(-0.5)).toBe('%-50');
  });
});

describe('miktar', () => {
  it('tam sayıda küsurat yazmaz', () => {
    expect(formatQuantity(1)).toBe('1');
    expect(formatQuantity(1000)).toBe('1.000');
  });

  it('kripto küsuratını korur — yuvarlamaz', () => {
    // Asıl hata buydu: 0,0015 BTC "0 adet" görünüyordu.
    expect(formatQuantity(0.0015)).toBe('0,0015');
    expect(formatQuantity(0.25)).toBe('0,25');
    expect(formatQuantity(1234.5)).toBe('1.234,5');
  });

  it('sayı değilse çizgi döner, çökmez', () => {
    expect(formatQuantity(Number.NaN)).toBe('—');
    expect(formatQuantity(Number.POSITIVE_INFINITY)).toBe('—');
  });
});

describe('tarih', () => {
  it('gün.ay.yıl yazar', () => {
    expect(formatDate('2026-03-07T10:00:00.000Z')).toMatch(/^0[67]\.03\.2026$/);
  });

  it('bozuk tarihte çizgi döner', () => {
    expect(formatDate('olmayan-tarih')).toBe('—');
    expect(formatDate('')).toBe('—');
  });
});

describe('etiketler', () => {
  it('her kategori ve kondisyonun Türkçe karşılığı var', () => {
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
    for (const c of categories) {
      expect(CATEGORY_LABEL[c], `${c} etiketsiz`).toBeTruthy();
    }
    const conditions: AssetCondition[] = ['new', 'likeNew', 'good', 'fair', 'poor'];
    for (const c of conditions) {
      expect(CONDITION_LABEL[c], `${c} etiketsiz`).toBeTruthy();
    }
  });

  it('senaryo adları ürünün sözleştiği adlar', () => {
    expect(SCENARIO_LABEL.fast).toBe('Hızlı Satış');
    expect(SCENARIO_LABEL.normal).toBe('Normal Satış');
    expect(SCENARIO_LABEL.patient).toBe('Tok Satıcı');
    for (const key of ['fast', 'normal', 'patient'] as const) {
      expect(SCENARIO_HINT[key], `${key} ipucusuz`).toBeTruthy();
    }
  });

  it('döviz ve kriptoda birim "adet" değil, paranın kendisi', () => {
    expect(unitLabel('piece', 'BTC')).toBe('BTC');
    expect(unitLabel('piece', null)).toBe('adet');
    expect(unitLabel('piece')).toBe('adet');
  });

  it('güven skorunun her aralığı bir şey söyler', () => {
    for (const score of [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1]) {
      expect(confidenceLabel(score), `${score} için etiket yok`).toBeTruthy();
    }
  });
});
