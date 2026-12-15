import { describe, expect, it } from 'vitest';

import {
  draftHasAnything,
  parseLooseNumber,
  parseMoney,
  parsePurchaseText,
  parseTurkishNumberWords,
} from '@/services/SmartAddParser';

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

describe('gerçek e-arşiv fatura (elektronik mağazası)', () => {
  /**
   * Bir kullanıcının gerçek faturasından, kişisel bilgiler çıkarılarak.
   * Okuyucu sütunları ayrı bloklar hâlinde verir; aşağıdaki sıra o yüzden
   * "etiketler alt alta, rakamlar alt alta".
   */
  const INVOICE = [
    'Media Markt Bodrum Midtown',
    'Avm',
    'MEDİA MARKT TURKEY TİCARET LİMİTED',
    'ŞİRKETİ',
    'Ortakentyahşi Mh. Cumhuriyet Cd. No:6/1/1',
    'Bodrum/Muğla',
    '6130636884',
    'Mersis No: 0613063688400256',
    'Ticaret Sicil No: 616001',
    'e-Arşiv Fatura',
    'AD SOYAD',
    'TCKN/VKN: 11111111111',
    'Türkiye',
    'Tarih:',
    'Saat:',
    '24. 07. 2026',
    '18:24:28',
    'Fatura No:',
    'ETTN:',
    'EP22026000002094',
    '84de882b-ecaf-41da-b89a-b6a234061b19',
    'Fatura Tipi:',
    'SATIS',
    'Sistem No:',
    'Kasiyer:',
    '50970',
    '20510',
    'Çekmece: 3',
    'Kasa No:',
    'Mağaza:',
    '202',
    'T076',
    '40200940.1249246 AKILLI TELEFONLAR (APPLE)',
    'APPLE.MFYN4TU/A IPHONE 17 PRO MAX 256GB C',
    'Seri No: 351459293249945',
    '% 20',
    '127.999,00',
    '40200940.1244641 EKRAN KORUMA AKILLI TELEFON',
    'ARTI HIZMETLER.3D FULL COVER EKRAN KORUYUCU (2 YIL',
    '% 20',
    '2.699,00',
    'KDV Toplam:',
    'Toplam:',
    '21.783,00',
    '130.698,00',
    '130.698,00',
    'Diğer: Vadeli Satış',
    'KDV Oranı',
    '% 20',
    'KDV Tutarı',
    '21.782,99',
    'Net Mal Değeri:',
    '108.915,00',
    'YALNIZ Yüzotuzbinaltıyüzdoksansekiz TL',
    '9819001014226402 Club Kartı bu alışveriş için kullanıldı.',
    'İrsaliye yerine geçer. E-Arşiv izni kapsamında elektronik olarak iletilmiştir.',
    'Garanti Bankası Bakırköy Kurumsal Şube IBAN:TR85 0006 2000 3820 0006 2958 79',
    'Media Markt Merkez Adresi : Yeşilce Mah. Eski Büyükdere Cad. No : 65 34418 Kağıthane / İstanbul',
    'İADE BÖLÜMÜ',
    'Ürün Kodu',
    'Cinsi',
    'Adet',
    'Birim Fiyat',
    'Tutar',
  ];
  const draft = parsePurchaseText(INVOICE, new Date('2026-12-15T12:00:00.000Z'));

  it('adresteki "Cumhuriyet Cd." yüzünden Cumhuriyet altını demez', () => {
    expect(draft.typeId).toBe('manual_electronics');
  });

  it('grup başlığını değil ürün satırını ad yapar, stok kodunu atar', () => {
    expect(draft.name).toBe('IPHONE 17 PRO MAX 256GB C');
  });

  it('boşluklu yazılmış tarihi okur', () => {
    expect(draft.dateText).toBe('24.07.2026');
  });

  it('KDV toplamını fatura toplamı sanmaz; koruyucuyu telefonun fiyatına katmaz', () => {
    expect(draft.totalCost).toBe(127_999);
    expect(draft.notes.join(' ')).toContain('130.698');
  });

  it('sağdaki rakam sütunu tek blok okunsa da toplamı bulur (telefonda böyle geldi)', () => {
    const block = ['127.999,00', '2.699,00', '21.783,00', '130.698,00', '130.698,00'];
    const without = INVOICE.filter((line) => !block.includes(line));
    const at = without.indexOf('Toplam:') + 1;
    const merged = [...without.slice(0, at), ...block, ...without.slice(at)];
    const same = parsePurchaseText(merged, new Date('2026-12-15T12:00:00.000Z'));
    expect(same.totalCost).toBe(127_999);
    expect(same.notes.join(' ')).toContain('130.698');
  });

  it('rakamlar en sona, etiketlerden kopuk düşse de toplamı bulur', () => {
    const block = ['127.999,00', '2.699,00', '21.783,00', '130.698,00', '130.698,00'];
    const shuffled = [...INVOICE.filter((line) => !block.includes(line)), ...block.reverse()];
    const same = parsePurchaseText(shuffled, new Date('2026-12-15T12:00:00.000Z'));
    expect(same.totalCost).toBe(127_999);
  });

  it('rakamlar etiketlerin yanında okunsa da aynı sonucu verir', () => {
    const inline = INVOICE.join('\n')
      .replace('KDV Toplam:\nToplam:\n21.783,00\n130.698,00', 'KDV Toplam: 21.783,00\nToplam: 130.698,00')
      .replace('Tarih:\nSaat:\n24. 07. 2026\n18:24:28', 'Tarih: 24. 07. 2026\nSaat: 18:24:28');
    const same = parsePurchaseText(inline, new Date('2026-12-15T12:00:00.000Z'));
    expect(same.totalCost).toBe(127_999);
    expect(same.dateText).toBe('24.07.2026');
    expect(same.typeId).toBe('manual_electronics');
  });
});

