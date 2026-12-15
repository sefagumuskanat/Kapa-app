import { describe, expect, it } from 'vitest';

import { draftHasAnything, parseLooseNumber, parsePurchaseText } from '@/services/SmartAddParser';

/**
 * Akıllı ürün ekleme.
 *
 * Girdi bir görselden okunmuş yazıdır; buradaki metinler gerçek ekranların
 * ve fişlerin düzenini taklit ediyor (yazı okuyucunun sütunları ayrı
 * satırlara bölmesi dahil). Değişmez olan iki söz: bulamadığını uydurmaz,
 * yanlış rakamı "toplam" diye sunmaz. İkisi de kullanıcının kâr/zararını
 * sessizce bozardı.
 */

const NOW = new Date('2026-12-15T10:00:00.000Z');

describe('sayı okuma', () => {
  it('Türkçe ve İngilizce yazımı ayırır', () => {
    expect(parseLooseNumber('1.250,00')).toBe(1250);
    expect(parseLooseNumber('1,250.00')).toBe(1250);
    expect(parseLooseNumber('54.999,90')).toBe(54999.9);
    expect(parseLooseNumber('3.450.000')).toBe(3_450_000);
    expect(parseLooseNumber('43.125')).toBe(43_125);
    expect(parseLooseNumber('12,5')).toBe(12.5);
  });

  it('küsuratlı kripto miktarını binlik sanmaz', () => {
    expect(parseLooseNumber('0,0125')).toBe(0.0125);
    expect(parseLooseNumber('0.0125')).toBe(0.0125);
    expect(parseLooseNumber('0,125')).toBe(0.125);
  });

  it('çevresindeki işaretleri atar', () => {
    expect(parseLooseNumber('*1.250,00')).toBe(1250);
    expect(parseLooseNumber('₺ 99,90')).toBe(99.9);
    expect(parseLooseNumber('yok')).toBeNull();
  });
});

describe('kripto alım ekranı', () => {
  const ekran = [
    'İşlem Detayı',
    'BTC/TRY',
    'Alış · Gerçekleşti',
    'Tarih 2026-12-14 21:03:11',
    'Fiyat 3.450.000 TRY',
    'Miktar 0,0125 BTC',
    'Toplam 43.125 TRY',
    'Komisyon 43,13 TRY',
  ];

  it('coini, miktarı, tarihi ve ödeneni bulur', () => {
    const draft = parsePurchaseText(ekran, NOW);
    expect(draft.typeId).toBe('crypto_btc');
    expect(draft.quantity).toBe(0.0125);
    expect(draft.quantityUnit).toBe('miktar');
    expect(draft.dateText).toBe('14.12.2026');
    expect(draft.totalCost).toBe(43_125);
  });

  it('birim fiyatı ödenen sanmaz — etiket olmasa da', () => {
    // "Toplam" kelimesi okunamamış olsun: en büyük rakam (fiyat) alınmamalı.
    const draft = parsePurchaseText(
      ['ETH/TRY', '14.12.2026', '165.000 TRY', '0,5 ETH', '82.500 TRY'],
      NOW,
    );
    expect(draft.typeId).toBe('crypto_eth');
    expect(draft.quantity).toBe(0.5);
    expect(draft.totalCost).toBe(82_500);
  });

  it('hangi rakamın ödenen olduğu belli değilse tahmin etmez', () => {
    const draft = parsePurchaseText(['SOL/TRY', '7.000 TRY', '9.000 TRY', '3 SOL'], NOW);
    expect(draft.typeId).toBe('crypto_sol');
    expect(draft.totalCost).toBeNull();
    expect(draft.notes.join(' ')).toContain('bulamadık');
  });

  it('USDT ile alındıysa tutarı liraya çevirmeye kalkmaz', () => {
    const draft = parsePurchaseText(
      ['BTC/USDT', 'Buy', '2026-12-01 10:00', 'Price 98,500.00 USDT', 'Amount 0.01 BTC', 'Total 985.00 USDT'],
      NOW,
    );
    expect(draft.typeId).toBe('crypto_btc');
    expect(draft.quantity).toBe(0.01);
    expect(draft.totalCost).toBeNull();
    expect(draft.notes.join(' ')).toContain('USDT cinsinden');
  });

  it('kur satırındaki "1 BTC"yi miktar sanmaz', () => {
    const draft = parsePurchaseText(
      ['Bitcoin aldın', '1 BTC = 3.450.000 TRY', 'Alınan miktar 0,002 BTC', 'Ödenen tutar 6.900 TRY', '10 Aralık 2026'],
      NOW,
    );
    expect(draft.quantity).toBe(0.002);
    expect(draft.totalCost).toBe(6_900);
    expect(draft.dateText).toBe('10.12.2026');
  });
});

