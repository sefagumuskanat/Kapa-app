import { describe, expect, it } from 'vitest';

import { monthsAgoInput, parsePurchaseDate, purchaseDateToInput } from '@/utils/date';

/**
 * Alış tarihi. Kâr/zarar alım alım hesaplandığı için "bugün aldım" ile
 * "geçen ay aldım" ayrışabilmeli; ama yılı yazıp geçen kişi de hata
 * görmemeli. Sessizce yanlış tarih üretmek kârı yanlış alıma yazmak demek.
 */

const NOW = new Date('2026-12-15T10:00:00.000Z');

describe('alış tarihi okuma', () => {
  it('tam tarihi okur', () => {
    const parsed = parsePurchaseDate('15.03.2024', NOW);
    expect(parsed?.precision).toBe('day');
    expect(parsed?.iso.slice(0, 10)).toBe('2024-03-15');
  });

  it('eğik çizgi, tire ve boşlukla da olur', () => {
    for (const text of ['15/03/2024', '15-03-2024', '15 03 2024', ' 15.3.2024 ']) {
      expect(parsePurchaseDate(text, NOW)?.iso.slice(0, 10)).toBe('2024-03-15');
    }
  });

  it('ay.yıl ayın ortası sayılır', () => {
    const parsed = parsePurchaseDate('03.2024', NOW);
    expect(parsed?.precision).toBe('month');
    expect(parsed?.iso.slice(0, 10)).toBe('2024-03-15');
  });

  it('yalnızca yıl, yılın ortası sayılır', () => {
    const parsed = parsePurchaseDate('2023', NOW);
    expect(parsed?.precision).toBe('year');
    expect(parsed?.iso).toBe('2023-07-01T00:00:00.000Z');
  });

  it('"bu sene" ve "bu ay" geleceğe düşmez, bugün sayılır', () => {
    // Yıl ortası geçti; 2026 → 1 Temmuz 2026 (geçmişte), olduğu gibi kalır.
    expect(parsePurchaseDate('2026', NOW)?.iso).toBe('2026-07-01T00:00:00.000Z');
    // Ama ayın ortası gelmediyse bugüne çekilir.
    const earlyInMonth = new Date('2026-12-03T10:00:00.000Z');
    expect(parsePurchaseDate('12.2026', earlyInMonth)?.iso).toBe(earlyInMonth.toISOString());
    const earlyInYear = new Date('2026-02-03T10:00:00.000Z');
    expect(parsePurchaseDate('2026', earlyInYear)?.iso).toBe(earlyInYear.toISOString());
  });

  it('bugünün tarihi kabul edilir', () => {
    expect(parsePurchaseDate('15.12.2026', NOW)).not.toBeNull();
  });

  it('ileri tarih reddedilir', () => {
    expect(parsePurchaseDate('16.12.2026', NOW)).toBeNull();
    expect(parsePurchaseDate('2027', NOW)).toBeNull();
  });

  it('olmayan günler sessizce başka aya kaymaz', () => {
    expect(parsePurchaseDate('31.02.2024', NOW)).toBeNull();
    expect(parsePurchaseDate('29.02.2023', NOW)).toBeNull();
    expect(parsePurchaseDate('29.02.2024', NOW)).not.toBeNull();
    expect(parsePurchaseDate('00.05.2024', NOW)).toBeNull();
    expect(parsePurchaseDate('10.13.2024', NOW)).toBeNull();
  });

  it('anlamsız girdiyi reddeder', () => {
    for (const text of ['', '   ', 'dün', '15.03.24', '24', '1949', '1.2.3.2024', '15.03.2024a']) {
      expect(parsePurchaseDate(text, NOW)).toBeNull();
    }
    expect(parsePurchaseDate(null, NOW)).toBeNull();
  });
});

describe('alış tarihini geri yazma', () => {
  it('yalnızca yılı bilinen alış yıl olarak görünür, gün uydurulmaz', () => {
    const parsed = parsePurchaseDate('2023', NOW);
    expect(purchaseDateToInput(parsed?.iso)).toBe('2023');
  });

  it('tam tarih yazıldığı gibi geri gelir', () => {
    const parsed = parsePurchaseDate('15.03.2024', NOW);
    expect(purchaseDateToInput(parsed?.iso)).toBe('15.03.2024');
  });

  it('okuyup yazınca aynı güne varır', () => {
    for (const text of ['01.01.2020', '31.12.2025', '29.02.2024']) {
      const once = parsePurchaseDate(text, NOW);
      const twice = parsePurchaseDate(purchaseDateToInput(once?.iso), NOW);
      expect(twice?.iso).toBe(once?.iso);
    }
  });

  it('boş ve bozuk girdide boş döner', () => {
    expect(purchaseDateToInput(undefined)).toBe('');
    expect(purchaseDateToInput('bozuk')).toBe('');
  });
});

describe('hızlı şıklar', () => {
  it('"geçen ay" bir önceki ayın aynı günüdür', () => {
    expect(monthsAgoInput(0, new Date(2026, 11, 15))).toBe('15.12.2026');
    expect(monthsAgoInput(1, new Date(2026, 11, 15))).toBe('15.11.2026');
    expect(monthsAgoInput(3, new Date(2026, 1, 10))).toBe('10.11.2025');
  });

  it('31 Mart’tan bir ay öncesi şubatın son günüdür, marta taşmaz', () => {
    expect(monthsAgoInput(1, new Date(2026, 2, 31))).toBe('28.02.2026');
  });

  it('ürettiği yazı okunabilir bir tarihtir', () => {
    const now = new Date(2026, 11, 15, 10);
    for (const months of [0, 1, 3]) {
      expect(parsePurchaseDate(monthsAgoInput(months, now), now)).not.toBeNull();
    }
  });
});
