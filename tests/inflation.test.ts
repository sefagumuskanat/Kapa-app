import { describe, expect, it } from 'vitest';

import { inflationService, tufeIndexAt } from '@/services/InflationService';
import { TUFE_AS_OF_MONTH, TUFE_MONTHLY_CHANGE, TUFE_START_MONTH } from '@/data/inflation';

/**
 * Enflasyon düzeltmesi tahminin yarısı. Kritik kural: serinin bittiği yerden
 * SONRASI için uydurma projeksiyon yapılmaz. Seri bayatlarsa rakam şişmez,
 * sadece güven düşer. Bu kural bozulursa uygulama görmediği aylar için
 * rakam uydurmaya başlar.
 */

describe('seri bütünlüğü', () => {
  it('başlangıç ve bitiş ayı seri uzunluğuyla tutarlı', () => {
    const [sy, sm] = TUFE_START_MONTH.split('-').map(Number);
    const [ay, am] = TUFE_AS_OF_MONTH.split('-').map(Number);
    const months = (ay - sy) * 12 + (am - sm) + 1;
    expect(TUFE_MONTHLY_CHANGE).toHaveLength(months);
  });

  it('aylık değişimler makul aralıkta — veri girişi hatası yakalanır', () => {
    for (const [i, change] of TUFE_MONTHLY_CHANGE.entries()) {
      expect(Number.isFinite(change), `${i}. ay sayı değil`).toBe(true);
      // Aylık TÜFE tarihsel olarak -%2 ile +%25 arasında kaldı. Dışına
      // taşan bir sayı yazım hatasıdır (virgül kayması gibi).
      expect(change, `${i}. ay çok düşük: ${change}`).toBeGreaterThan(-2);
      expect(change, `${i}. ay çok yüksek: ${change}`).toBeLessThan(25);
    }
  });

  it('endeks baştan sona artar — düşen endeks seri hatasıdır', () => {
    const ilk = tufeIndexAt(TUFE_START_MONTH);
    const son = tufeIndexAt(TUFE_AS_OF_MONTH);
    expect(ilk).not.toBeNull();
    expect(son).not.toBeNull();
    expect(son as number).toBeGreaterThan(ilk as number);
  });

  it('seri dışındaki ay null döner', () => {
    expect(tufeIndexAt('1990-01')).toBeNull();
    expect(tufeIndexAt('2099-01')).toBeNull();
  });
});

describe('çarpan', () => {
  it('geçmiş alış için 1\'den büyük çarpan üretir', () => {
    const f = inflationService.factorBetween('2022-01-15T00:00:00.000Z');
    expect(f.factor).toBeGreaterThan(1);
    expect(f.months).toBeGreaterThan(0);
    expect(f.explanation).toBeTruthy();
    expect(f.sourceLabel).toBeTruthy();
  });

  it('eski alış daha büyük çarpan alır', () => {
    const eski = inflationService.factorBetween('2020-01-15T00:00:00.000Z');
    const yeni = inflationService.factorBetween('2024-01-15T00:00:00.000Z');
    expect(eski.factor).toBeGreaterThan(yeni.factor);
  });

  it('gelecek tarihli alışta düzeltme yapmaz', () => {
    const f = inflationService.factorBetween('2099-01-01T00:00:00.000Z');
    expect(f.factor).toBe(1);
    expect(f.months).toBe(0);
  });

  it('aynı ay içinde düzeltme yapmaz', () => {
    const now = new Date().toISOString();
    expect(inflationService.factorBetween(now).factor).toBe(1);
  });

  it('bozuk tarihte çökmez, nötr döner', () => {
    expect(inflationService.factorBetween('olmayan-tarih').factor).toBe(1);
    expect(inflationService.factorBetween('').factor).toBe(1);
    expect(inflationService.factorBetween('2022-01-01T00:00:00.000Z', 'bozuk').factor).toBe(1);
  });

  it('seriden eski alışta işaretlenir ama rakam uydurulmaz', () => {
    const f = inflationService.factorBetween('1980-01-01T00:00:00.000Z');
    expect(f.clamped).toBe(true);
    expect(f.factor).toBeGreaterThan(1);
    const enEski = inflationService.factorBetween(`${TUFE_START_MONTH}-15T00:00:00.000Z`);
    // Serinin başından eskisi, serinin başıyla aynı çarpanı alır — daha
    // fazlasını iddia edemeyiz.
    expect(f.factor).toBeCloseTo(enEski.factor, 6);
  });

  it('serinin bittiği aydan sonrası için ileri projeksiyon yapmaz', () => {
    // Asıl kural bu: "to" tarihi ne kadar ileri olursa olsun çarpan,
    // serinin son ayında durur.
    const sonAy = inflationService.factorBetween(
      '2022-01-15T00:00:00.000Z',
      `${TUFE_AS_OF_MONTH}-15T00:00:00.000Z`,
    );
    const cokIleri = inflationService.factorBetween(
      '2022-01-15T00:00:00.000Z',
      '2040-01-15T00:00:00.000Z',
    );
    expect(cokIleri.factor).toBeCloseTo(sonAy.factor, 6);
  });
});

describe('bayatlık', () => {
  it('serinin son ayını bildirir', () => {
    expect(inflationService.asOfMonth()).toBe(TUFE_AS_OF_MONTH);
  });

  it('son aydan önce sıfır, sonra ay sayısı kadar', () => {
    const [y, m] = TUFE_AS_OF_MONTH.split('-').map(Number);
    const sonAy = new Date(Date.UTC(y, m - 1, 15));
    expect(inflationService.monthsStale(sonAy)).toBe(0);

    const ucAySonra = new Date(Date.UTC(y, m + 2, 15));
    expect(inflationService.monthsStale(ucAySonra)).toBe(3);

    const gecmis = new Date(Date.UTC(y - 1, m - 1, 15));
    expect(inflationService.monthsStale(gecmis)).toBe(0);
  });
});
