import { describe, expect, it } from 'vitest';

import {
  buildShareLines,
  buildShareMessage,
  liralikAdamim,
  liralikAdamsin,
  MAX_SHARE_LINES,
} from '@/content/share';
import { resolveKapaTier } from '@/content/vibes';
import type { AssetCategory, CategoryBreakdown } from '@/types';

/**
 * Paylaşım kartı. Kullanıcıya "görselde şu var, şu yok" diye söz veriyoruz;
 * o söz burada tutuluyor: "sadece toplam" seçildiyse tek bir kalem bile
 * sızmamalı, "mal varlığıyla" seçildiyse satırların toplamı karttaki toplamı
 * vermeli.
 */

function category(name: AssetCategory, normalValue: number, assetCount = 1): CategoryBreakdown {
  return {
    category: name,
    normalValue,
    assetCount,
    share: 0,
    gain: { cost: 0, value: 0, gain: null, gainRatio: null, lotCount: 0, unknownLotCount: 0 },
  };
}

describe('paylaşım cümlesi', () => {
  it('paylaşılan cümle birinci tekil kişidir', () => {
    expect(liralikAdamim(500_000)).toBe('500 bin liralık adamım');
    expect(liralikAdamim(1_200_000)).toBe('1,2 milyon liralık adamım');
    expect(liralikAdamim(25_000_000)).toBe('25 milyon liralık adamım');
  });

  it('uygulama içindeki cümle sana hitap eder', () => {
    expect(liralikAdamsin(2_000_000)).toBe('2 milyon liralık adamsın');
    // Bin ile milyonun sınırı: "1000 bin" diye bir şey yok.
    expect(liralikAdamsin(999_546)).toBe('1 milyon liralık adamsın');
    expect(liralikAdamsin(999_499)).toBe('999 bin liralık adamsın');
  });
});

describe('mal varlığı satırları', () => {
  it('büyükten küçüğe sıralanır, değeri sıfır olan yazılmaz', () => {
    const lines = buildShareLines([
      category('crypto', 80_000),
      category('vehicle', 1_250_000),
      category('other', 0),
      category('gold', 400_000, 3),
    ]);
    expect(lines.map((line) => line.label)).toEqual(['Araç', 'Altın', 'Kripto']);
    expect(lines[1].count).toBe(3);
  });

  it('story’ye sığmayan kategoriler "Diğer"de toplanır, toplam korunur', () => {
    const all: CategoryBreakdown[] = (
      ['gold', 'silver', 'currency', 'crypto', 'vehicle', 'property', 'watch', 'electronics'] as AssetCategory[]
    ).map((name, index) => category(name, (index + 1) * 10_000));
    const lines = buildShareLines(all);

    expect(lines).toHaveLength(MAX_SHARE_LINES);
    expect(lines[lines.length - 1].label).toBe('Diğer');
    const total = all.reduce((sum, entry) => sum + entry.normalValue, 0);
    expect(lines.reduce((sum, line) => sum + line.value, 0)).toBe(total);
    expect(lines.reduce((sum, line) => sum + line.count, 0)).toBe(all.length);
  });

  it('tam sığıyorsa "Diğer" satırı açılmaz', () => {
    const lines = buildShareLines(
      (['gold', 'silver', 'currency', 'crypto', 'vehicle', 'property'] as AssetCategory[]).map((name) =>
        category(name, 10_000),
      ),
    );
    expect(lines).toHaveLength(6);
    expect(lines.some((line) => line.label === 'Diğer')).toBe(false);
  });
});

describe('paylaşım metni', () => {
  const tier = resolveKapaTier(1_730_000);

  it('"sadece toplam"da tek bir kalem bile geçmez', () => {
    const message = buildShareMessage(1_730_000, tier);
    expect(message).toContain('1,7 milyon liralık adamım');
    expect(message).not.toMatch(/Altın|Araç|Kripto|Döviz/);
    expect(message).toContain('KAPAMETRE');
  });

  it('"mal varlığıyla"da satırlar metne de girer', () => {
    const lines = buildShareLines([category('vehicle', 1_250_000), category('gold', 400_000)]);
    const message = buildShareMessage(1_730_000, tier, lines);
    expect(message).toContain("Araç: 1,3 Mn ₺");
    expect(message).toContain("Altın: 400 B ₺");
  });
});
