/**
 * Alış tarihini okur ve geri yazar.
 *
 * Eskiden yalnızca YIL soruluyordu ("takvimle uğraşmasın"). Kâr/zarar alım
 * alım hesaplanmaya başlayınca bu yetmedi: bugün alınan altınla geçen ay
 * alınan altın aynı yıla düşüyor, ikisini ayıramıyorduk. Artık üç yazım da
 * geçerli — bilen gününü yazar, bilmeyen yılı yazıp geçer:
 *
 *   2024          → yıl       (yılın ortası sayılır)
 *   03.2024       → ay        (ayın ortası sayılır)
 *   15.03.2024    → gün
 *
 * Ayırıcı nokta, eğik çizgi, tire ya da boşluk olabilir.
 */

export type DatePrecision = 'day' | 'month' | 'year';

export interface ParsedPurchaseDate {
  iso: string;
  precision: DatePrecision;
}

const MIN_YEAR = 1950;

/** Yalnızca yılı bilinen alışların işareti: 1 Temmuz, gece yarısı (UTC). */
function midYear(year: number): Date {
  return new Date(Date.UTC(year, 6, 1));
}

export function parsePurchaseDate(
  input: string | null | undefined,
  now: Date = new Date(),
): ParsedPurchaseDate | null {
  if (input == null) return null;
  const parts = input.trim().split(/[.\/\-\s]+/).filter(Boolean);
  if (parts.length === 0 || parts.length > 3) return null;
  if (!parts.every((part) => /^\d+$/.test(part))) return null;

  const numbers = parts.map(Number);
  const year = numbers[numbers.length - 1];
  if (parts[parts.length - 1].length !== 4) return null;
  if (year < MIN_YEAR || year > now.getFullYear()) return null;

  let date: Date;
  let precision: DatePrecision;

  if (numbers.length === 1) {
    precision = 'year';
    date = midYear(year);
  } else if (numbers.length === 2) {
    const month = numbers[0];
    if (month < 1 || month > 12) return null;
    precision = 'month';
    date = new Date(Date.UTC(year, month - 1, 15, 12));
  } else {
    const [day, month] = numbers;
    if (month < 1 || month > 12 || day < 1) return null;
    // 31.02 gibi olmayan günler: Date sessizce marta kaydırır, biz reddederiz.
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (day > daysInMonth) return null;
    precision = 'day';
    date = new Date(Date.UTC(year, month - 1, day, 12));
  }

  /**
   * Gelecekte bir alış olmaz. Ama "bu sene" ya da "bu ay" yazan kişi yanlış
   * bir şey yazmış değil — yılın/ayın ortası henüz gelmediyse bugün sayılır.
   * Tam gün yazıp ileri bir tarih verdiyse o gerçekten hatadır.
   */
  if (date.getTime() > now.getTime()) {
    if (precision === 'day') {
      const sameDay =
        date.getUTCFullYear() === now.getFullYear() &&
        date.getUTCMonth() === now.getMonth() &&
        date.getUTCDate() === now.getDate();
      if (!sameDay) return null;
    }
    date = now;
  }

  return { iso: date.toISOString(), precision };
}

/**
 * Kayıtlı tarihi düzenleme alanına geri yazar. Yalnızca yılı bilinen alış
 * yıl olarak görünür; "01.07.2023" diye kullanıcının hiç yazmadığı bir gün
 * uydurmuyoruz.
 */
export function purchaseDateToInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  if (iso === midYear(date.getUTCFullYear()).toISOString()) return String(date.getUTCFullYear());
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

/** Ekranda gösterim: yalnızca yılı bilinen alışta gün uydurmadan yılı yazar. */
export function formatPurchaseDate(iso: string): string {
  const text = purchaseDateToInput(iso);
  return text || '—';
}

/** Bugünden `months` ay öncesini gün hassasiyetiyle yazar (hızlı şıklar için). */
export function monthsAgoInput(months: number, now: Date = new Date()): string {
  const date = new Date(now.getFullYear(), now.getMonth() - months, now.getDate(), 12);
  // 31 Mart − 1 ay = "31 Şubat" → Date marta taşırır; ayın son gününe çekiyoruz.
  const expectedMonth = (((now.getMonth() - months) % 12) + 12) % 12;
  if (date.getMonth() !== expectedMonth) date.setDate(0);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}
