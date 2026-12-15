import { describe, expect, it, vi } from 'vitest';

/**
 * AsyncStorage react-native'e bağlı; testte bellekte duran bir eşdeğeri
 * yetiyor. Depo davranışı burada test edilmiyor, sıralama mantığı test
 * ediliyor.
 */
vi.mock('@react-native-async-storage/async-storage', () => {
  const mem = new Map<string, string>();
  return {
    default: {
      getItem: async (k: string) => mem.get(k) ?? null,
      setItem: async (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: async (k: string) => {
        mem.delete(k);
      },
      getAllKeys: async () => Array.from(mem.keys()),
    },
  };
});

import { COHORT_LABEL, rankService } from '@/services/RankService';
import type { RankCohort } from '@/types';

/**
 * Sıralamanın tek işi dürüst olmak. Sunucu, kullanıcı kitlesi ve yarış YOK;
 * kohort KAPAMETRE'nin kendi değer cetvelidir. Buradaki testler uydurma
 * sosyal kanıtın geri sızmasını engelliyor: eskiden ekran "ligde 10.000+
 * katılımcı var" diyordu, öyle bir kitle hiç olmadı.
 */

const COHORTS: RankCohort[] = ['starter', 'builder', 'established', 'advanced'];

describe('kohort cetveli', () => {
  it('rakam büyüdükçe kohort geriye gitmez', () => {
    const values = [0, 1_000, 249_999, 250_000, 1_499_999, 1_500_000, 4_999_999, 5_000_000, 50_000_000];
    let previous = -1;
    for (const v of values) {
      const index = COHORTS.indexOf(rankService.resolveCohort(v));
      expect(index, `${v} için kohort yok`).toBeGreaterThanOrEqual(0);
      expect(index, `${v} kohortu geriye gitti`).toBeGreaterThanOrEqual(previous);
      previous = index;
    }
  });

  it('eşik sınırları doğru kohorta düşer', () => {
    expect(rankService.resolveCohort(0)).toBe('starter');
    expect(rankService.resolveCohort(249_999)).toBe('starter');
    expect(rankService.resolveCohort(250_000)).toBe('builder');
    expect(rankService.resolveCohort(1_500_000)).toBe('established');
    expect(rankService.resolveCohort(5_000_000)).toBe('advanced');
  });

  it('her kohortun Türkçe etiketi var', () => {
    for (const c of COHORTS) expect(COHORT_LABEL[c], `${c} etiketsiz`).toBeTruthy();
  });

  it('negatif rakam çökertmez', () => {
    expect(rankService.resolveCohort(-5)).toBe('starter');
  });
});

describe('rıza olmadan sonuç yok', () => {
  it('rıza verilmemişken getRank null döner', async () => {
    await rankService.revokeConsent();
    expect(await rankService.getRank(1_000_000, false)).toBeNull();
  });

  it('rıza geri alınınca takma kimlik silinir', async () => {
    const verildi = await rankService.grantConsent();
    expect(verildi.granted).toBe(true);
    expect(verildi.pseudonymId).toBeTruthy();

    const alindi = await rankService.revokeConsent();
    expect(alindi.granted).toBe(false);
    expect(alindi.pseudonymId).toBeNull();
  });
});

describe('dürüstlük', () => {
  it('sonuçta katılımcı sayısı iddiası yoktur', async () => {
    await rankService.grantConsent();
    const rank = await rankService.getRank(2_000_000, true);
    expect(rank).not.toBeNull();

    const json = JSON.stringify(rank);
    // "katılımcı", "kişi", "üye" gibi bir kitle iddiası geri sızmasın.
    expect(json).not.toMatch(/katılımcı|kişi|üye|kullanıcı/i);
    // Yüzdelik de insanlara değil aralığa göre ifade edilmeli.
    expect(rank?.maskedPercentile).toMatch(/aralığın/);
    expect(rank?.bandRange).toBeTruthy();
    await rankService.revokeConsent();
  });

  it('giden veri yalnızca üç alandır ve varlık listesi içermez', async () => {
    const consent = await rankService.grantConsent();
    const payload = rankService.describeOutboundPayload(2_000_000, consent);
    expect(Object.keys(payload).sort()).toEqual(['cohort', 'normalValueBucket', 'pseudonymId']);
    // Ham rakam değil, kova etiketi gider.
    expect(payload.normalValueBucket).not.toMatch(/2000000/);
    await rankService.revokeConsent();
  });

  it('premium olmayan kullanıcıda detay kilitli', async () => {
    await rankService.grantConsent();
    const bedava = await rankService.getRank(2_000_000, false);
    const premium = await rankService.getRank(2_000_000, true);
    expect(bedava?.detailLocked).toBe(true);
    expect(premium?.detailLocked).toBe(false);
    await rankService.revokeConsent();
  });
});
