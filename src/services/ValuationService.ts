import { parseNumber } from '@/utils/number';
import {
  estimateRetention,
  ESTIMATE_RELIABILITY,
  formatYears,
} from './DepreciationModel';
import { computeLotGains, summarizeGains } from './gains';
import { inflationService } from './InflationService';
import { computePureWeight } from './MetalPriceService';
import { priceFeed, ziynetPrice } from './PriceFeedService';
import type { PriceQuote } from './PriceFeedService';
import { getAssetType } from '@/catalog';
import type { AssetTypeDef } from '@/catalog';
import {
  Asset,
  AssetCategory,
  CategoryBreakdown,
  Currency,
  LotGain,
  PortfolioSnapshot,
  ValuationScenario,
  ValuationSnapshot,
  ValuationSource,
} from '@/types';
import { formatDate } from '@/utils/format';
import { createId, nowIso } from '@/utils/id';

/**
 * ValuationService — her varlık için 3 senaryo üretir.
 *
 * Fiyatlama moduna göre dört yol var:
 *  1. `metal`      — altın/gümüş: saf gram × maden fiyatı × piyasa çarpanı
 *  2. `quote`      — döviz/kripto: miktar × birim fiyat
 *  3. `manualSale` — kullanıcı güncel satış değerini girer, 3 senaryo türetilir
 *  4. `manual3`    — kullanıcı üç senaryoyu da kendi girer, aynen kullanılır
 *
 * Hiçbiri değer üretemezse TAHMİNE düşülür: alış fiyatı × enflasyon
 * düzeltmesi × reel eskime × kondisyon. Kullanıcı "kaça aldım"dan başka bir
 * şey bilmese bile bir rakam görür; bu rakam tahmin etiketiyle ve düşük
 * güven skoruyla gelir.
 *
 * Öncelik sırası hiç değişmez — kullanıcının kendi girdiği fiyat her zaman
 * modelden üstündür:
 *   kullanıcının üç fiyatı > kullanıcının tek değeri > canlı piyasa > tahmin
 *
 * Kurallar değişmedi: Normal Satış ana metriktir, her sonuç güven skoru ve
 * kaynak taşır, uydurma kesinlik üretilmez.
 */

interface LiquidityProfile {
  fastDiscount: number;
  patientPremium: number;
}

const LIQUIDITY: Record<AssetCategory, LiquidityProfile> = {
  // Altın/gümüş neredeyse nakit: kuyumcu makası dar.
  gold: { fastDiscount: 0.02, patientPremium: 0.02 },
  silver: { fastDiscount: 0.05, patientPremium: 0.05 },
  jewelry: { fastDiscount: 0.28, patientPremium: 0.18 },
  watch: { fastDiscount: 0.22, patientPremium: 0.2 },
  electronics: { fastDiscount: 0.2, patientPremium: 0.12 },
  photography: { fastDiscount: 0.18, patientPremium: 0.14 },
  vehicle: { fastDiscount: 0.14, patientPremium: 0.1 },
  bicycle: { fastDiscount: 0.24, patientPremium: 0.15 },
  furniture: { fastDiscount: 0.35, patientPremium: 0.16 },
  collectible: { fastDiscount: 0.3, patientPremium: 0.35 },
  // Gayrimenkul yavaş satılır: acele edenin kaybı büyük, bekleyenin kazancı gerçek.
  property: { fastDiscount: 0.18, patientPremium: 0.12 },
  // Döviz ve kripto neredeyse nakit; makas çok dar.
  currency: { fastDiscount: 0.01, patientPremium: 0.01 },
  crypto: { fastDiscount: 0.02, patientPremium: 0.02 },
  other: { fastDiscount: 0.25, patientPremium: 0.15 },
};

export interface IValuationService {
  /**
   * @param isPremium Otomatik fiyat güncellemesi premium özelliğidir.
   *   Ücretsiz kullanıcıda piyasa fiyatı çekilmez; kullanıcının en son
   *   elle girdiği değer kullanılır.
   */
  valuateAsset(asset: Asset, isPremium: boolean, currency?: Currency): Promise<ValuationSnapshot>;
  valuateAll(assets: Asset[], isPremium: boolean, currency?: Currency): Promise<ValuationSnapshot[]>;
  buildPortfolioSnapshot(
    assets: Asset[],
    valuations: ValuationSnapshot[],
    currency?: Currency,
  ): PortfolioSnapshot;
}

