import { localStore, STORAGE_KEYS } from '@/data/storage';
import { Currency, MetalKind, ValuationSource } from '@/types';

/**
 * PriceFeedService — altın/gümüş, döviz ve kripto fiyatları.
 *
 * ──────────────────────────────────────────────────────────────────────
 * KAYNAK ZİNCİRİ
 *
 * Tek bir servise bağlanmıyoruz. Bunun bir sebebi var: bu dosyada eskiden
 * `kapalicarsi.apiluna.org` yazıyordu ve o servis kapandı (artık bağlantı
 * bile kurulmuyor). Küçük üçüncü taraf fiyat API'leri kayboluyor; uygulamanın
 * çekirdek işlevi tek bir tanesine bağlı olamaz.
 *
 *   Altın / gümüş  : Truncgil  → Gramhane → demo tablo
 *   Ziynet sikkeler: Truncgil  → Gramhane → gram aritmetiği
 *     └ eski/yeni tarihli sikkelerde sıra TERS: Gramhane → Truncgil.
 *       Sebebi getZiynet'te yazıyor: o soruyu yalnızca Gramhane cevaplıyor.
 *   Döviz          : Truncgil  → Gramhane → TCMB resmî → demo tablo
 *   Kripto         : CoinGecko → demo tablo
 *
 * Birinci sıra neden Truncgil: Gramhane v1 1 Şubat 2027'de kapanıyor ve v2
 * anahtarı alan adına bağlı. Telefon Referer/Origin göndermediği için alan
 * adına kilitli anahtar uygulamada çalışmayabilir — yani Gramhane'nin
 * modeli web siteleri için. Anahtara bağlı olmayan kaynağı öne aldık.
 *
 * Her katman patlarsa bir sonrakine düşer, en sonda demo tablo var; yani
 * uygulama her koşulda rakam gösterir. Verinin canlı olup olmadığı
 * `isLive` ile taşınır ve ekranda yazar — sahte canlılık iddiası yok.
 *
 * ──────────────────────────────────────────────────────────────────────
 * UÇLAR (14 Aralık 2026'da bu ortamdan canlı doğrulandı)
 *
 *  - Gramhane  https://api.gramhane.com/v1/prices.json
 *      Anahtarsız, CORS açık. Gram altın, gram gümüş, ons, USD/EUR/GBP/CHF
 *      ve ziynet kalemleri (çeyrek/yarım/tam/ata, eski-yeni tarih ayrı) tek
 *      yanıtta geliyor. USD değeri TCMB'ninkiyle örtüşüyor.
 *      ⚠ v1, 1 Şubat 2027'de kapanacağını kendi yanıtında duyuruyor ve o
 *      tarihten sonra HTTP 410 dönecek. v2 de ücretsiz ama anahtar istiyor:
 *      EXPO_PUBLIC_GRAMHANE_KEY doluysa /v2/prices.json?key=… çağrılır.
 *      Yanıtın yapısı değişmiyor, yalnızca adres ve anahtar ekleniyor.
 *      Anahtar girilmezse v1 denenir; o da kapanınca zincir TCMB ve demo
 *      tabloya düşer, uygulama çökmez.
 *      Hata kodları: 401 anahtar yok, 403 anahtar geçersiz ya da kayıtlı
 *      olmadığı yerden çağrılmış, 429 kota aşıldı (Retry-After saniye verir).
 *
 *  - Truncgil  https://finans.truncgil.com/v4/today.json
 *      Anahtarsız, CORS açık, gzip. 87 kalem: döviz + gram has/gram altın +
 *      gümüş + bütün ziynet sikkeleri. Gramhane'de olmayan reşat, hamit,
 *      beşli ve gremse burada var. Gramhane düşerse ya da v2 anahtarı
 *      alınamazsa altın bu sayede canlı kalır.
 *      ⚠ Aynı kalemde iki sağlayıcı farklı rakam verebiliyor: çeyrek alışı
 *      Truncgil'de 9.854 ₺, Gramhane'de 9.480 ₺ ölçüldü (%4). Truncgil
 *      erime değerine yakın piyasa referansı, Gramhane kuyumcu alışı veriyor.
 *      Bu yüzden Gramhane birinci, Truncgil yedek; etiket hangisi olduğunu yazar.
 *
 *  - TCMB      https://www.tcmb.gov.tr/kurlar/today.xml
 *      Resmî, anahtarsız. Günde bir yayınlanır, canlı değildir.
 *      ⚠ CORS BAŞLIĞI YOK: tarayıcıdan (web sürümü) çağrılamaz, telefonda
 *      çalışır. Bu yüzden birincil değil, yalnızca dövizde yedek.
 *
 *  - CoinGecko https://api.coingecko.com/api/v3/simple/price
 *      Anahtarsız, CORS açık, dakikada ~50 çağrı.
 * ──────────────────────────────────────────────────────────────────────
 */

export type QuoteKind = 'fx' | 'crypto';

export interface PriceQuote {
  /** 1 birimin TL karşılığı (1 gram saf altın, 1 USD, 1 BTC…). */
  unitPrice: number;
  currency: Currency;
  source: ValuationSource;
  isLive: boolean;
  /**
   * Canlı değilse fiyat nereden geldi:
   *  - 'last-known': bu telefonun daha önce canlı olarak aldığı son fiyat
   *  - 'reference' : uygulamayla birlikte gelen sabit tablo
   * Canlı fiyatta boş kalır.
   */
  freshness?: 'last-known' | 'reference';
}

/** Son bilinen fiyatın saklanan hâli. */
export interface StoredQuote {
  unitPrice: number;
  /** Fiyatı veren kaynağın adı ("Piyasa fiyatı (Truncgil)" gibi). */
  label: string;
  /** Fiyatın canlı olarak alındığı an, ISO-8601. */
  timestamp: string;
}

/** Son bilinen fiyatların kalıcı deposu; testte bellekle değiştirilir. */
export interface QuoteMemory {
  load(): Promise<Record<string, StoredQuote>>;
  save(all: Record<string, StoredQuote>): Promise<void>;
}

const diskQuoteMemory: QuoteMemory = {
  load: () => localStore.read<Record<string, StoredQuote>>(STORAGE_KEYS.priceCache, {}),
  save: (all) => localStore.write(STORAGE_KEYS.priceCache, all),
};