describe('yanlış alarm vermez', () => {
  const NOW2 = new Date('2026-12-15T12:00:00.000Z');

  it('adres ve isimden altın çıkarmaz', () => {
    const draft = parsePurchaseText(
      ['Reşat Nuri Cd. No:4', 'Cumhuriyet Mah.', 'Çeyrek ekmek döner', 'TOPLAM 250,00 TL', 'Fiş No: 12'],
      NOW2,
    );
    expect(draft.typeId).toBeNull();
    expect(draft.quantityUnit).toBeNull();
  });

  it('mağaza fişindeki "sol" kelimesinden Solana çıkarmaz', () => {
    const draft = parsePurchaseText(
      ['SPOR MAĞAZASI', 'Fiş No: 88', '2 SOL AYAK TABANLIK', 'KDV %10', 'TOPLAM 480,00 TL'],
      NOW2,
    );
    expect(draft.typeId).toBeNull();
  });

  it('"alışveriş" ve "Kurumsal" kelimelerinden döviz alımı çıkarmaz', () => {
    const draft = parsePurchaseText(
      ['Alışverişiniz için teşekkürler', 'Kurumsal Şube', 'Garanti bedeli 20 USD', 'Toplam 1.500,00 TL'],
      NOW2,
    );
    expect(draft.typeId).toBeNull();
    expect(draft.totalCost).toBe(1500);
  });

  it('resmî e-fatura düzeninde matrahı değil ödenecek tutarı alır', () => {
    const draft = parsePurchaseText(
      [
        'e-Fatura',
        'DELL LAPTOP 15 3520',
        'Mal Hizmet Toplam Tutarı 50.000,00 TL',
        'Hesaplanan KDV(%20) 10.000,00 TL',
        'Vergiler Dahil Toplam Tutar 60.000,00 TL',
        'Ödenecek Tutar 60.000,00 TL',
      ],
      NOW2,
    );
    expect(draft.totalCost).toBe(60_000);
  });

  it('tek kalemli faturada KDV ile matrahı iki kalem sanmaz', () => {
    const draft = parsePurchaseText(
      ['e-Arşiv Fatura', 'LAPTOP XYZ 15', '60.000,00', 'KDV Toplam:', 'Toplam:', '10.000,00', '60.000,00', 'Net Mal Değeri:', '50.000,00'],
      NOW2,
    );
    expect(draft.totalCost).toBe(60_000);
    expect(draft.notes.join(' ')).not.toContain('kalem');
  });
});