interface PriceResult {
  fast: number;
  normal: number;
  patient: number;
  source: ValuationSource;
  reliability: number;
  factors: string[];
  /** Alımların ayrı ayrı bugünkü değeri — yalnızca tahmin yolu doldurur. */
  lotValues?: Record<string, number>;
}

class ValuationServiceImpl implements IValuationService {
  async valuateAsset(
    asset: Asset,
    isPremium: boolean,
    currency: Currency = 'TRY',
  ): Promise<ValuationSnapshot> {
    const type = getAssetType(asset.typeId);
    const factors: string[] = [];
    const autoPriced = type != null && (type.pricing === 'metal' || type.pricing === 'quote');

    let priced: PriceResult;
    if (!type) {
      priced = this.unavailable('Tür tanımı bulunamadı', asset);
    } else if (autoPriced && !isPremium) {
      // Ücretsiz kademede piyasa fiyatı çekilmez; kullanıcının girdiği değer geçerli.
      priced = this.priceFromDeclaredSale(asset, 'Senin girdiğin değer — otomatiği Premium’da');
    } else if (type.pricing === 'metal') {
      priced = await this.priceFromMetal(asset, currency);
    } else if (type.pricing === 'quote') {
      priced = await this.priceFromQuote(asset, currency);
    } else if (type.pricing === 'manual3') {
      priced = this.priceFromManualThree(asset);
    } else {
      priced = this.priceFromDeclaredSale(asset);
    }

    /**
     * Hangi yoldan gelirse gelsin, değer hesaplanamadıysa TAHMİNE düş.
     * Sıfır göstermek kullanıcının malını yok saymak olur. Eskiden burada
     * alış fiyatı olduğu gibi yazılıyordu; bu da yanlıştı — 2022'de alınan
     * telefonu bugün hâlâ aynı rakamla göstermek hem TL'nin erimesini hem
     * de eşyanın eskimesini yok sayıyordu.
     */
    if (priced.source.kind === 'unavailable') {
      const estimated = this.priceFromEstimate(asset);
      if (estimated.source.kind !== 'unavailable') priced = estimated;
    }

    factors.push(...priced.factors);

    const acquisitionCost = this.acquisitionCost(asset);
    if (acquisitionCost == null) factors.push('Kaça aldığın bilinmiyor, kâr/zarar çıkmaz');

    /**
     * Tahminden gelen değer bayatlamaz: her hesaplamada TÜFE'den yeniden
     * üretiliyor. Bayatlık yalnızca kullanıcının kendi girdiği rakam için
     * anlamlı. (TÜFE serisinin kendi bayatlığı ayrıca factors'a yazılıyor.)
     */
    const staleness =
      priced.source.kind === 'estimated'
        ? null
        : this.stalenessDays(asset, type?.pricing, autoPriced && isPremium);
    if (staleness != null && staleness > 45) {
      factors.push(`Bu değeri ${Math.round(staleness)} gündür güncellemedin`);
    }

    const confidenceScore = this.confidence(asset, priced, acquisitionCost, staleness, factors);

    /**
     * Değer hesaplanamadıysa ya da alış fiyatının kendisiyse kıyas yok.
     * "Değerini bilmiyoruz" ile "hepsi zarar" aynı şey değil.
     */
    const comparable =
      priced.source.kind !== 'acquisition-fallback' && priced.source.kind !== 'unavailable';

    return {
      id: createId('val'),
      assetId: asset.id,
      currency,
      fastValue: round(priced.fast),
      normalValue: round(priced.normal),
      patientValue: round(priced.patient),
      confidenceScore,
      source: priced.source,
      sourceTimestamp: priced.source.timestamp,
      acquisitionCost,
      /**
       * Alış fiyatı olduğu gibi kullanıldıysa kâr/zarar hesaplamıyoruz:
       * alış fiyatını kendisiyle kıyaslayıp "0 kâr" demek bilgi değil,
       * yanıltma olur.
       *
       * `estimated` ise hesaplanıyor: enflasyon ve eskime uygulandıktan
       * sonra çıkan rakam alış fiyatından gerçekten farklı ve kullanıcının
       * sorduğu şeyin ta kendisi — "aldığım fiyata göre bugün ne durumdayım".
       * Tahmin olduğu kaynak etiketinden ve güven skorundan belli.
       */
      unrealizedGain:
        acquisitionCost == null || !comparable ? null : round(priced.normal - acquisitionCost),
      confidenceFactors: factors,
      lotGains: computeLotGains(asset, priced.normal, {
        comparable,
        lotValues: priced.lotValues,
      }),
      computedAt: nowIso(),
    };
  }