export interface IPriceFeed {
  /** 1 gram saf madenin TL fiyatı. */
  getMetalGram(metal: MetalKind): Promise<PriceQuote>;
  /** 1 birim dövizin/kriptonun TL fiyatı. */
  getQuote(kind: QuoteKind, symbol: string): Promise<PriceQuote>;
  invalidate(): void;
}

/** Canlı uçları kapatmak için tek anahtar (hata ayıklarken işe yarar). */
export const USE_LIVE_FEED = true;

/**
 * Gramhane v2 anahtarı.
 *
 * NASIL ALINIR (bir defalık, ücretsiz, onay beklemek yok):
 *   1. https://gramhane.com/register — hesap aç (yoksa).
 *   2. https://gramhane.com/login?don=api — giriş yap.
 *   3. Anahtar oluştururken "uygulama adı" sorulur → KAPAMETRE yaz.
 *      (Web adresi alanı web siteleri için; bizimki mobil uygulama.)
 *   4. Çıkan anahtarı proje kökündeki .env dosyasına yaz:
 *         EXPO_PUBLIC_GRAMHANE_KEY=buraya_anahtar
 *
 * Anahtar KODA GÖMÜLMÜYOR, .env'den okunuyor ve .env git'e girmiyor.
 * Expo `EXPO_PUBLIC_` ile başlayan değişkenleri derleme sırasında pakete
 * koyar; yani telefona giden uygulamanın içinde yine bulunur. Bu
 * kaçınılmaz: uygulamanın sunucusu yok (olmaması bilinçli tercih), istek
 * doğrudan telefondan çıkıyor. Sakıncası da yok — bu, halka açık bir fiyat
 * servisinin ücretsiz kota anahtarı; parola ya da kişisel veri değil.
 * Yine de .env'de tutmamızın sebebi, anahtarın depoya ve ekran
 * görüntülerine sızmaması ve gerektiğinde yeniden derlemeden önce tek
 * yerden değiştirilebilmesi.
 *
 * Boş bırakılırsa v1 kullanılır. v1 1 ŞUBAT 2027'de kapanıyor ve sonrasında
 * HTTP 410 dönüyor; o tarihten önce doldurulmazsa maden fiyatları demo
 * tabloya düşer (uygulama çökmez ama rakamlar canlı olmaz).
 *
 * Kota: dakikada 60 istek / IP, aylık sınır yok. Bizim önbelleğimiz 5
 * dakika, yani tek kullanıcı bu sınıra yaklaşamaz bile.
 */
export const GRAMHANE_API_KEY = process.env.EXPO_PUBLIC_GRAMHANE_KEY ?? '';

const CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;
const REFERENCE_TIME = '2026-12-14T21:41:00.000Z';

/**
 * Demo referans tablosu — 14 Aralık 2026'da canlı uçlardan OKUNAN gerçek
 * seviyeler. Piyasa iddiası taşımaz; canlı bağlantı kurulamadığında
 * uygulamanın saçma değil, makul rakamlar göstermesi içindir.
 *
 * Bu sayılar elle tahmin EDİLMEMELİ. İlk yazılışlarında tahminle
 * doldurulmuştu ve canlı veriyle karşılaştırınca bazıları 6 kat sapıyordu
 * (BNB 44.800 yazılmıştı, gerçeği 22.755). Güncellenecekse yine uçlardan
 * okunarak güncellenmeli.
 */
const REFERENCE_METAL_GRAM: Record<MetalKind, number> = {
  gold: 6063,
  silver: 68,
};

/** TCMB'nin 14 Aralık 2026 kurları (satış, birim başına normalize). */
const REFERENCE_FX: Record<string, number> = {
  USD: 51.2305,
  EUR: 55.1522,
  GBP: 66.1551,
  CHF: 59.3901,
  SAR: 13.6451,
  JPY: 0.3174,
  AUD: 33.3823,
  CAD: 35.6453,
  RUB: 0.6199,
  AED: 14.0265,
};

/** CoinGecko'dan 14 Aralık 2026'da okunan TL fiyatları. */
const REFERENCE_CRYPTO: Record<string, number> = {
  BTC: 2_391_544,
  ETH: 74_076,
  USDT: 51.19,
  BNB: 22_755,
  SOL: 2_920.15,
  XRP: 39.26,
  ADA: 6.18,
  DOGE: 2.41,
  AVAX: 291.58,
  TRX: 14.25,
  DOT: 27.97,
  LTC: 2_076.07,
  SHIB: 0.00016427,
  LINK: 364.84,
};

interface CacheEntry<T> {
  value: T;
  at: number;
}

function referenceSource(): ValuationSource {
  return {
    kind: 'stale-price',
    label: 'Kayıtlı eski fiyat (bağlantı yok)',
    timestamp: REFERENCE_TIME,
  };
}

/**
 * ÖLÇEK HATASI YAKALAYICISI (yalnızca döviz).
 *
 * Neden var: Truncgil'in yen kuru 14 Aralık 2026'da 0,003157 ₺ geldi; TCMB
 * aynı gün 0,3174 ₺ diyordu, yani tam 100 kat küçük. Diğer bütün kurları
 * TCMB'yle örtüşüyordu (RUB 0,6144 / 0,61986, KWD 164,98 / 166,44), yani
 * piyasa farkı değil, birim hatası. Bu sessizce geçseydi kullanıcının
 * 500.000 yeni 158.690 ₺ yerine 1.578 ₺ görünecekti.
 *
 * Tek tek "JPY'yi atla" yazmak yerine sınıfın tamamını yakalıyoruz: canlı
 * gelen kur, elimizdeki gerçek referans okumadan 25 KAT sapıyorsa bu bir
 * piyasa hareketi olamaz — birim/ölçek hatasıdır. Eşik bilerek yüksek:
 * TL'nin yıllık erimesi bu tabloyu yıllar içinde geride bırakır ama 25 katı
 * bulması yedi sekiz yıl sürer, dolayısıyla sağlam veriyi reddetme riski
 * yok. 100 ve 1000 katlık klasik birim hataları ise rahatça yakalanıyor.
 *
 * Yakalanan değer UYDURULMUYOR, yalnızca REDDEDİLİYOR: zincir bir sonraki
 * sağlayıcıya geçiyor (yen'de Gramhane, o da yoksa TCMB resmî kuru).
 * Referansı olmayan sembolde kontrol yapılmaz, o zaman da engel olmaz.
 */