describe('döviz ve altın', () => {
  it('döviz alımını okur', () => {
    const draft = parsePurchaseText(
      ['Döviz Alış İşlemi', '12.12.2026 14:22', 'Alınan tutar 1.000 USD', 'Kur 43,25', 'Ödenen tutar 43.250,00 TL'],
      NOW,
    );
    expect(draft.typeId).toBe('fx_usd');
    expect(draft.quantity).toBe(1000);
    expect(draft.totalCost).toBe(43_250);
  });

  it('fiyatı dolar yazan bir faturayı döviz alımı sanmaz', () => {
    const draft = parsePurchaseText(['Logitech Klavye', 'Fiyat 99 USD', 'Toplam 4.300,00 TL'], NOW);
    expect(draft.typeId).not.toBe('fx_usd');
  });

  it('kuyumcu fişinden gram altını okur', () => {
    const draft = parsePurchaseText(
      ['ÖZ KUYUMCULUK', 'Tarih: 15/11/2026', '10 gr 24 ayar gram altın', 'TOPLAM', '*50.000,00'],
      NOW,
    );
    expect(draft.typeId).toBe('gold_gram');
    expect(draft.quantity).toBe(10);
    expect(draft.quantityUnit).toBe('gram');
    expect(draft.totalCost).toBe(50_000);
    expect(draft.dateText).toBe('15.11.2026');
  });

  it('çeyrek altını adetle okur', () => {
    const draft = parsePurchaseText(['3 adet çeyrek altın', 'Toplam 28.500 TL', '01.12.2026'], NOW);
    expect(draft.typeId).toBe('gold_ceyrek');
    expect(draft.quantity).toBe(3);
    expect(draft.quantityUnit).toBe('adet');
  });
});