  async valuateAll(
    assets: Asset[],
    isPremium: boolean,
    currency: Currency = 'TRY',
  ): Promise<ValuationSnapshot[]> {
    return Promise.all(assets.map((asset) => this.valuateAsset(asset, isPremium, currency)));
  }

  /* --------------------------------------------------------------- */

  /** Altın / gümüş: önce gerçek ürün fiyatı, yoksa saf gram × gram fiyatı. */
  private async priceFromMetal(asset: Asset, currency: Currency): Promise<PriceResult> {
    const type = getAssetType(asset.typeId);
    if (!type?.metal) return this.unavailable('Maden bilgisi eksik', asset);

    /**
     * Sikkede gram hesabı yapmak hatalıydı: çeyreği %12 fazla değerliyordu.
     * Beslemede o sikkenin kendi piyasa fiyatı varsa doğrudan onu kullan.
     * Gram hesabı yalnızca beslemede karşılığı olmayan kalemler (Reşat,
     * Beşli) ve bağlantı koptuğunda devreye giren yedek.
     */
    const direct = await this.priceFromFeedKey(asset, type);
    if (direct) return direct;

    const weight = computePureWeight(type, asset.attributes);
    if (!weight) return this.unavailable('Gram veya ayar bilgisi eksik', asset);

    const quote = await priceFeed.getMetalGram(type.metal.metal);
    const base = weight.pureGram * quote.unitPrice * type.metal.marketFactor;
    const liquidity = LIQUIDITY[asset.category] ?? LIQUIDITY.other;

    const factors = [
      `${weight.explanation} = ${weight.pureGram.toFixed(2)} g saf`,
      `Gram fiyatı ${Math.round(quote.unitPrice)} ₺`,
    ];
    if (type.metal.marketFactor < 1) {
      factors.push(`İşçilik payı düşüldü (×${type.metal.marketFactor})`);
    } else if (type.metal.marketFactor > 1) {
      factors.push(`Piyasa primi eklendi (×${type.metal.marketFactor})`);
    }
    if (!quote.isLive) factors.push(staleNote(quote));

    return {
      fast: base * (1 - liquidity.fastDiscount),
      normal: base,
      patient: base * (1 + liquidity.patientPremium),
      source: quote.source,
      // Maden fiyatı en güvenilir kalem; canlı olmadığı için tavan yapmıyoruz.
      reliability: quote.isLive ? 0.95 : 0.8,
      factors,
    };
  }

  /**
   * Beslemedeki gerçek ürün fiyatı (çeyrek, yarım, tam, ata…).
   * Eski/yeni tarih ayrımı olan kalemlerde kullanıcının seçimine göre
   * doğru satır sorgulanır — eski tarih yeniden ~%1,3 ucuzdur.
   */
  private async priceFromFeedKey(asset: Asset, type: AssetTypeDef): Promise<PriceResult | null> {
    const feedKey = type.metal?.feedKey;
    if (!feedKey) return null;

    const name = type.metal?.feedKeyHasMintDate
      ? `${feedKey} (${asset.attributes.tarih === 'eski' ? 'Eski' : 'Yeni'})`
      : feedKey;

    const quote = await ziynetPrice(name);
    if (!quote || quote.unitPrice <= 0) return null;

    const count = parseNumber(String(asset.attributes.adet ?? '1'));
    const quantity = count != null && count > 0 ? count : 1;
    const base = quote.unitPrice * quantity;
    const liquidity = LIQUIDITY[asset.category] ?? LIQUIDITY.other;

    return {
      fast: base * (1 - liquidity.fastDiscount),
      normal: base,
      patient: base * (1 + liquidity.patientPremium),
      source: quote.source,
      // Ürünün kendi piyasa fiyatı: hesaplanmış değil, okunmuş değer.
      reliability: quote.isLive ? 0.95 : 0.8,
      factors: [
        `${quantity} × ${name} · tanesi ${Math.round(quote.unitPrice).toLocaleString('tr-TR')} ₺`,
        quote.isLive
          ? 'Kapalıçarşı fiyatı doğrudan okundu, gram hesabı yapılmadı'
          : staleNote(quote),
      ],
    };
  }