function fxLooksMisscaled(symbol: string, price: number): boolean {
  const reference = REFERENCE_FX[symbol.toUpperCase()];
  if (!reference || reference <= 0 || !Number.isFinite(price) || price <= 0) return false;
  const ratio = price / reference;
  return ratio > 25 || ratio < 1 / 25;
}

function liveSource(label: string): ValuationSource {
  return { kind: 'metal-price', label, timestamp: new Date().toISOString() };
}

/* ------------------------------------------------------------------ */
/* Demo tablo — zincirin son halkası                                    */
/* ------------------------------------------------------------------ */

class MockPriceFeed implements IPriceFeed {
  async getMetalGram(metal: MetalKind): Promise<PriceQuote> {
    await delay(120);
    return {
      unitPrice: REFERENCE_METAL_GRAM[metal],
      currency: 'TRY',
      source: referenceSource(),
      isLive: false,
      freshness: 'reference',
    };
  }

  async getQuote(kind: QuoteKind, symbol: string): Promise<PriceQuote> {
    await delay(120);
    const table = kind === 'fx' ? REFERENCE_FX : REFERENCE_CRYPTO;
    const price = table[symbol];

    // Katalogda olup tabloda olmayan bir sembol, sessizce 0 ₺ olarak
    // değerlenirse kullanıcı malını yok sanır. Sessiz kalmıyoruz:
    // geliştirmede uyarıyoruz, arayüzde de "fiyat yok" diye yazıyoruz.
    if (price == null) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn(
          `[KAPA] ${kind}/${symbol} için demo referans fiyatı tanımlı değil — ` +
            'REFERENCE_FX / REFERENCE_CRYPTO tablosuna eklenmeli.',
        );
      }
      return {
        unitPrice: 0,
        currency: 'TRY',
        source: {
          kind: 'stale-price',
          label: `${symbol} için fiyat bulunamadı`,
          timestamp: REFERENCE_TIME,
        },
        isLive: false,
        freshness: 'reference',
      };
    }

    return {
      unitPrice: price,
      currency: 'TRY',
      source: referenceSource(),
      isLive: false,
      freshness: 'reference',
    };
  }

  invalidate(): void {
    /* tablo sabit, temizlenecek bir şey yok */
  }
}

/* ------------------------------------------------------------------ */
/* Gramhane                                                             */
/* ------------------------------------------------------------------ */

interface GramhanePair {
  alis: number;
  satis: number;
}

export interface GramhaneSnapshot {
  /** 'ALTIN' (gram has), 'GUMUS', 'USD', 'ONS'… */
  kurlar: Record<string, GramhanePair>;
  /** 'Çeyrek (Yeni)', 'Cumhuriyet', '22 Ayar Bilezik'… */
  ziynet: Record<string, GramhanePair>;
  fetchedAt: string;
}

function toPair(raw: unknown): GramhanePair | null {
  if (typeof raw !== 'object' || raw == null) return null;
  const row = raw as Record<string, unknown>;
  const alis = Number(row.alis);
  const satis = Number(row.satis);
  if (!Number.isFinite(alis) || alis <= 0) return null;
  return { alis, satis: Number.isFinite(satis) && satis > 0 ? satis : alis };
}

export class GramhaneClient {
  private snapshot: CacheEntry<GramhaneSnapshot> | null = null;
  private inFlight: Promise<GramhaneSnapshot | null> | null = null;

  /**
   * Tüm tabloyu tek seferde çeker ve önbelleğe alır.
   * Altın, gümüş ve dövizin hepsi aynı yanıtta geldiği için her kalem
   * ayrı ayrı istek atmamalı — eskiden öyleydi, gereksiz yere her
   * değerlemede ağa çıkıyordu.
   */
  async getSnapshot(): Promise<GramhaneSnapshot | null> {
    if (this.snapshot && Date.now() - this.snapshot.at < CACHE_TTL_MS) {
      return this.snapshot.value;
    }
    // Aynı anda gelen çağrılar tek isteği paylaşsın.
    if (this.inFlight) return this.inFlight;

    this.inFlight = this.fetchSnapshot()
      .then((value) => {
        if (value) this.snapshot = { value, at: Date.now() };
        return value;
      })
      .finally(() => {
        this.inFlight = null;
      });
    return this.inFlight;
  }

  private url(): string {
    return GRAMHANE_API_KEY
      ? `https://api.gramhane.com/v2/prices.json?key=${encodeURIComponent(GRAMHANE_API_KEY)}`
      : 'https://api.gramhane.com/v1/prices.json';
  }

  private async fetchSnapshot(): Promise<GramhaneSnapshot | null> {
    try {
      /**
       * Kendimizi tanıtıyoruz. Gramhane v2'yi anahtarlı yapma gerekçesi
       * olarak "verinin kim tarafından, ne için çekildiğinin bilinmemesi"ni
       * gösteriyor; bu başlık o isteğin karşılığı. Tarayıcıda User-Agent
       * yasaklı başlıktır, sessizce yok sayılır ve preflight tetiklemez —
       * yani web sürümünü bozmuyor, telefonda ise gidiyor. Kullanıcıya dair
       * hiçbir şey taşımıyor, yalnızca uygulamanın adını.
       */
      const data = (await fetchJson(this.url(), { 'user-agent': 'KAPAMETRE/1.0' })) as {
        meta?: { status?: string };
        kurlar?: Record<string, unknown>;
        ziynet_ve_diger?: Record<string, unknown>;
      };
      if (data?.meta?.status && data.meta.status !== 'success') return null;

      const kurlar: Record<string, GramhanePair> = {};
      for (const [key, raw] of Object.entries(data.kurlar ?? {})) {
        const pair = toPair(raw);
        if (pair) kurlar[key.toUpperCase()] = pair;
      }
      const ziynet: Record<string, GramhanePair> = {};
      for (const [key, raw] of Object.entries(data.ziynet_ve_diger ?? {})) {
        const pair = toPair(raw);
        if (pair) ziynet[key] = pair;
      }
      if (Object.keys(kurlar).length === 0) return null;

      return { kurlar, ziynet, fetchedAt: new Date().toISOString() };
    } catch (error) {
      /**
       * Anahtar hatalarını yutmuyoruz. Zincir yine demo tabloya düşer ve
       * uygulama çalışır ama geliştirici "neden canlı fiyat gelmiyor"u
       * tahmin etmek zorunda kalmasın: 401 anahtar yok, 403 anahtar
       * geçersiz/yanlış yerden, 429 kota aşıldı.
       */
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        const message = error instanceof Error ? error.message : String(error);
        const hint =
          message.includes('401') || message.includes('403')
            ? ' → EXPO_PUBLIC_GRAMHANE_KEY eksik ya da geçersiz (.env dosyasına bak)'
            : message.includes('429')
              ? ' → dakikalık kota aşıldı, önbellek süresi artırılmalı'
              : message.includes('410')
                ? ' → v1 kapanmış, v2 anahtarı girilmeli'
                : '';
        console.warn(`[KAPA] Gramhane isteği başarısız: ${message}${hint}`);
      }
      return null;
    }
  }

  invalidate(): void {
    this.snapshot = null;
  }
}