describe('para tutarı: kuruş en fazla iki hanedir', () => {
  it.each([
    ['127.999,00', 127_999],
    ['127.999.00', 127_999], // virgül nokta okunmuş
    ['127.99900', 127_999], // virgül kaçmış
    ['127,999.00', 127_999], // İngilizce yazım
    ['127,999,00', 127_999], // nokta virgül okunmuş
    ['127999,00', 127_999], // binlik noktası kaçmış
    ['127.999', 127_999],
    ['127,999', 127_999],
    ['1.250.000', 1_250_000],
    ['1.250.000,50', 1_250_000.5],
    ['2.699,00', 2699],
    ['2.69900', 2699],
    ['49,90', 49.9],
    ['49.90', 49.9],
    ['12,5', 12.5],
    ['999', 999],
    ['*54.999,00', 54_999],
    ['₺1.299,90', 1299.9],
  ])('%s → %d', (text, expected) => {
    expect(parseMoney(text)).toBe(expected);
  });

  it('127.999 ₺ hiçbir yazımda 127 lira 999 kuruş olmaz', () => {
    for (const spelled of ['127.999,00', '127.999.00', '127.99900', '127.999', '127. 999, 00', '127.999 TL']) {
      const draft = parsePurchaseText(['IPHONE 17 PRO MAX', `Toplam: ${spelled}`], new Date('2026-12-15'));
      expect(draft.totalCost, spelled).toBe(127_999);
    }
  });
});

describe('yazıyla tutar', () => {
  it.each([
    ['Yüzotuzbinaltıyüzdoksansekiz', 130_698],
    ['Yüz', 100],
    ['Bin', 1000],
    ['Binbeşyüz', 1500],
    ['Elli Dört Bin Dokuz Yüz Doksan Dokuz', 54_999],
    ['Bir Milyon İki Yüz Elli Bin', 1_250_000],
    ['İKİBİNALTIYÜZDOKSANDOKUZ', 2699],
    ['Altmışaltı', 66],
    ['Onbir', 11],
  ])('%s → %d', (text, expected) => {
    expect(parseTurkishNumberWords(text)).toBe(expected);
  });

  it('sayı olmayan yazıdan sayı çıkarmaz', () => {
    expect(parseTurkishNumberWords('Teşekkür ederiz')).toBeNull();
    expect(parseTurkishNumberWords('')).toBeNull();
  });

  it('rakamlar bozuk okunsa da yazıyla tutar toplamı verir', () => {
    const draft = parsePurchaseText(
      ['LAPTOP ABC 15', 'Toplam: 6O.OOO,OO', 'YALNIZ Altmışbin TL Sıfır Kr'],
      new Date('2026-12-15'),
    );
    expect(draft.totalCost).toBe(60_000);
  });

  it('kuruşu da okur', () => {
    const draft = parsePurchaseText(
      ['KULAKLIK XYZ', 'Yalnız: Binikiyüzdoksandokuz TL Doksan Kr'],
      new Date('2026-12-15'),
    );
    expect(draft.totalCost).toBe(1299.9);
  });
});