  /** Döviz / kripto: miktar × birim fiyat. */
  private async priceFromQuote(asset: Asset, currency: Currency): Promise<PriceResult> {
    const type = getAssetType(asset.typeId);
    if (!type?.quote) return this.unavailable('Kur bilgisi eksik', asset);

    /**
     * Miktar, formun ve listenin kullandığı okuyucuyla okunur. Eskiden burada
     * ayrı bir okuma vardı: "1.500" dolar listede 1500, değerlemede 1,5 dolar
     * çıkıyor, 75 bin ₺'lik döviz 77 ₺ görünüyordu.
     */
    const amount = parseNumber(String(asset.attributes.miktar ?? ''));
    if (amount == null || amount <= 0) {
      return this.unavailable('Miktar girilmemiş', asset);
    }

    const quote = await priceFeed.getQuote(type.quote.kind, type.quote.symbol);
    if (quote.unitPrice <= 0) return this.unavailable('Fiyat alınamadı', asset);

    const base = amount * quote.unitPrice;
    const liquidity = LIQUIDITY[asset.category] ?? LIQUIDITY.other;
    const factors = [
      `${amount} ${type.quote.symbol} × ${Math.round(quote.unitPrice).toLocaleString('tr-TR')} ₺`,
    ];
    if (!quote.isLive) factors.push(staleNote(quote));

    return {
      fast: base * (1 - liquidity.fastDiscount),
      normal: base,
      patient: base * (1 + liquidity.patientPremium),
      source: quote.source,
      reliability: quote.isLive ? 0.95 : 0.8,
      factors,
    };
  }

  /** Kullanıcı üç fiyatı da kendi girmiş. */
  private priceFromManualThree(asset: Asset): PriceResult {
    const prices = asset.manualPrices;
    if (!prices || prices.normal <= 0) {
      return this.unavailable('Üç fiyat girilmemiş', asset);
    }
    // Girilen sıralama bozuksa düzelt — kullanıcı yanlış kutuya yazmış olabilir.
    const sorted = [prices.fast, prices.normal, prices.patient].sort((a, b) => a - b);
    return {
      fast: sorted[0],
      normal: prices.normal,
      patient: sorted[2],
      source: {
        kind: 'user-three-prices',
        label: 'Üç fiyatı sen girdin',
        timestamp: asset.valueUpdatedAt ?? asset.updatedAt,
      },
      reliability: 0.7,
      factors: ['Fiyatları sen belirledin'],
    };
  }

  /** Kullanıcı tek bir güncel satış değeri girmiş (pırlanta, ev, arsa). */
  private priceFromDeclaredSale(asset: Asset, label?: string): PriceResult {
    const value = asset.declaredSaleValue;
    if (value == null || value <= 0) {
      return this.unavailable(
        label ? 'Değeri henüz güncellemedin' : 'Güncel değer girilmemiş',
        asset,
      );
    }
    const liquidity = LIQUIDITY[asset.category] ?? LIQUIDITY.other;
    return {
      fast: value * (1 - liquidity.fastDiscount),
      normal: value,
      patient: value * (1 + liquidity.patientPremium),
      source: {
        kind: 'user-declared',
        label: label ?? 'Senin girdiğin güncel değer',
        timestamp: asset.valueUpdatedAt ?? asset.updatedAt,
      },
      reliability: 0.65,
      factors: [label ?? 'Güncel değeri sen girdin'],
    };
  }

