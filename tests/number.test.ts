import { describe, expect, it } from 'vitest';

import { parseNumber, parseQuantity } from '@/utils/number';

/**
 * Bu dosya iki gerçek hatanın nöbetçisi.
 *
 * 1. Bütün noktalar siliniyordu, yani nokta ile yazılan ondalıklar sessizce
 *    bozuluyordu: `0.5` → 5. Kriptoda bu 10.000 katlık hata demekti.
 * 2. Miktar alanı yalnızca `adet` ve `gram` adlarıyla aranıyordu; döviz ve
 *    kriptoda alan adı `miktar` olduğu için değer `undefined` kalıyor ve
 *    `.replace()` hata fırlatıyordu. Hiçbir kripto eklenemiyordu.
 */
describe('parseNumber', () => {
  it('virgülü ondalık ayıracı olarak okur (Türkçe yazım)', () => {
    expect(parseNumber('0,5')).toBe(0.5);
    expect(parseNumber('1.234,56')).toBe(1234.56);
    expect(parseNumber('1.234.567')).toBe(1234567);
  });

  it('noktayı binlik ayıracı olarak okur', () => {
    expect(parseNumber('1.234')).toBe(1234);
    expect(parseNumber('27.000')).toBe(27000);
    expect(parseNumber('1.234.567')).toBe(1234567);
  });

  it('nokta ile yazılan ondalığı bozmaz', () => {
    // Asıl hata buydu: hepsi binlik sayılıp nokta siliniyordu.
    expect(parseNumber('0.5')).toBe(0.5);
    expect(parseNumber('0.0015')).toBe(0.0015);
    expect(parseNumber('0.015')).toBe(0.015);
    expect(parseNumber('12.5')).toBe(12.5);
    expect(parseNumber('.5')).toBe(0.5);
  });

  it('boşlukları yok sayar', () => {
    expect(parseNumber('1 234')).toBe(1234);
    expect(parseNumber(' 12,5 ')).toBe(12.5);
  });

  it('okunamayan girdide null döner, hata fırlatmaz', () => {
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('   ')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber(null)).toBeNull();
    expect(parseNumber(undefined)).toBeNull();
  });

  it('undefined girdide çökmez — çöken sürümde kripto hiç eklenemiyordu', () => {
    expect(() => parseNumber(undefined)).not.toThrow();
  });
});

describe('parseQuantity', () => {
  it('kriptonun ve dövizin `miktar` alanını okur', () => {
    expect(parseQuantity({ miktar: '0,25' })).toBe(0.25);
    expect(parseQuantity({ miktar: '1500' })).toBe(1500);
  });

  it('sikkenin `adet`, takının `gram` alanını okur', () => {
    expect(parseQuantity({ adet: '12' })).toBe(12);
    expect(parseQuantity({ gram: '20,5' })).toBe(20.5);
  });

  it('hem gram hem adet varsa adet önceliklidir', () => {
    expect(parseQuantity({ adet: '3', gram: '100' })).toBe(3);
  });

  it('miktar alanı olmayan türlerde (ev, arsa) null döner', () => {
    expect(parseQuantity({ sehir: 'İstanbul', m2: '120' })).toBeNull();
    expect(parseQuantity({})).toBeNull();
  });
});
