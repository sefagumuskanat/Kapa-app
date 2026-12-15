import {
  activeSubscriptions,
  billingAvailable,
  buy,
  loadSubscriptions,
  openManageSubscriptions,
  restore,
  type StoreProduct,
} from '@/billing/store';
import { ALL_SUBSCRIPTION_IDS, SUBSCRIPTION_IDS } from '@/config/billing';
import { localStore, STORAGE_KEYS } from '@/data/storage';
import { PremiumFeature, SubscriptionEntitlement } from '@/types';

/**
 * SubscriptionService.
 *
 * İki arka uç var:
 *  - `play-billing`: gerçek Google Play aboneliği (expo-iap).
 *  - `mock-store`: demo mağaza. Mağaza yokken (web, emülatör, Play'den
 *    kurulmamış APK) ya da ürünler Play'de henüz tanımlı değilken devreye girer.
 *
 * Hangisinin çalıştığı `prepare()` ile belli oluyor ve ekranda yazıyor; demo
 * mağazayı gerçekmiş gibi göstermiyoruz.
 */

export type StoreKind = 'play-billing' | 'mock-store';

export interface SubscriptionProduct {
  productId: string;
  title: string;
  priceLabel: string;
  periodLabel: string;
  badge?: string;
  savingLabel?: string;
  /** true ise fiyat mağazadan geldi; false ise aşağıdaki yer tutucu. */
  priceFromStore: boolean;
}

/**
 * Mağaza erişilemediğinde gösterilen yer tutucu fiyatlar. Mağaza fiyatı iddiası
 * taşımaz; `priceFromStore` false olduğunda ekran bunu açıkça söylüyor.
 */
export const PRODUCTS: SubscriptionProduct[] = [
  {
    productId: SUBSCRIPTION_IDS.monthly,
    title: 'Aylık',
    priceLabel: '₺149',
    periodLabel: '/ay',
    priceFromStore: false,
  },
  {
    productId: SUBSCRIPTION_IDS.yearly,
    title: 'Yıllık',
    priceLabel: '₺1.190',
    periodLabel: '/yıl',
    badge: 'En popüler',
    savingLabel: '2 ay hediye',
    priceFromStore: false,
  },
];

export const PREMIUM_FEATURES: { key: PremiumFeature; title: string; description: string }[] = [
  {
    key: 'detailed-rank',
    title: 'Detaylı sıralama',
    description: 'Kohort içindeki dilimini ve zaman içindeki değişimini gör.',
  },
  {
    key: 'valuation-history',
    title: 'Değerleme geçmişi',
    description: 'Varlıklarının 3 senaryolu değer geçmişini sakla ve karşılaştır.',
  },
  {
    key: 'unlimited-assets',
    title: 'Sınırsız varlık',
    description: 'Ücretsiz kademedeki varlık sınırı kalkar.',
  },
  {
    key: 'ad-free',
    title: 'Reklamsız',
    description: 'Tüm reklam alanları kapanır.',
  },
  {
    key: 'export-report',
    title: 'Rapor dışa aktarma',
    description: 'Portföy özetini cihazında dosya olarak oluştur.',
  },
];

export const FREE_ASSET_LIMIT = 25;

const ALL_FEATURES = PREMIUM_FEATURES.map((f) => f.key);

const FREE_ENTITLEMENT: SubscriptionEntitlement = {
  tier: 'free',
  active: false,
  productId: null,
  renewsAt: null,
  source: 'mock-store',
  features: [],
};

export interface StoreStatus {
  kind: StoreKind;
  products: SubscriptionProduct[];
}

export interface ISubscriptionService {
  /** Mağazayı yoklar, ürünleri çeker. Ekran açılırken çağrılıyor. */
  prepare(): Promise<StoreStatus>;
  getEntitlement(): Promise<SubscriptionEntitlement>;
  purchase(productId: string): Promise<SubscriptionEntitlement>;
  restorePurchases(): Promise<SubscriptionEntitlement>;
  /** Play'de iptal uygulama içinden yapılamaz; gerçek mağazada Play'e yönlendirir. */
  cancel(): Promise<SubscriptionEntitlement>;
  listProducts(): SubscriptionProduct[];
  hasFeature(entitlement: SubscriptionEntitlement, feature: PremiumFeature): boolean;
}

const simulateLatency = (ms = 700) => new Promise((resolve) => setTimeout(resolve, ms));