  /**
   * TAHMİN — "aldığım şey bugün ne eder".
   *
   * Kullanıcının bildiği tek şey çoğu zaman kaça aldığı. Bunu bugüne
   * taşımak için iki kuvveti birlikte hesaplıyoruz:
   *
   *   bugünkü değer = alış fiyatı × enflasyon çarpanı × reel oran
   *
   * Enflasyon çarpanı TÜFE'den (InflationService), reel oran kategori
   * eğrisi + kondisyon + türe özel sorulardan (DepreciationModel) geliyor.
   * Tek başına hiçbiri yetmez: enflasyonsuz hesap TL'nin erimesini,
   * amortismansız hesap eşyanın eskimesini yok sayar.
   *
   * Her parti (lot) AYRI hesaplanır — aynı varlık farklı tarihlerde
   * alınmış olabilir ve her partinin enflasyon çarpanı farklıdır.
   */
  private priceFromEstimate(asset: Asset): PriceResult {
    const lots = asset.lots.filter(
      (lot) => lot.unitCost != null && (lot.unitCost as number) > 0 && lot.quantity > 0,
    );
    if (lots.length === 0) {
      return this.unavailable('Değeri henüz girmedin', asset);
    }

    let total = 0;
    let costOfEstimated = 0;
    let weightedYears = 0;
    let weightedInflation = 0;
    let anyClamped = false;
    let maxStale = 0;
    const lotValues: Record<string, number> = {};

    for (const lot of lots) {
      const cost = (lot.unitCost as number) * lot.quantity;
      const inflation = inflationService.factorBetween(lot.acquiredAt);
      const years = this.yearsSince(lot.acquiredAt);
      const depreciation = estimateRetention(
        asset.category,
        asset.condition,
        years,
        asset.attributes,
      );

      const lotValue = cost * inflation.factor * depreciation.retention;
      lotValues[lot.id] = lotValue;
      total += lotValue;
      costOfEstimated += cost;
      weightedYears += years * cost;
      weightedInflation += inflation.factor * cost;
      if (inflation.clamped) anyClamped = true;
      maxStale = Math.max(maxStale, inflation.monthsStale);
    }

    if (total <= 0) return this.unavailable('Tahmin hesaplanamadı', asset);

    const avgYears = weightedYears / costOfEstimated;
    const avgInflation = weightedInflation / costOfEstimated;

    /**
     * Gösterilecek satırlar tek bir temsilî partiden alınıyor (ağırlıklı
     * ortalama yerine okunabilir olsun diye). Çok partili varlıkta rakam
     * yine her partinin kendi hesabından geliyor.
     */
    const sample = estimateRetention(asset.category, asset.condition, avgYears, asset.attributes);

    /**
     * Satırlar teknik çarpan yerine düz para diliyle yazılıyor: hedef kitle
     * "×5,94" değil, "o günkü 15.000 ₺ bugün 89.100 ₺ ediyor" okumak istiyor.
     */
    const factors = [
      `${formatCost(costOfEstimated)} ödemişsin, üstünden ${formatYears(avgYears)} geçmiş`,
      `O günkü ${formatCost(costOfEstimated)} bugün ${formatCost(
        costOfEstimated * avgInflation,
      )} ediyor`,
      ...sample.factors,
    ];
    if (anyClamped) factors.push('Alış tarihi enflasyon serisinin başından eski');
    if (maxStale > 1) factors.push(`TÜFE verisi ${maxStale} ay geride`);
    /**
     * Altın/gümüş/döviz/kriptonun gerçek bir piyasa fiyatı var; eskime
     * eğrisi uygulanmaz. Burada yalnızca enflasyona endeksliyoruz, bu da
     * gerçek fiyatın yerine geçmez — kullanıcıya bunu söylüyoruz.
     */
    if (!sample.usesEstimate) {
      factors.push('Bu kalemin gerçek piyasa fiyatı var — güncelle, tahmin devreden çıksın');
    }

    const liquidity = LIQUIDITY[asset.category] ?? LIQUIDITY.other;
    return {
      fast: total * (1 - liquidity.fastDiscount),
      normal: total,
      patient: total * (1 + liquidity.patientPremium),
      source: {
        kind: 'estimated',
        label: 'Tahmin — aldığın fiyattan hesaplandı',
        timestamp: nowIso(),
      },
      /**
       * Canlı maden fiyatı 0.95 alıyor; bu model bilinçli olarak onun epey
       * altında. Eski alışta belirsizlik daha da büyür.
       */
      reliability: Math.max(0.25, ESTIMATE_RELIABILITY - Math.min(avgYears * 0.02, 0.15)),
      factors,
      lotValues,
    };
  }

  /** Alıştan bu yana geçen yıl (ondalıklı). */
  private yearsSince(iso: string): number {
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return 0;
    return Math.max(0, (Date.now() - then) / (365.25 * 86_400_000));
  }