/** Gramhane'deki maden kodları. */
const GRAMHANE_METAL_CODE: Record<MetalKind, string> = {
  gold: 'ALTIN',
  silver: 'GUMUS',
};

/* ------------------------------------------------------------------ */
/* Truncgil — ikinci maden/sikke/döviz kaynağı (anahtarsız, CORS açık)    */
/* ------------------------------------------------------------------ */

/**
 * BİRİNCİ KAYNAK. Altın bu uygulamanın en önemli kalemi ve Gramhane'ye
 * bağlı kalması iki yönden riskliydi: v1 1 Şubat 2027'de kapanıyor, v2
 * anahtarı ise alan adına bağlı (403 koşulu "kayıtlı alan adı dışından
 * kullanılmış" diyor) — telefon Referer/Origin göndermediğinden böyle bir
 * anahtar uygulamada hiç çalışmayabilir. Truncgil anahtar istemiyor, CORS'u
 * açık (web sürümünde de çalışır) ve Gramhane'nin taşıdığı her şeyi
 * taşıyor — üstelik Gramhane'de bulunmayan reşat, hamit, beşli ve gremse
 * de burada var. Gramhane yedeğe alındı; v1 yaşadığı sürece anahtarsız
 * çalışmaya devam ediyor, kapandığında zincir kendiliğinden onsuz kalıyor.
 *
 * 14 Aralık 2026'da bu ortamdan ölçüldü: HTTP 200,
 * access-control-allow-origin: *, 87 kalem. Gram has 6.006,66 ₺,
 * gümüş 69,04 ₺, USD 51,221 ₺ (TCMB'nin 51,2305'iyle örtüşüyor).
 *
 * DİKKAT — iki sağlayıcı aynı şeyi söylemiyor: Truncgil'in çeyrek alışı
 * 9.854 ₺ iken Gramhane'ninki 9.480 ₺ ölçüldü (%4 fark). Truncgil erime
 * değerine yakın bir piyasa referansı veriyor (çeyreğin saf ağırlığı
 * 1,6512 g, gram has 6.004 ₺ iken erime değeri 9.914 ₺), Gramhane ise
 * bunun belirgin altında. Hangisinin gerçek kuyumcu tezgâhına denk
 * düştüğünü buradan ölçemiyoruz; ikisi de savunulabilir. Sıra değişince
 * sikke değerleri yaklaşık %4 yükseliyor — bu bilinçli bir seçim, kaynak
 * etiketi de hangisinden geldiğini ekranda yazıyor.
 */
interface TruncgilSnapshot {
  /** Truncgil anahtarıyla: 'HAS', 'GRA', 'GUMUS', 'CEYREKALTIN', 'USD'… */
  rows: Record<string, GramhanePair>;
  fetchedAt: string;
}

/** Maden gram fiyatı. */
const TRUNCGIL_METAL_CODE: Record<MetalKind, readonly string[]> = {
  /**
   * Önce HAS (gram has altın): bizim ağırlık modelimiz SAF gram üzerinden
   * çalışıyor, dolayısıyla saf gram fiyatı doğru karşılık. GRA (gram altın)
   * ufak bir prim taşıyor, yalnızca HAS gelmezse kullanılıyor.
   */
  gold: ['HAS', 'GRA'],
  silver: ['GUMUS'],
};

/**
 * Ziynet adlarının karşılığı. Soldaki anahtarlar Gramhane'nin adlandırması
 * (katalogdaki feedKey'ler ona göre yazıldı); sağdakiler Truncgil'in.
 * Truncgil eski/yeni tarih ayrımı yapmıyor, tek fiyat veriyor — gelen addaki
 * "(Yeni)" / "(Eski)" eki bu yüzden ayıklanıyor.
 */
const TRUNCGIL_ZIYNET_CODE: Record<string, string> = {
  'Çeyrek': 'CEYREKALTIN',
  'Yarım': 'YARIMALTIN',
  'Ziynet Lira': 'TAMALTIN',
  'Tam': 'TAMALTIN',
  'Cumhuriyet': 'CUMHURIYETALTINI',
  'Ata': 'ATAALTIN',
  'Reşat': 'RESATALTIN',
  'Hamit': 'HAMITALTIN',
  'Beşli': 'BESLIALTIN',
  'Gremse': 'GREMSEALTIN',
  "2.5'luk": 'IKIBUCUKALTIN',
  'İkibuçuk': 'IKIBUCUKALTIN',
  '22 Ayar Bilezik': 'YIA',
};

/** "Çeyrek (Yeni)" → "Çeyrek". Tarih ekini atar, boşlukları kırpar. */
function stripMintDate(name: string): string {
  return name.replace(/\s*\((?:Yeni|Eski)\)\s*$/i, '').trim();
}