describe('"YALNIZ … TL" yazmayan faturada da sağlam', () => {
  const NOW3 = new Date('2026-12-15T12:00:00.000Z');
  /** Aynı fatura, yazıyla tutar satırı YOK; tutarlar parametreyle yazılıyor. */
  const invoice = (spell: (amount: string) => string, layout: 'column' | 'inline' = 'column') => {
    const [phone, guard, vat, total, vat2, net] = [
      '127.999,00', '2.699,00', '21.783,00', '130.698,00', '21.782,99', '108.915,00',
    ].map(spell);
    const head = [
      'e-Arşiv Fatura',
      'Ortakentyahşi Mh. Cumhuriyet Cd. No:6/1/1',
      'Tarih:',
      'Saat:',
      '24. 07. 2026',
      '18:24:28',
      '40200940.1249246 AKILLI TELEFONLAR (APPLE)',
      'APPLE.MFYN4TU/A IPHONE 17 PRO MAX 256GB C',
      'Seri No: 351459293249945',
      '40200940.1244641 EKRAN KORUMA AKILLI TELEFON',
    ];
    const tail = ['Diğer: Vadeli Satış', 'KDV Oranı', '% 20', 'KDV Tutarı', vat2, 'Net Mal Değeri:', net];
    return layout === 'column'
      ? [...head, '% 20', '% 20', 'KDV Toplam:', 'Toplam:', phone, guard, vat, total, total, ...tail]
      : [...head, `% 20 ${phone}`, `% 20 ${guard}`, `KDV Toplam: ${vat}`, `Toplam: ${total}`, total, ...tail];
  };

  const SPELLINGS: [string, (amount: string) => string][] = [
    ['olduğu gibi', (a) => a],
    ['virgül nokta okunmuş (127.999.00)', (a) => a.replace(',', '.')],
    ['virgül kaçmış (127.99900)', (a) => a.replace(',', '')],
    ['araya boşluk girmiş (127. 999, 00)', (a) => a.replace(/\./g, '. ').replace(',', ', ')],
    ['kuruş düşmüş (127.999)', (a) => (a.endsWith(',00') ? a.slice(0, -3) : a)],
    ['İngilizce yazım (127,999.00)', (a) => a.replace(/\./g, '#').replace(',', '.').replace(/#/g, ',')],
    ['sonuna TL eklenmiş', (a) => `${a} TL`],
  ];

  for (const layout of ['column', 'inline'] as const) {
    for (const [label, spell] of SPELLINGS) {
      it(`${layout === 'column' ? 'sütun' : 'satır'} düzeni, ${label}`, () => {
        const draft = parsePurchaseText(invoice(spell, layout), NOW3);
        expect(draft.typeId).toBe('manual_electronics');
        expect(draft.dateText).toBe('24.07.2026');
        expect(draft.totalCost).toBe(127_999);
        expect(draft.notes.join(' ')).toContain('130.698');
      });
    }
  }

  it('toplam satırı hiç okunamasa da matrah + KDV toplamı verir', () => {
    const lines = invoice((a) => a).filter((line) => line !== '130.698,00' && line !== 'Toplam:');
    const draft = parsePurchaseText(lines, NOW3);
    expect(draft.totalCost).toBe(127_999);
    expect(draft.notes.join(' ')).toContain('130.698');
  });

  it('tek kalemli, kuruşsuz, etiketsiz sipariş ekranında tek rakamı alır', () => {
    const draft = parsePurchaseText(['iPhone 17 Pro Max 256GB', 'Siparişiniz alındı', '127.999'], NOW3);
    expect(draft.totalCost).toBe(127_999);
  });

  it('kuruşsuz birden fazla rakam varsa ve sağlaması yoksa uydurmaz', () => {
    const draft = parsePurchaseText(['iPhone 17 Pro Max 256GB', '127.999', '99.999', '3.500'], NOW3);
    expect(draft.totalCost).toBeNull();
  });
});

describe('bulanık görsel: okuyucunun emülatörde verdiği ham çıktı', () => {
  /**
   * Aynı faturanın sıkıştırılmış, küçültülmüş hâlinden. Rakamlar harfe
   * dönmüş ("I27.999,o"), virgüller kaçmış ("21.78300"), tarih "24.07, 2026"
   * olmuş, bloklar karışık sırada gelmiş, yazıyla tutar satırı yok.
   */
  const BLURRY = `MediaMarkt
Media Markt Bodrum Midtown
Avm
MEDİA MARKT TURKEY TÍCARET LIMİTED
şİRKETİ
Media Markt Bodrum Midtown Avm
Ortakentyahşi Mh. Cumhuriyet Cd. No-6/1/1
Bodrum/Muğla
6130636884
Mersis No: 0613063688400256
Ticaret Sicil No: 616001
Fatura No:
ETTN:
Fatura Tipi:
Sistem No
Kasiyer:
02000
EP22026000002094
Diğer: Vadeli Satiş
84de882bcaf4lda-bs9a-b61234061b19
KDV Orant
SATIS
40200940.1249246 AKILLI TELEFONLAR (APPLE)
Net Mal Değeri
50970
APPLE MFYN4TUIA IPHONE 17 PRO MAX 256GB C
Seri No: 3S1459293249945
20510
YO2861 EKKAN KORUMA AKILITELBPON
AKTI HIZMETLER 3D FULL COVER EKRAN KORUYUCU 2YIL
Çekmece 3
KDV Ttarn
9819001014226402 Club Kartı bu alkgverig için kullanıids.
21.78299
Urün Kodu
10891500
Irsaliye yerine geçer. E-Arşiv izni kapsamunda clektroaik olarak iletilmiştir.
Garanti Bankası Bakırikoy Kurumsal Şube IBAN:TRSS 0006 2000 3820 0006 2958 79
e-Arşiv Fatura
Media Markt Merkez Adresi : Yeşilce Mah. Exki Büyükdere Cad. No : 65 34418 Kağıthane / İstanbal
Cins
İADE BÖLÜMÜ
Adet
KDV Toplam:
Birim Fiyat
Toplam:
TCKNVKN: 11|lH!
Tarib
Kasa No:
Mağaza:
20
DENEME
KULLANICI
20
1234 12-
-bodrumMU
Thekie
24.07, 2026
18:24-28
202
T076
I27.999,o
Tutar
2.699,00
21.78300
130.698,0o
130.698,.00`;
  const draft = parsePurchaseText(BLURRY, new Date('2026-12-15T12:00:00.000Z'));

  it('türü bulur', () => expect(draft.typeId).toBe('manual_electronics'));
  it('adı stok kodundan ayırır', () => expect(draft.name).toBe('IPHONE 17 PRO MAX 256GB C'));
  it('tarihi okur', () => expect(draft.dateText).toBe('24.07.2026'));
  it('telefonun fiyatını bulur', () => {
    expect(draft.totalCost).toBe(127_999);
    expect(draft.notes.join(' ')).toContain('130.698');
  });
});

describe('rakama karışan harfler', () => {
  const NOW4 = new Date('2026-12-15T12:00:00.000Z');
  it.each([
    ['Toplam: I27.999,oo', 127_999],
    ['Toplam: l.25O,OO TL', 1250],
    ['TOPLAM *S4.999,00', 54_999],
    ['Toplam: 130.698,.00', 130_698],
    ['Toplam: 2.69B,00', 2698],
  ])('%s', (line, expected) => {
    expect(parsePurchaseText(['LAPTOP ABC', line], NOW4).totalCost).toBe(expected);
  });

  it('ürün adındaki harfleri rakama çevirmez', () => {
    const draft = parsePurchaseText(['Samsung Galaxy S25 256 GB', 'Toplam: 45.000,00 TL'], NOW4);
    expect(draft.name).toBe('Samsung Galaxy S25 256 GB');
  });

  it('"2O26" yazılmış yılı okur', () => {
    const draft = parsePurchaseText(['LAPTOP ABC', 'Tarih: I5.03.2O26', 'Toplam: 45.000,00 TL'], NOW4);
    expect(draft.dateText).toBe('15.03.2026');
  });
});