  private unavailable(reason: string, asset: Asset): PriceResult {
    return {
      fast: 0,
      normal: 0,
      patient: 0,
      source: {
        kind: 'unavailable',
        label: 'Değer hesaplanamadı',
        timestamp: asset.updatedAt,
      },
      reliability: 0.05,
      factors: [reason],
    };
  }

  /* --------------------------------------------------------------- */

  private acquisitionCost(asset: Asset): number | null {
    if (asset.lots.length === 0) return null;
    const known = asset.lots.filter((lot) => lot.unitCost != null);
    // Partilerin bir kısmı bilinmiyorsa toplam maliyet iddia edilmez.
    if (known.length !== asset.lots.length || known.length === 0) return null;
    return round(known.reduce((sum, lot) => sum + (lot.unitCost as number) * lot.quantity, 0));
  }

  /** Elle güncellenen kalemlerde değerin kaç gün önce tazelendiği. */
  private stalenessDays(asset: Asset, pricing?: string, autoActive = false): number | null {
    if (autoActive) return null; // piyasadan otomatik geliyor, bayatlamaz
    const ref = asset.valueUpdatedAt ?? asset.updatedAt;
    const then = new Date(ref).getTime();
    if (Number.isNaN(then)) return null;
    return Math.max(0, (Date.now() - then) / 86_400_000);
  }

  private confidence(
    asset: Asset,
    priced: PriceResult,
    acquisitionCost: number | null,
    staleness: number | null,
    factors: string[],
  ): number {
    let completeness = 0;
    const type = getAssetType(asset.typeId);

    // Türe özel zorunlu alanlar dolduruldu mu?
    const required = (type?.fields ?? []).filter((f) => f.required);
    if (required.length > 0) {
      const filled = required.filter((f) => (asset.attributes[f.key] ?? '') !== '').length;
      completeness += 0.5 * (filled / required.length);
      if (filled < required.length) factors.push('Bazı bilgiler eksik kalmış');
    } else {
      completeness += 0.5;
    }

    if (acquisitionCost != null) completeness += 0.3;
    if (asset.quantity > 0) completeness += 0.2;

    let score = priced.reliability * 0.7 + clamp(completeness, 0, 1) * 0.3;

    // Bayat elle girilen değer güveni düşürür.
    if (staleness != null) {
      if (staleness > 180) score -= 0.25;
      else if (staleness > 90) score -= 0.15;
      else if (staleness > 45) score -= 0.08;
    }

    /**
     * Taban: kullanıcının kendi söylediği rakam, bayatlamış olsa bile, bizim
     * tahminimizden daha güvenilir. Tahmin bayatlamadığı için (yukarıda
     * staleness = null) ceza yemeden kalıyordu; bu da 6 ay güncellenmemiş
     * "elle girilen" bir değeri tahminin ALTINA düşürüyordu. Yani fiyatını
     * bizzat yazana "seninki tahminden daha şüpheli" demiş oluyorduk.
     * Ceza duruyor, "güncellemedin" uyarısı da duruyor; ama skor tahmin
     * seviyesinin altına inmiyor.
     */
    if (priced.source.kind !== 'estimated' && priced.reliability >= ESTIMATE_RELIABILITY) {
      const estimateFloor = ESTIMATE_RELIABILITY * 0.7 + clamp(completeness, 0, 1) * 0.3;
      score = Math.max(score, estimateFloor);
    }

    return clamp(score, 0.05, 0.92);
  }