/**
 * Truncgil yanıtını ayrıştırır — YARIM GELEN GÖVDEYE TAHAMMÜLLÜ.
 *
 * Neden böyle bir şeye ihtiyaç var: bu ucu 14 Aralık 2026'da yarım saat
 * boyunca izledik ve üç ayrı hâlde bulduk — (1) sağlam yanıt, 87 kalem;
 * (2) bağlantının tamamen düşmesi; (3) gövdenin ortasından kesilmesi
 * (6.760 bayt, son kayıt yarıda bittiği için JSON geçersiz). Üçüncüsünü
 * curl de aynı şekilde aldı, yani kesen taraf bizim proxy'miz ya da
 * çalışma ortamımız değil, sunucunun kendisi.
 *
 * Yanıt düz bir nesne: her kalem birbirinden bağımsız. Dolayısıyla kuyruğu
 * kesilmiş bir gövdede kesilen kaydın ÖNCESİNDEKİ her şey sapasağlamdır.
 * Önce normal JSON.parse denenir; patlarsa kalemler tek tek taranır ve
 * yalnızca eksiksiz olanlar alınır. Veri uydurmuyoruz, yarım kalanı
 * atıyoruz — eksik kalemler zaten zincirin bir alt halkasından gelir.
 */
export function parseTruncgilBody(body: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(body) as unknown;
    if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    return null;
  } catch {
    /* aşağıda kalem kalem toplanıyor */
  }

  const rows: Record<string, unknown> = {};
  // "ANAHTAR":{ ... }  — iç içe nesne yok, bu yüzden } ilk kapanışta biter.
  const entry = /"([^"\\]+)"\s*:\s*\{([^{}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = entry.exec(body)) != null) {
    try {
      rows[match[1]] = JSON.parse(`{${match[2]}}`);
    } catch {
      // yarıda kesilmiş kayıt; atlanır
    }
  }
  return Object.keys(rows).length > 0 ? rows : null;
}

/**
 * Düşen sağlayıcıyı bir süre hiç aramıyoruz.
 *
 * Truncgil birinci sıraya geçtiği için, çöktüğü anlarda her fiyat isteği
 * önce onun zaman aşımını bekliyor, ancak ondan sonra Gramhane'ye geçiyordu.
 * İki deneme × 8 saniye, kullanıcı uygulamayı ilk açtığında ekranda
 * bekliyor demek. Bir kez düştüyse az sonra yine düşmesi kuvvetle muhtemel
 * (ölçtük: kesintiler dakikalarca sürüyor), o yüzden bu süre boyunca
 * doğrudan bir alt halkaya geçiyoruz. Soğuma dolunca yeniden deneniyor;
 * kaynak kalıcı olarak gözden çıkarılmıyor.
 */
const PROVIDER_COOLDOWN_MS = 2 * 60 * 1000;

export class TruncgilClient {
  private snapshot: CacheEntry<TruncgilSnapshot> | null = null;
  private inFlight: Promise<TruncgilSnapshot | null> | null = null;
  private failedAt: number | null = null;

  async getSnapshot(): Promise<TruncgilSnapshot | null> {
    if (this.snapshot && Date.now() - this.snapshot.at < CACHE_TTL_MS) return this.snapshot.value;
    if (this.inFlight) return this.inFlight;
    if (this.failedAt != null && Date.now() - this.failedAt < PROVIDER_COOLDOWN_MS) return null;

    this.inFlight = this.fetchSnapshot()
      .then((value) => {
        if (value) {
          this.snapshot = { value, at: Date.now() };
          this.failedAt = null;
        } else {
          this.failedAt = Date.now();
        }
        return value;
      })
      .finally(() => {
        this.inFlight = null;
      });
    return this.inFlight;
  }

  private async fetchSnapshot(): Promise<TruncgilSnapshot | null> {
    /**
     * BİR KEZ tekrar deniyoruz. Ölçtük: soğuk başlayan bir süreçte
     * Truncgil'in ilk isteği sık sık düşüyor, hemen ardından atılan ikinci
     * istek tutuyor. Testte tam olarak şu görüldü — altın (ilk çağrı)
     * Gramhane'ye düştü, hemen sonraki gümüş çağrısı Truncgil'den geldi.
     * Bu kaynak artık birinci sırada olduğu için ilk denemede pes etmesi
     * zinciri gereksiz yere aşağı itiyordu.
     *
     * Tek tekrar, sabit 400 ms: döngü yok, geri çekilme merdiveni yok.
     * Tutmazsa zaten altında Gramhane ve demo tablo var; burada ısrar
     * etmek kullanıcıyı bekletmekten başka işe yaramaz.
     */
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) await delay(400);
      const snapshot = await this.tryFetchSnapshot();
      if (snapshot) return snapshot;
    }
    return null;
  }

  private async tryFetchSnapshot(): Promise<TruncgilSnapshot | null> {
    try {
      const body = await fetchTextWithHeaders('https://finans.truncgil.com/v4/today.json', {
        'user-agent': 'KAPAMETRE/1.0',
      });
      const data = parseTruncgilBody(body);
      if (!data) return null;

      const rows: Record<string, GramhanePair> = {};
      for (const [key, raw] of Object.entries(data)) {
        if (typeof raw !== 'object' || raw == null) continue;
        const row = raw as Record<string, unknown>;
        const buying = Number(row.Buying);
        const selling = Number(row.Selling);
        /**
         * Buying null ya da 0 gelen kalemler var (XU100, BRENT, ONS). Bunlar
         * bizim işimize yaramıyor; sıfır fiyatı tabloya almıyoruz ki
         * kullanıcının malı sessizce 0 ₺ değerlenmesin.
         */
        if (!Number.isFinite(buying) || buying <= 0) continue;
        rows[key.toUpperCase()] = {
          alis: buying,
          satis: Number.isFinite(selling) && selling > 0 ? selling : buying,
        };
      }
      if (Object.keys(rows).length === 0) return null;

      return { rows, fetchedAt: new Date().toISOString() };
    } catch (error) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`[KAPA] Truncgil isteği başarısız: ${message}`);
      }
      return null;
    }
  }

  invalidate(): void {
    this.snapshot = null;
    // Kullanıcı bilerek tazeliyor; soğumayı da kaldırıyoruz ki yeniden denensin.
    this.failedAt = null;
  }
}

