import { describe, expect, it } from 'vitest';

import { KAPA_TIERS, resolveKapaTier } from '@/content/vibes';

describe('karne kademeleri', () => {
  it('sınır değerlerinde doğru kademeyi verir', () => {
    expect(resolveKapaTier(0)).toBe(KAPA_TIERS[0]);
    expect(resolveKapaTier(1)).toBe(KAPA_TIERS[0]);
    expect(resolveKapaTier(24_999)).toBe(KAPA_TIERS[0]);
    expect(resolveKapaTier(25_000)).toBe(KAPA_TIERS[1]);
    expect(resolveKapaTier(149_999)).toBe(KAPA_TIERS[1]);
    expect(resolveKapaTier(150_000)).toBe(KAPA_TIERS[2]);
  });

  it('kademeler küçükten büyüğe sıralıdır ve sıfırdan başlar', () => {
    expect(KAPA_TIERS[0].min).toBe(0);
    for (let i = 1; i < KAPA_TIERS.length; i += 1) {
      expect(KAPA_TIERS[i].min).toBeGreaterThan(KAPA_TIERS[i - 1].min);
    }
  });

  it('hiçbir kademe "sıfır paralık" demez', () => {
    // Karne aynı kartta "21 bin liralık adamsın" yazıyor. Kademe metni bir
    // aralığı kapsadığı için tek bir rakam iddia edemez; hele sıfırı hiç.
    for (const tier of KAPA_TIERS) {
      expect(`${tier.title} ${tier.line}`.toLocaleLowerCase('tr')).not.toContain('sıfır');
    }
  });
});
