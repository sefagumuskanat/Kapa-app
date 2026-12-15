import { describe, expect, it } from 'vitest';

import { ADD_GROUPS, ASSET_TYPES, getAssetType, normalizeTr } from '@/catalog';
import { CATEGORY_ICON, CATEGORY_TONE } from '@/content/vibes';
import { parseNumber, parseQuantity } from '@/utils/number';

/**
 * Katalog bütünlüğü.
 *
 * Buradaki asıl test "her türün miktar alanı okunabiliyor mu" olanı. Kripto
 * hiç eklenemiyordu çünkü miktar alanının adı `miktar`'dı ama kaydetme kodu
 * yalnızca `adet` ve `gram` arıyordu. Tek tek kripto denemek yerine, HER
 * türü gezip miktarının gerçekten okunduğunu doğruluyoruz — aynı hata yeni
 * bir türde tekrarlanırsa test düşer.
 */

/** Miktar sayılan alan adları — `parseQuantity` yalnızca bunları tanır. */
const QUANTITY_KEYS = ['adet', 'gram', 'miktar'];

describe('katalog bütünlüğü', () => {
  it('tür kimlikleri benzersiz', () => {
    const ids = ASSET_TYPES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('her türün en az bir alanı var ve alan anahtarları tür içinde benzersiz', () => {
    for (const type of ASSET_TYPES) {
      expect(type.fields.length, `${type.id} alansız`).toBeGreaterThan(0);
      const keys = type.fields.map((f) => f.key);
      expect(new Set(keys).size, `${type.id} içinde yinelenen alan`).toBe(keys.length);
    }
  });

  it('miktarı olan her türün miktarı gerçekten okunabiliyor', () => {
    for (const type of ASSET_TYPES) {
      const quantityFields = type.fields.filter((f) => QUANTITY_KEYS.includes(f.key));
      if (quantityFields.length === 0) continue;

      // Formu gerçekçi doldur: varsayılan varsa onu, select ise ilk seçeneği.
      const values: Record<string, string> = {};
      for (const field of quantityFields) {
        values[field.key] = field.defaultValue ?? field.options?.[0]?.value ?? '7';
      }

      const quantity = parseQuantity(values);
      expect(quantity, `${type.id} miktarı okunamıyor`).not.toBeNull();
      expect(quantity, `${type.id} miktarı pozitif değil`).toBeGreaterThan(0);
    }
  });

  it('miktar adı taşıyan alanların her değeri sayıya çevrilebiliyor', () => {
    /**
     * Külçe altının `gram` alanı sayı değil select: kutu boyu listeden
     * seçiliyor (1 gram, 10 gram, 1 kilo). Bu doğru — orada miktarı `adet`
     * taşıyor. Ama select olması, değerlerin sayı olmak zorunda olmadığı
     * anlamına GELMİYOR: hem `parseQuantity` hem fiyatlama bu değeri sayı
     * diye okuyor. Birisi `{ value: 'yarim-kilo' }` yazarsa derleyici ses
     * çıkarmaz, uygulama sessizce yanlış fiyat verir.
     */
    for (const type of ASSET_TYPES) {
      for (const field of type.fields) {
        if (!QUANTITY_KEYS.includes(field.key)) continue;

        if (field.type === 'select') {
          for (const option of field.options ?? []) {
            const parsed = parseNumber(option.value);
            expect(parsed, `${type.id}.${field.key} = "${option.value}" sayı değil`).not.toBeNull();
            expect(parsed, `${type.id}.${field.key} = "${option.value}" pozitif değil`,
            ).toBeGreaterThan(0);
          }
        } else {
          expect(field.type, `${type.id}.${field.key} ne sayı ne select`).toBe('number');
        }

        if (field.defaultValue != null) {
          expect(
            parseNumber(field.defaultValue),
            `${type.id}.${field.key} varsayılanı sayı değil`,
          ).not.toBeNull();
        }
      }
    }
  });

  it('select alanlarının seçenekleri var ve değerleri benzersiz', () => {
    for (const type of ASSET_TYPES) {
      for (const field of type.fields) {
        if (field.type !== 'select') continue;
        expect(field.options?.length, `${type.id}.${field.key} seçeneksiz`).toBeGreaterThan(0);
        const values = (field.options ?? []).map((o) => o.value);
        expect(new Set(values).size, `${type.id}.${field.key} yinelenen seçenek`).toBe(
          values.length,
        );
      }
    }
  });

  it('seçenek etiketlerinde süs emojisi kalmadı', () => {
    // Etiketler "✨ Sıfır" gibiydi; emoji platforma göre farklı çiziliyor ve
    // ekran okuyucuda etiketin önüne alakasız bir kelime koyuyordu.
    const leadingEmoji = /^[^\p{L}\p{N}(]/u;
    for (const type of ASSET_TYPES) {
      for (const field of type.fields) {
        for (const option of field.options ?? []) {
          expect(option.label, `${type.id}.${field.key}: ${option.label}`).not.toMatch(
            leadingEmoji,
          );
        }
      }
    }
  });

  it('otomatik fiyatlı türlerin fiyat tanımı eksiksiz', () => {
    for (const type of ASSET_TYPES) {
      if (type.pricing === 'metal') {
        expect(type.metal, `${type.id} metal tanımı yok`).toBeDefined();
      }
      if (type.pricing === 'quote') {
        expect(type.quote, `${type.id} kur tanımı yok`).toBeDefined();
        expect(type.quote?.symbol, `${type.id} sembolsüz`).toBeTruthy();
      }
    }
  });

  it('getAssetType her türü bulur, olmayanda null döner', () => {
    for (const type of ASSET_TYPES) {
      expect(getAssetType(type.id)?.id).toBe(type.id);
    }
    expect(getAssetType('yok_boyle_bir_sey')).toBeNull();
    expect(getAssetType(undefined)).toBeNull();
  });
});

describe('ekleme grupları', () => {
  it('her grupta o kategoriden en az bir tür var', () => {
    for (const group of ADD_GROUPS) {
      const found = ASSET_TYPES.some((t) => t.category === group.category);
      expect(found, `${group.id} grubu boş`).toBe(true);
    }
  });

  it('her kategorinin ikonu ve tonu tanımlı', () => {
    // Eksik bir kategori arayüzde undefined ikon demek: boş kutu çıkar.
    for (const type of ASSET_TYPES) {
      expect(CATEGORY_ICON[type.category], `${type.category} ikonsuz`).toBeTruthy();
      expect(CATEGORY_TONE[type.category], `${type.category} tonsuz`).toBeTruthy();
    }
  });

  it('kripto grubu var — bir zamanlar eklenebilir türü yoktu', () => {
    const crypto = ADD_GROUPS.find((g) => g.id === 'crypto');
    expect(crypto).toBeDefined();
    expect(ASSET_TYPES.some((t) => t.category === 'crypto')).toBe(true);
  });
});

describe('normalizeTr', () => {
  it('Türkçe karakterleri arama için sadeleştirir', () => {
    expect(normalizeTr('Çeyrek')).toBe(normalizeTr('ceyrek'));
    expect(normalizeTr('GÜMÜŞ')).toBe(normalizeTr('gumus'));
    expect(normalizeTr('İstanbul')).toBe(normalizeTr('istanbul'));
    expect(normalizeTr('Ağırlık')).toBe(normalizeTr('agirlik'));
  });
});