/* ------------------------------------------------------------------ */
/* TCMB — resmî döviz kuru (yalnızca yedek, web'de CORS yüzünden çalışmaz) */
/* ------------------------------------------------------------------ */

export class TcmbFxClient {
  private cache: CacheEntry<Record<string, number>> | null = null;

  async getRates(): Promise<Record<string, number> | null> {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL_MS) return this.cache.value;
    try {
      const xml = await fetchText('https://www.tcmb.gov.tr/kurlar/today.xml');
      const rates = parseTcmbXml(xml);
      if (Object.keys(rates).length === 0) return null;
      this.cache = { value: rates, at: Date.now() };
      return rates;
    } catch {
      return null;
    }
  }

  invalidate(): void {
    this.cache = null;
  }
}

/**
 * TCMB XML'ini okur. DOMParser React Native'de yok, bu yüzden düzenli
 * ifadeyle ayrıştırıyoruz — yapı sabit ve basit olduğu için güvenli.
 *
 * `Unit` alanı önemli: JPY gibi kurlar 100 birim üzerinden yayınlanır,
 * bölünmezse 100 kat yanlış sonuç çıkar.
 */
export function parseTcmbXml(xml: string): Record<string, number> {
  const out: Record<string, number> = {};
  const blocks = xml.match(/<Currency\b[\s\S]*?<\/Currency>/g) ?? [];
  for (const block of blocks) {
    const code = block.match(/CurrencyCode="([A-Z]{3})"/)?.[1];
    if (!code) continue;
    const unit = Number(block.match(/<Unit>\s*([\d.]+)\s*<\/Unit>/)?.[1] ?? '1');
    const selling = Number(block.match(/<ForexSelling>\s*([\d.]+)\s*<\/ForexSelling>/)?.[1] ?? '');
    if (!Number.isFinite(selling) || selling <= 0) continue;
    const divisor = Number.isFinite(unit) && unit > 0 ? unit : 1;
    out[code] = selling / divisor;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* CoinGecko                                                            */
/* ------------------------------------------------------------------ */

const COINGECKO_ID: Record<string, string> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  USDT: 'tether',
  BNB: 'binancecoin',
  SOL: 'solana',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  AVAX: 'avalanche-2',
  TRX: 'tron',
  DOT: 'polkadot',
  LTC: 'litecoin',
  SHIB: 'shiba-inu',
  LINK: 'chainlink',
};

/* ------------------------------------------------------------------ */
/* Canlı besleme — zinciri yöneten sınıf                                */
/* ------------------------------------------------------------------ */

export class LivePriceFeed implements IPriceFeed {
  private fallback = new MockPriceFeed();
  private cache = new Map<string, CacheEntry<PriceQuote>>();
  private cryptoCache: CacheEntry<Record<string, number>> | null = null;
  private cryptoInFlight: Promise<Record<string, number> | null> | null = null;

  /**
   * SON BİLİNEN FİYATLAR.
   *
   * Eskiden bağlantı koptuğu an doğrudan uygulamayla gelen sabit tabloya
   * düşüyorduk. O tablo derleme gününde donmuş; uygulama aylarca telefonda
   * kalınca, metroda bir anlık bağlantı kopması bile kullanıcının altınını
   * aylar önceki fiyatla gösteriyordu — üstelik bir dakika önce canlı fiyatı
   * almış olmamıza rağmen.
   *
   * Artık her başarılı okuma buraya (ve telefonun deposuna) yazılıyor.
   * Bağlantı yoksa önce bu, o da yoksa sabit tablo kullanılıyor. İkisi de
   * `isLive: false` ve 'stale-price' kaynağıyla döner: ekranda "canlı" ya da
   * "piyasa fiyatı" yazmaz, ne zamandan kaldığı yazar.
   */
  private lastKnown = new Map<string, StoredQuote>();
  private hydration: Promise<void> | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private gramhane = new GramhaneClient(),
    private truncgil = new TruncgilClient(),
    private tcmb = new TcmbFxClient(),
    private coingeckoUrl = 'https://api.coingecko.com/api/v3/simple/price',
    private memory: QuoteMemory = diskQuoteMemory,
  ) {}

  /**
   * Ziynet kalemlerinin gerçek piyasa fiyatı (çeyrek, tam, ata…).
   * null dönerse çağıran taraf gram aritmetiğine düşer — çökmez.
   */
  async getZiynet(name: string): Promise<PriceQuote | null> {
    /**
     * TEK İSTİSNA: eski/yeni tarihli sikkelerde Gramhane önce sorulur.
     *
     * Form kullanıcıya "Eski tarih mi, yeni tarih mi?" diye soruyor ve bu
     * soruyu yalnızca Gramhane cevaplıyor — Truncgil sikke başına tek fiyat
     * veriyor, tarih ayrımı yok (ölçüldü: Gramhane'de çeyrek yeni 9.475 ₺,
     * eski 9.354 ₺, yani %1,3 fark). Sorduğumuz soruyu cevabı varken yok
     * saymak olmaz; o yüzden bu kalemlerde sıra Gramhane → Truncgil.
     * Tarihsiz kalemlerde ve diğer her şeyde sıra Truncgil → Gramhane.
     */
    const dated = /\((?:Yeni|Eski)\)\s*$/i.test(name);
    const order = dated ? ['gramhane', 'truncgil'] : ['truncgil', 'gramhane'];
    const key = `ziynet:${name}`;

    for (const provider of order) {
      if (provider === 'gramhane') {
        const pair = (await this.gramhane.getSnapshot())?.ziynet[name];
        if (pair) {
          return this.remember(key, {
            unitPrice: pair.alis,
            currency: 'TRY',
            source: liveSource('Kapalıçarşı canlı fiyatı (Gramhane)'),
            isLive: true,
          });
        }
      } else {
        const code = TRUNCGIL_ZIYNET_CODE[stripMintDate(name)];
        const alt = code ? (await this.truncgil.getSnapshot())?.rows[code] : undefined;
        if (alt) {
          return this.remember(key, {
            unitPrice: alt.alis,
            currency: 'TRY',
            source: liveSource('Piyasa fiyatı (Truncgil)'),
            isLive: true,
          });
        }
      }
    }
    // Bağlantı yoksa bu sikkenin son bilinen fiyatı; o da yoksa null ve
    // çağıran taraf gram hesabına düşer.
    return this.recall(key);
  }

  async getMetalGram(metal: MetalKind): Promise<PriceQuote> {
    const key = `metal:${metal}`;
    const hit = this.cached(key);
    if (hit) return hit;

    /**
     * Her iki sağlayıcıda da satıcının ALIŞ fiyatı kullanılır: kullanıcı
     * elindekini bozduruyor, kuyumcunun satış fiyatından değil alış
     * fiyatından para alıyor.
     */
    const primary = await this.truncgil.getSnapshot();
    if (primary) {
      for (const code of TRUNCGIL_METAL_CODE[metal]) {
        const row = primary.rows[code];
        if (row) {
          return this.store(key, {
            unitPrice: row.alis,
            currency: 'TRY',
            source: liveSource('Piyasa fiyatı (Truncgil)'),
            isLive: true,
          });
        }
      }
    }

    const pair = (await this.gramhane.getSnapshot())?.kurlar[GRAMHANE_METAL_CODE[metal]];
    if (pair) {
      return this.store(key, {
        unitPrice: pair.alis,
        currency: 'TRY',
        source: liveSource('Kapalıçarşı canlı fiyatı (Gramhane)'),
        isLive: true,
      });
    }

    return (await this.recall(key)) ?? this.fallback.getMetalGram(metal);
  }

  async getQuote(kind: QuoteKind, symbol: string): Promise<PriceQuote> {
    const key = `${kind}:${symbol}`;
    const hit = this.cached(key);
    if (hit) return hit;

    if (kind === 'crypto') {
      const quote = await this.fetchCrypto(symbol);
      if (quote) return this.store(key, quote);
      return (await this.recall(key)) ?? this.fallback.getQuote(kind, symbol);
    }

    // 1) Truncgil — serbest piyasa kuru, anahtarsız, CORS açık
    const alt = (await this.truncgil.getSnapshot())?.rows[symbol.toUpperCase()];
    if (alt && !this.rejectMisscaled('Truncgil', symbol, alt.alis)) {
      return this.store(key, {
        unitPrice: alt.alis,
        currency: 'TRY',
        source: liveSource('Serbest piyasa kuru (Truncgil)'),
        isLive: true,
      });
    }

    // 2) Gramhane — yine serbest piyasa, CORS açık (v1 1 Şubat 2027'de biter).
    const pair = (await this.gramhane.getSnapshot())?.kurlar[symbol.toUpperCase()];
    if (pair && !this.rejectMisscaled('Gramhane', symbol, pair.alis)) {
      return this.store(key, {
        unitPrice: pair.alis,
        currency: 'TRY',
        source: liveSource('Serbest piyasa kuru (Gramhane)'),
        isLive: true,
      });
    }

    // 3) TCMB — resmî kur. Web'de CORS yüzünden sessizce başarısız olur.
    const rates = await this.tcmb.getRates();
    const official = rates?.[symbol.toUpperCase()];
    if (official && !this.rejectMisscaled('TCMB', symbol, official)) {
      return this.store(key, {
        unitPrice: official,
        currency: 'TRY',
        source: liveSource('TCMB resmî kuru'),
        isLive: true,
      });
    }

    return (await this.recall(key)) ?? this.fallback.getQuote(kind, symbol);
  }

  /** Ölçeği bozuk kuru reddeder ve nedenini geliştirmede yazar. */
  private rejectMisscaled(provider: string, symbol: string, price: number): boolean {
    if (!fxLooksMisscaled(symbol, price)) return false;
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn(
        `[KAPA] ${provider} ${symbol} kuru ${price} geldi; referans ` +
          `${REFERENCE_FX[symbol.toUpperCase()]} — ölçek hatası sayılıp reddedildi.`,
      );
    }
    return true;
  }

  /**
   * Kripto fiyatları TEK istekte, hepsi birden çekilir.
   *
   * Eskiden her kalem için ayrı istek atılıyordu; CoinGecko'nun ücretsiz
   * kotası dakikada birkaç çağrı olduğu için 3-4 kripto ekleyen kullanıcıda
   * istekler 429 yiyip sessizce demo tabloya düşüyordu. Testte tam olarak
   * bu görüldü: BTC ve ETH canlı geldi, SOL ve DOGE demo'ya düştü.
   */
  private async fetchCryptoAll(): Promise<Record<string, number> | null> {
    if (this.cryptoCache && Date.now() - this.cryptoCache.at < CACHE_TTL_MS) {
      return this.cryptoCache.value;
    }
    if (this.cryptoInFlight) return this.cryptoInFlight;

    const ids = Object.values(COINGECKO_ID).join(',');
    this.cryptoInFlight = (async () => {
      try {
        const data = (await fetchJson(`${this.coingeckoUrl}?ids=${ids}&vs_currencies=try`)) as
          | Record<string, { try?: number }>
          | undefined;
        if (!data) return null;
        const out: Record<string, number> = {};
        for (const [symbol, id] of Object.entries(COINGECKO_ID)) {
          const price = data[id]?.try;
          if (Number.isFinite(price) && (price as number) > 0) out[symbol] = price as number;
        }
        if (Object.keys(out).length === 0) return null;
        this.cryptoCache = { value: out, at: Date.now() };
        return out;
      } catch {
        return null;
      } finally {
        this.cryptoInFlight = null;
      }
    })();
    return this.cryptoInFlight;
  }

  private async fetchCrypto(symbol: string): Promise<PriceQuote | null> {
    if (!COINGECKO_ID[symbol]) return null;
    const all = await this.fetchCryptoAll();
    const price = all?.[symbol];
    if (price == null) return null;
    return {
      unitPrice: price,
      currency: 'TRY',
      source: liveSource('CoinGecko canlı fiyatı'),
      isLive: true,
    };
  }

  private cached(key: string): PriceQuote | null {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;
    return null;
  }

  private store(key: string, quote: PriceQuote): PriceQuote {
    this.cache.set(key, { value: quote, at: Date.now() });
    return this.remember(key, quote);
  }

  /** Canlı gelen fiyatı "son bilinen" olarak kaydeder. */
  private remember(key: string, quote: PriceQuote): PriceQuote {
    if (quote.isLive && Number.isFinite(quote.unitPrice) && quote.unitPrice > 0) {
      this.lastKnown.set(key, {
        unitPrice: quote.unitPrice,
        label: quote.source.label,
        timestamp: quote.source.timestamp,
      });
      this.saveSoon();
    }
    return quote;
  }

  /**
   * Bağlantı yokken son bilinen fiyat. Uygulamayla gelen tablodan daha eski
   * bir kayıt işe yaramaz (tablo ondan tazedir), o zaman null döner.
   */
  private async recall(key: string): Promise<PriceQuote | null> {
    await this.hydrate();
    const hit = this.lastKnown.get(key);
    if (!hit || !(hit.unitPrice > 0)) return null;
    if (!(Date.parse(hit.timestamp) > Date.parse(REFERENCE_TIME))) return null;
    return {
      unitPrice: hit.unitPrice,
      currency: 'TRY',
      source: {
        kind: 'stale-price',
        label: 'Son bilinen fiyat (bağlantı yok)',
        timestamp: hit.timestamp,
      },
      isLive: false,
      freshness: 'last-known',
    };
  }

  /** Depodaki kayıtları bir kez okur; bellekteki daha taze kaydı ezmez. */
  private hydrate(): Promise<void> {
    if (!this.hydration) {
      this.hydration = (async () => {
        try {
          const stored = await this.memory.load();
          for (const [key, value] of Object.entries(stored ?? {})) {
            if (
              !value ||
              typeof value.unitPrice !== 'number' ||
              typeof value.timestamp !== 'string' ||
              !Number.isFinite(Date.parse(value.timestamp))
            ) {
              continue;
            }
            const current = this.lastKnown.get(key);
            if (!current || Date.parse(current.timestamp) < Date.parse(value.timestamp)) {
              this.lastKnown.set(key, value);
            }
          }
        } catch {
          /* depo okunamadıysa elimizdekiyle devam */
        }
      })();
    }
    return this.hydration;
  }

  /** Art arda gelen fiyatları tek yazmada toplar. */
  private saveSoon(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.flush();
    }, 400);
  }

  /** Son bilinen fiyatları depoya yazar (testte doğrudan çağrılır). */
  async flush(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      // Önce depodakini oku: yoksa bu oturumda sorulmamış kalemler silinir.
      await this.hydrate();
      await this.memory.save(Object.fromEntries(this.lastKnown));
    } catch {
      /* yazılamadıysa bir sonraki başarılı okumada yeniden denenir */
    }
  }

  invalidate(): void {
    this.cache.clear();
    this.cryptoCache = null;
    this.gramhane.invalidate();
    this.truncgil.invalidate();
    this.tcmb.invalidate();
  }
}