function premiumEntitlement(
  productId: string,
  source: SubscriptionEntitlement['source'],
  renewsAt: string | null,
): SubscriptionEntitlement {
  return {
    tier: 'premium',
    active: true,
    productId,
    renewsAt,
    source,
    features: ALL_FEATURES,
  };
}

/** Mağazadan gelen ürünü ekranın beklediği biçime çevirir. */
function toProduct(store: StoreProduct): SubscriptionProduct {
  const fallback = PRODUCTS.find((p) => p.productId === store.productId);
  const yearly = store.productId === SUBSCRIPTION_IDS.yearly;
  return {
    productId: store.productId,
    title: fallback?.title ?? (yearly ? 'Yıllık' : 'Aylık'),
    priceLabel: store.displayPrice || (fallback?.priceLabel ?? ''),
    periodLabel: fallback?.periodLabel ?? (yearly ? '/yıl' : '/ay'),
    badge: fallback?.badge,
    savingLabel: fallback?.savingLabel,
    priceFromStore: Boolean(store.displayPrice),
  };
}

/**
 * Demo mağaza. Gerçek ödeme almaz; yerelde premium açar.
 * Mağaza bulunamadığında devreye girer ve ekranda "demo" diye görünür.
 */
class MockSubscriptionService implements ISubscriptionService {
  async prepare(): Promise<StoreStatus> {
    return { kind: 'mock-store', products: PRODUCTS };
  }

  async getEntitlement(): Promise<SubscriptionEntitlement> {
    return localStore.read<SubscriptionEntitlement>(STORAGE_KEYS.subscription, FREE_ENTITLEMENT);
  }

  async purchase(productId: string): Promise<SubscriptionEntitlement> {
    await simulateLatency();
    const product = PRODUCTS.find((p) => p.productId === productId);
    if (!product) throw new Error('Ürün bulunamadı.');

    const renews = new Date();
    if (productId === SUBSCRIPTION_IDS.yearly) renews.setFullYear(renews.getFullYear() + 1);
    else renews.setMonth(renews.getMonth() + 1);

    const entitlement = premiumEntitlement(productId, 'mock-store', renews.toISOString());
    await localStore.write(STORAGE_KEYS.subscription, entitlement);
    return entitlement;
  }

  async restorePurchases(): Promise<SubscriptionEntitlement> {
    await simulateLatency(900);
    // Mağaza yok; yerel kaydı döner.
    return this.getEntitlement();
  }

  async cancel(): Promise<SubscriptionEntitlement> {
    await simulateLatency(400);
    await localStore.write(STORAGE_KEYS.subscription, FREE_ENTITLEMENT);
    return FREE_ENTITLEMENT;
  }

  listProducts(): SubscriptionProduct[] {
    return PRODUCTS;
  }

  hasFeature(entitlement: SubscriptionEntitlement, feature: PremiumFeature): boolean {
    return entitlement.active && entitlement.features.includes(feature);
  }
}

/** Gerçek Google Play aboneliği. */
class PlaySubscriptionService implements ISubscriptionService {
  private products: SubscriptionProduct[] = PRODUCTS;
  private offers = new Map<string, string | null>();

  async prepare(): Promise<StoreStatus> {
    const store = await loadSubscriptions(ALL_SUBSCRIPTION_IDS);
    if (store.length) {
      this.products = store.map(toProduct);
      this.offers = new Map(store.map((s) => [s.productId, s.offerToken]));
    }
    return { kind: 'play-billing', products: this.products };
  }

  async getEntitlement(): Promise<SubscriptionEntitlement> {
    const cached = await localStore.read<SubscriptionEntitlement>(
      STORAGE_KEYS.subscription,
      FREE_ENTITLEMENT,
    );
    const live = await activeSubscriptions(ALL_SUBSCRIPTION_IDS);
    // null = mağazaya soramadık. Önbelleği koruyoruz; ağı olmayan abonenin
    // premium'unu elinden almıyoruz.
    if (live === null) return cached;
    return this.reconcile(live, cached);
  }

  async purchase(productId: string): Promise<SubscriptionEntitlement> {
    if (!this.offers.size) await this.prepare();
    const purchase = await buy(productId, this.offers.get(productId) ?? null);
    const entitlement = premiumEntitlement(purchase.productId, 'play-billing', null);
    await localStore.write(STORAGE_KEYS.subscription, entitlement);
    return entitlement;
  }