  buildPortfolioSnapshot(
    assets: Asset[],
    valuations: ValuationSnapshot[],
    currency: Currency = 'TRY',
  ): PortfolioSnapshot {
    const byId = new Map(valuations.map((v) => [v.assetId, v]));
    const totals: Record<ValuationScenario, number> = { fast: 0, normal: 0, patient: 0 };
    const categoryMap = new Map<
      AssetCategory,
      { value: number; count: number; lots: LotGain[] }
    >();

    const allLots: LotGain[] = [];
    let unknownCostAssetCount = 0;
    let confidenceSum = 0;
    let counted = 0;

    for (const asset of assets) {
      const valuation = byId.get(asset.id);
      if (!valuation) continue;
      totals.fast += valuation.fastValue;
      totals.normal += valuation.normalValue;
      totals.patient += valuation.patientValue;

      /**
       * Kâr/zarar ALIM ALIM toplanır. Bir varlığın üç alımından birinin
       * fiyatı bilinmiyorsa eskiden varlığın tamamı toplamdan düşüyordu;
       * artık bilinen iki alım sayılıyor, bilinmeyen ayrıca bildiriliyor.
       * Kategori rakamları da kasanın toplamı da aynı satırlardan çıktığı
       * için birbirini tutar.
       */
      const lotGains = valuation.lotGains ?? [];
      const bucket = categoryMap.get(asset.category) ?? { value: 0, count: 0, lots: [] };
      bucket.value += valuation.normalValue;
      bucket.count += 1;
      bucket.lots.push(...lotGains);
      categoryMap.set(asset.category, bucket);
      allLots.push(...lotGains);

      if (valuation.acquisitionCost == null) unknownCostAssetCount += 1;

      confidenceSum += valuation.confidenceScore;
      counted += 1;
    }

    const byCategory: CategoryBreakdown[] = Array.from(categoryMap.entries())
      .map(([category, bucket]) => ({
        category,
        normalValue: round(bucket.value),
        assetCount: bucket.count,
        share: totals.normal > 0 ? bucket.value / totals.normal : 0,
        gain: summarizeGains(bucket.lots),
      }))
      .sort((a, b) => b.normalValue - a.normalValue);

    const overall = summarizeGains(allLots);

    return {
      id: createId('snap'),
      createdAt: nowIso(),
      currency,
      totals: {
        fast: round(totals.fast),
        normal: round(totals.normal),
        patient: round(totals.patient),
      },
      assetCount: counted,
      knownAcquisitionCost: overall.cost,
      unknownCostAssetCount,
      unrealizedGain: overall.gain,
      averageConfidence: counted > 0 ? confidenceSum / counted : 0,
      byCategory,
    };
  }
}

/**
 * Portföydeki rakamların gerçekte nereden geldiğini özetler.
 *
 * Bu etiket eskiden ana sayfaya sabit yazılmıştı ("demo fiyat listesinden
 * geldi"), ama artık tek bir kaynak yok: aynı listede canlı maden fiyatı,
 * kullanıcının kendi girdiği rakam ve tahmin bir arada olabiliyor.
 * Değer gösterilen her yerde kaynağın doğru yazması kuralı gereği
 * etiketi değerlemelerin kendisinden türetiyoruz.
 */
export function describeValuationSources(valuations: ValuationSnapshot[]): string {
  const kinds = new Set(valuations.map((v) => v.source.kind));
  kinds.delete('unavailable');
  if (kinds.size === 0) return 'Henüz değer hesaplanmadı';

  const parts: string[] = [];
  if (kinds.has('metal-price')) parts.push('piyasa fiyatı');
  // Bağlantı yokken kullanılan fiyata "piyasa fiyatı" demiyoruz.
  if (kinds.has('stale-price')) parts.push('eski fiyat');
  if (kinds.has('user-declared') || kinds.has('user-three-prices')) parts.push('senin girdiklerin');
  if (kinds.has('estimated')) parts.push('tahmin');
  if (kinds.has('acquisition-fallback')) parts.push('alış fiyatı');

  if (parts.length === 1) {
    if (parts[0] === 'eski fiyat') return 'Bağlantı yok; rakamlar eski fiyatla hesaplandı';
    return `Rakamlar ${parts[0]} üzerinden hesaplandı`;
  }
  const last = parts.pop() as string;
  return `Rakamlar ${parts.join(', ')} ve ${last} karışımı`;
}

/** Canlı olmayan fiyatın ne olduğunu ve ne zamandan kaldığını söyler. */
function staleNote(quote: PriceQuote): string {
  const when = formatDate(quote.source.timestamp);
  return quote.freshness === 'last-known'
    ? `Bağlantı kurulamadı; en son ${when} tarihinde alınan fiyat kullanıldı`
    : `Bağlantı kurulamadı; uygulamadaki ${when} tarihli kayıtlı fiyat kullanıldı`;
}

function round(value: number): number {
  return Math.round(value);
}

function formatCost(value: number): string {
  return `${Math.round(value).toLocaleString('tr-TR')} ₺`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const valuationService: IValuationService = new ValuationServiceImpl();
export { LIQUIDITY as LIQUIDITY_PROFILES };