/* ------------------------------------------------------------------ */

async function fetchJson(url: string, headers?: Record<string, string>): Promise<unknown> {
  return fetchWithTimeout(url, headers, (response) => response.json());
}

async function fetchText(url: string): Promise<string> {
  return fetchWithTimeout(url, undefined, (response) => response.text());
}

async function fetchTextWithHeaders(
  url: string,
  headers: Record<string, string>,
): Promise<string> {
  return fetchWithTimeout(url, headers, (response) => response.text());
}

/**
 * FİYAT İSTEĞİ ASLA ÖNBELLEKTEN CEVAPLANMAZ.
 *
 * Truncgil yanıtına `cache-control: max-age=315360000` (10 YIL) koyuyor.
 * Android'de React Native'in ağ katmanı (OkHttp) yanıtları diske
 * önbelleğe alıyor ve bu başlığa uyuyor: ilk indirilen fiyat listesi on yıl
 * "taze" sayılıp bir daha ağa hiç çıkılmıyordu. Sonuç emülatörde ölçüldü:
 * Bitcoin (CoinGecko, 30 sn önbellek) güncellenirken altın ve dolar ilk
 * açılıştaki fiyatta donuyor, uçak modunda bile "canlı · 1 dk önce" diye
 * görünüyordu.
 *
 *  - Telefonda: istek başlığı `Cache-Control: no-cache, no-store`. OkHttp
 *    bu başlığı görünce önbelleğe bakmaz ve yanıtı saklamaz.
 *  - Tarayıcıda: `cache: 'no-store'`. Başlık yerine bu, çünkü özel istek
 *    başlığı CORS ön kontrolü tetikler ve sağlayıcı izin vermeyebilir.
 */