  async restorePurchases(): Promise<SubscriptionEntitlement> {
    const cached = await localStore.read<SubscriptionEntitlement>(
      STORAGE_KEYS.subscription,
      FREE_ENTITLEMENT,
    );
    const live = await restore(ALL_SUBSCRIPTION_IDS);
    if (live === null) return cached;
    return this.reconcile(live, cached);
  }

  /**
   * Play'de abonelik uygulama içinden iptal edilemiyor (Google'ın kuralı).
   * Mağazanın yönetim ekranını açıyoruz; hak durumu değişmeden dönüyor.
   */
  async cancel(): Promise<SubscriptionEntitlement> {
    const current = await localStore.read<SubscriptionEntitlement>(
      STORAGE_KEYS.subscription,
      FREE_ENTITLEMENT,
    );
    if (current.productId) await openManageSubscriptions(current.productId);
    return current;
  }

  listProducts(): SubscriptionProduct[] {
    return this.products;
  }

  hasFeature(entitlement: SubscriptionEntitlement, feature: PremiumFeature): boolean {
    return entitlement.active && entitlement.features.includes(feature);
  }

  /** Mağazanın söylediğini yerel kayıtla uzlaştırır; mağaza üstün. */
  private async reconcile(
    live: { productId: string }[],
    cached: SubscriptionEntitlement,
  ): Promise<SubscriptionEntitlement> {
    if (live.length) {
      const entitlement = premiumEntitlement(live[0].productId, 'play-billing', null);
      await localStore.write(STORAGE_KEYS.subscription, entitlement);
      return entitlement;
    }
    // Mağaza "aboneliği yok" dedi. Play'den gelen bir hakkı geri alıyoruz;
    // demo mağazadan açılmış premium'a dokunmuyoruz (o zaten demo diye yazıyor).
    if (cached.source === 'play-billing' && cached.active) {
      await localStore.write(STORAGE_KEYS.subscription, FREE_ENTITLEMENT);
      return FREE_ENTITLEMENT;
    }
    return cached;
  }
}

/**
 * Hangi arka ucun çalışacağına ilk `prepare()` çağrısında karar verir:
 * mağaza var ve ürünler tanımlıysa Play, aksi halde demo.
 *
 * Neden böyle: Play Console'da ürünler tanımlanmadan önce (ya da Play'den
 * kurulmamış bir APK'da) gerçek satın alma hata verir. Bu durumda uygulamanın
 * çalışmaya devam etmesi, ama "demo" dediğini bilmesi gerekiyor.
 */
class SubscriptionGateway implements ISubscriptionService {
  private readonly play = new PlaySubscriptionService();
  private readonly mock = new MockSubscriptionService();
  private active: ISubscriptionService = billingAvailable ? this.play : this.mock;
  private resolved: StoreStatus | null = null;
  private pending: Promise<StoreStatus> | null = null;

  async prepare(): Promise<StoreStatus> {
    if (this.resolved) return this.resolved;
    this.pending ??= this.resolveOnce();
    return this.pending;
  }

  private async resolveOnce(): Promise<StoreStatus> {
    if (!billingAvailable) {
      this.active = this.mock;
      this.resolved = await this.mock.prepare();
      return this.resolved;
    }
    const status = await this.play.prepare();
    const hasStorePrices = status.products.some((p) => p.priceFromStore);
    this.active = hasStorePrices ? this.play : this.mock;
    this.resolved = hasStorePrices ? status : await this.mock.prepare();
    return this.resolved;
  }

  get storeKind(): StoreKind {
    return this.resolved?.kind ?? (billingAvailable ? 'play-billing' : 'mock-store');
  }

  getEntitlement(): Promise<SubscriptionEntitlement> {
    return this.active.getEntitlement();
  }

  purchase(productId: string): Promise<SubscriptionEntitlement> {
    return this.active.purchase(productId);
  }

  restorePurchases(): Promise<SubscriptionEntitlement> {
    return this.active.restorePurchases();
  }

  cancel(): Promise<SubscriptionEntitlement> {
    return this.active.cancel();
  }

  listProducts(): SubscriptionProduct[] {
    return this.active.listProducts();
  }

  hasFeature(entitlement: SubscriptionEntitlement, feature: PremiumFeature): boolean {
    return entitlement.active && entitlement.features.includes(feature);
  }
}

export const subscriptionService = new SubscriptionGateway();
export { FREE_ENTITLEMENT, MockSubscriptionService, PlaySubscriptionService, SubscriptionGateway };