describe('mağaza fişi ve sipariş ekranı', () => {
  it('yazarkasa fişinden ürünü, toplamı ve tarihi bulur', () => {
    const draft = parsePurchaseText(
      [
        'TEKNO MARKET A.Ş.',
        'BAĞDAT CAD. NO:12 KADIKÖY',
        'TARİH: 14.12.2026  SAAT: 16:42',
        'FİŞ NO: 0042',
        'IPHONE 15 128GB SIYAH    %20   *54.999,00',
        'TOPKDV   *9.166,50',
        'TOPLAM   *54.999,00',
        'KREDİ KARTI   *54.999,00',
      ],
      NOW,
    );
    expect(draft.typeId).toBe('manual_electronics');
    expect(draft.name).toBe('IPHONE 15 128GB SIYAH');
    expect(draft.totalCost).toBe(54_999);
    expect(draft.dateText).toBe('14.12.2026');
  });

  it('toplam ile rakamı ayrı satırlara düşse de bulur', () => {
    // Yazı okuyucu sol sütunu (etiketler) ve sağ sütunu (rakamlar) ayrı verir.
    const draft = parsePurchaseText(
      ['Samsung Galaxy S25 256 GB', 'Ara Toplam', '45.000,00 TL', 'Kargo', '49,90 TL', 'Genel Toplam', '45.049,90 TL'],
      NOW,
    );
    expect(draft.totalCost).toBe(45_049.9);
  });

  it('verilen nakdi toplam sanmaz', () => {
    const draft = parsePurchaseText(
      ['Koltuk Takımı', 'TOPLAM *18.500,00', 'NAKİT *20.000,00', 'PARA ÜSTÜ *1.500,00'],
      NOW,
    );
    expect(draft.totalCost).toBe(18_500);
    expect(draft.typeId).toBe('manual_furniture');
  });

  it('sipariş ekranında sipariş tarihini alır, teslimat tarihini değil', () => {
    const draft = parsePurchaseText(
      [
        'Sipariş Detayı',
        'Sipariş Tarihi: 10 Aralık 2026',
        'Teslim edildi: 13 Aralık 2026',
        'Sony WH-1000XM5 Kablosuz Kulaklık Siyah',
        '1 adet',
        'Ödenen Tutar: 12.499,00 TL',
      ],
      NOW,
    );
    expect(draft.dateText).toBe('10.12.2026');
    expect(draft.typeId).toBe('manual_electronics');
    expect(draft.name).toContain('Sony WH-1000XM5');
    expect(draft.totalCost).toBe(12_499);
  });

  it('"Saat: 16:42" yazan fişi saat alışverişi sanmaz', () => {
    const draft = parsePurchaseText(['MARKET', 'Tarih 14.12.2026 Saat: 16:42', 'Kredi Kartı', 'TOPLAM *250,00'], NOW);
    expect(draft.typeId).toBeNull();
    expect(draft.totalCost).toBe(250);
  });

  it('türü çıkaramadığında adı tahmin eder ve tahmin olduğunu söyler', () => {
    const draft = parsePurchaseText(
      ['Siparişin alındı', 'Weber Spirit II E-310 Gazlı Mangal', 'Toplam: 32.000 TL', '05.12.2026'],
      NOW,
    );
    expect(draft.typeId).toBeNull();
    expect(draft.name).toBe('Weber Spirit II E-310 Gazlı Mangal');
    expect(draft.notes.join(' ')).toContain('tahmin');
    expect(draft.totalCost).toBe(32_000);
  });

  it('iki haneli yılı okur, ileri tarihi (son iade günü) almaz', () => {
    const draft = parsePurchaseText(['14.12.26 11:05', 'Son iade tarihi: 14.01.2027', 'Bisiklet 28 jant', 'TOPLAM 9.750,00'], NOW);
    expect(draft.dateText).toBe('14.12.2026');
    expect(draft.typeId).toBe('manual_bicycle');
  });
});

describe('uydurmama sözü', () => {
  it('boş metinde her şey null', () => {
    const draft = parsePurchaseText('   \n  ', NOW);
    expect(draft).toMatchObject({ typeId: null, name: null, quantity: null, totalCost: null, dateText: null });
    expect(draft.notes.length).toBeGreaterThan(0);
    expect(draft.name).toBeNull();
  });

  it('alışverişle ilgisiz yazıdan alım üretmez', () => {
    const draft = parsePurchaseText(['Merhaba, yarın görüşelim mi?', 'Tamam olur.'], NOW);
    expect(draft.typeId).toBeNull();
    expect(draft.totalCost).toBeNull();
    expect(draft.dateText).toBeNull();
    expect(draft.name).toBeNull();
    expect(draftHasAnything(draft)).toBe(false);
  });

  it('tarih yoksa bugünü yazmaz', () => {
    const draft = parsePurchaseText(['Çeyrek altın', 'Toplam 9.500 TL'], NOW);
    expect(draft.dateText).toBeNull();
    expect(draft.notes.join(' ')).toContain('tarihini bulamadık');
  });

  it('boş taslak "bir şey buldum" demez', () => {
    expect(draftHasAnything(parsePurchaseText('', NOW))).toBe(false);
    expect(draftHasAnything(parsePurchaseText('Toplam 100 TL', NOW))).toBe(true);
  });
});