export function freshRequest(
  extraHeaders: Record<string, string> | undefined,
  isWeb: boolean = typeof document !== 'undefined',
): { headers: Record<string, string>; cache?: 'no-store' } {
  const headers: Record<string, string> = {
    accept: 'application/json, text/xml, */*',
    ...extraHeaders,
  };
  if (isWeb) return { headers, cache: 'no-store' };
  return { headers: { ...headers, 'cache-control': 'no-cache, no-store', pragma: 'no-cache' } };
}

/**
 * Süre sınırı GÖVDEYİ DE kapsar. Eskiden sayaç başlıklar gelince
 * duruyordu; gövdeyi yarıda bırakan bir sunucu isteği sonsuza kadar
 * askıda tutabiliyordu ve değerleme ekranı "hesaplanıyor"da kalıyordu.
 */
async function fetchWithTimeout<T>(
  url: string,
  extraHeaders: Record<string, string> | undefined,
  read: (response: Response) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('zaman aşımı'));
    }, FETCH_TIMEOUT_MS);
  });
  const work = (async () => {
    const response = await fetch(url, {
      signal: controller.signal,
      ...freshRequest(extraHeaders),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return read(response);
  })();
  // Süre dolunca `work` arkada reddedilirse yakalanmamış hata olmasın.
  work.catch(() => undefined);
  try {
    return await Promise.race([work, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const priceFeed: IPriceFeed = USE_LIVE_FEED ? new LivePriceFeed() : new MockPriceFeed();

/** Ziynet fiyatı yalnızca canlı beslemede var; mock'ta null döner. */
export function ziynetPrice(name: string): Promise<PriceQuote | null> {
  return priceFeed instanceof LivePriceFeed ? priceFeed.getZiynet(name) : Promise.resolve(null);
}

export { MockPriceFeed };
