import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Abonelik testleri.
 *
 * Buradaki asıl derdimiz iki şey:
 *  1. Ödeyen kullanıcının premium'u yanlışlıkla elinden alınmasın. Mağazaya
 *     "soramadık" ile mağazanın "aboneliği yok" demesi aynı şey değil; bu ayrım
 *     karışırsa uçağa binen abone premium'unu kaybeder.
 *  2. Demo mağaza gerçekmiş gibi görünmesin. Fiyat mağazadan gelmediyse
 *     `priceFromStore` false kalmalı.
 *
 * Mağaza katmanı (`@/billing/store`) native modüle bağlı, o yüzden sahtesini
 * kuruyoruz. Test edilen şey mağaza değil, servisin mağazaya verdiği tepki.
 */

const storeMock = vi.hoisted(() => ({
  billingAvailable: true,
  loadSubscriptions: vi.fn(),
  activeSubscriptions: vi.fn(),
  restore: vi.fn(),
  buy: vi.fn(),
  openManageSubscriptions: vi.fn(),
}));

vi.mock('@/billing/store', () => storeMock);

vi.mock('@react-native-async-storage/async-storage', () => {
  const mem = new Map<string, string>();
  return {
    default: {
      getItem: async (k: string) => mem.get(k) ?? null,
      setItem: async (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: async (k: string) => {
        mem.delete(k);
      },
      getAllKeys: async () => Array.from(mem.keys()),
      clear: async () => {
        mem.clear();
      },
    },
  };
});

import { ALL_SUBSCRIPTION_IDS, SUBSCRIPTION_IDS } from '@/config/billing';
import { localStore, STORAGE_KEYS } from '@/data/storage';
import {
  FREE_ENTITLEMENT,
  PlaySubscriptionService,
  PRODUCTS,
  SubscriptionGateway,
} from '@/services/SubscriptionService';
import type { SubscriptionEntitlement } from '@/types';

const storePrice = (productId: string, displayPrice: string) => ({
  productId,
  displayPrice,
  title: 'KAPAMETRE Premium',
  offerToken: 'offer-' + productId,
});

const premiumFromPlay: SubscriptionEntitlement = {
  tier: 'premium',
  active: true,
  productId: SUBSCRIPTION_IDS.yearly,
  renewsAt: null,
  source: 'play-billing',
  features: ['ad-free'],
};

const premiumFromDemo: SubscriptionEntitlement = {
  ...premiumFromPlay,
  source: 'mock-store',
};

beforeEach(async () => {
  vi.clearAllMocks();
  storeMock.billingAvailable = true;
  storeMock.loadSubscriptions.mockResolvedValue([]);
  storeMock.activeSubscriptions.mockResolvedValue(null);
  storeMock.restore.mockResolvedValue(null);
  await localStore.write(STORAGE_KEYS.subscription, FREE_ENTITLEMENT);
});

describe('ürün kimlikleri', () => {
  it("Play'in kimlik kurallarına uyuyor", () => {
    for (const id of ALL_SUBSCRIPTION_IDS) {
      // Play: küçük harf/rakam/alt çizgi/nokta, harf veya rakamla başlar.
      expect(id).toMatch(/^[a-z0-9][a-z0-9_.]*$/);
      expect(id.length).toBeLessThanOrEqual(40);
    }
    expect(new Set(ALL_SUBSCRIPTION_IDS).size).toBe(ALL_SUBSCRIPTION_IDS.length);
  });

  it('ekrandaki ürünler mağaza kimlikleriyle birebir aynı', () => {
    expect(PRODUCTS.map((p) => p.productId).sort()).toEqual([...ALL_SUBSCRIPTION_IDS].sort());
  });

  it('yer tutucu fiyatlar mağaza fiyatı gibi görünmüyor', () => {
    expect(PRODUCTS.every((p) => p.priceFromStore === false)).toBe(true);
  });
});

describe('hak uzlaştırma', () => {
  it('mağazaya sorulamadıysa premium elinden alınmıyor', async () => {
    await localStore.write(STORAGE_KEYS.subscription, premiumFromPlay);
    storeMock.activeSubscriptions.mockResolvedValue(null); // soramadık

    const result = await new PlaySubscriptionService().getEntitlement();

    expect(result.active).toBe(true);
    expect(result.source).toBe('play-billing');
  });

  it('mağaza "aboneliği yok" dediyse Play hakkı geri alınıyor', async () => {
    await localStore.write(STORAGE_KEYS.subscription, premiumFromPlay);
    storeMock.activeSubscriptions.mockResolvedValue([]); // sorduk, yok

    const result = await new PlaySubscriptionService().getEntitlement();

    expect(result.active).toBe(false);
    expect(result.tier).toBe('free');
  });

  it('demo mağazadan açılmış premium Play sorgusuyla silinmiyor', async () => {
    await localStore.write(STORAGE_KEYS.subscription, premiumFromDemo);
    storeMock.activeSubscriptions.mockResolvedValue([]);

    const result = await new PlaySubscriptionService().getEntitlement();

    expect(result.active).toBe(true);
    expect(result.source).toBe('mock-store');
  });

  it('mağazadaki abonelik yerel kaydı eziyor', async () => {
    await localStore.write(STORAGE_KEYS.subscription, FREE_ENTITLEMENT);
    storeMock.activeSubscriptions.mockResolvedValue([
      { productId: SUBSCRIPTION_IDS.monthly, purchaseToken: 't', transactionDate: 1, autoRenewing: true },
    ]);

    const result = await new PlaySubscriptionService().getEntitlement();

    expect(result.active).toBe(true);
    expect(result.productId).toBe(SUBSCRIPTION_IDS.monthly);
    expect(result.source).toBe('play-billing');
  });

  it('yenilenme tarihi uydurulmuyor', async () => {
    storeMock.activeSubscriptions.mockResolvedValue([
      { productId: SUBSCRIPTION_IDS.yearly, purchaseToken: 't', transactionDate: 1, autoRenewing: true },
    ]);

    const result = await new PlaySubscriptionService().getEntitlement();

    // Play Android tarafında yenilenme tarihi vermiyor; null kalmalı.
    expect(result.renewsAt).toBeNull();
  });
});

describe('mağaza seçimi', () => {
  it('mağaza yoksa demo mağazaya düşüyor', async () => {
    storeMock.billingAvailable = false;
    const gateway = new SubscriptionGateway();

    const status = await gateway.prepare();

    expect(status.kind).toBe('mock-store');
    expect(storeMock.loadSubscriptions).not.toHaveBeenCalled();
  });

  it('TEST kurulumunda ürünler Play\'de yoksa demo mağazaya düşüyor', async () => {
    storeMock.loadSubscriptions.mockResolvedValue([]);
    const gateway = new SubscriptionGateway(true);

    const status = await gateway.prepare();

    expect(status.kind).toBe('mock-store');
    expect(status.products.every((p) => p.priceFromStore === false)).toBe(true);
  });

  describe('yayın sürümü (demo kapalı)', () => {
    it('mağaza cevap vermezse demo mağazaya DÜŞMÜYOR', async () => {
      storeMock.loadSubscriptions.mockResolvedValue([]);
      const gateway = new SubscriptionGateway(false);

      const status = await gateway.prepare();

      expect(status.kind).toBe('unavailable');
    });

    it('mağaza yokken "satın al" bedava premium vermiyor', async () => {
      storeMock.loadSubscriptions.mockResolvedValue([]);
      storeMock.buy.mockRejectedValue(new Error('Mağazaya ulaşılamadı'));
      const gateway = new SubscriptionGateway(false);
      await gateway.prepare();

      await expect(gateway.purchase(SUBSCRIPTION_IDS.monthly)).rejects.toThrow();
      expect((await gateway.getEntitlement()).active).toBe(false);
    });

    it('mağaza sonradan gelirse yeniden yokluyor, gerçek mağazaya geçiyor', async () => {
      storeMock.loadSubscriptions.mockResolvedValueOnce([]);
      const gateway = new SubscriptionGateway(false);
      expect((await gateway.prepare()).kind).toBe('unavailable');

      storeMock.loadSubscriptions.mockResolvedValue([storePrice(SUBSCRIPTION_IDS.monthly, '₺149,99')]);
      expect((await gateway.prepare()).kind).toBe('play-billing');
    });

    it('demo mağazadan kalma premium geçersiz sayılıyor', async () => {
      await localStore.write(STORAGE_KEYS.subscription, premiumFromDemo);
      storeMock.activeSubscriptions.mockResolvedValue([]);
      const gateway = new SubscriptionGateway(false);

      const entitlement = await gateway.getEntitlement();

      expect(entitlement.active).toBe(false);
      expect((await localStore.read(STORAGE_KEYS.subscription, FREE_ENTITLEMENT)).active).toBe(false);
    });

    it('Play\'den gelen premium\'a dokunmuyor', async () => {
      await localStore.write(STORAGE_KEYS.subscription, premiumFromPlay);
      storeMock.activeSubscriptions.mockResolvedValue(null);
      const gateway = new SubscriptionGateway(false);

      expect((await gateway.getEntitlement()).active).toBe(true);
    });
  });

  it('mağaza fiyat döndürürse gerçek mağaza kullanılıyor', async () => {
    storeMock.loadSubscriptions.mockResolvedValue([
      storePrice(SUBSCRIPTION_IDS.monthly, '₺149,00'),
      storePrice(SUBSCRIPTION_IDS.yearly, '₺1.190,00'),
    ]);
    const gateway = new SubscriptionGateway();

    const status = await gateway.prepare();

    expect(status.kind).toBe('play-billing');
    expect(status.products.find((p) => p.productId === SUBSCRIPTION_IDS.monthly)?.priceLabel).toBe(
      '₺149,00',
    );
    expect(status.products.every((p) => p.priceFromStore)).toBe(true);
  });

  it('mağaza bir kez yoklanıyor', async () => {
    storeMock.loadSubscriptions.mockResolvedValue([storePrice(SUBSCRIPTION_IDS.monthly, '₺149,00')]);
    const gateway = new SubscriptionGateway();

    await Promise.all([gateway.prepare(), gateway.prepare()]);
    await gateway.prepare();

    expect(storeMock.loadSubscriptions).toHaveBeenCalledTimes(1);
  });
});

describe('satın alma', () => {
  it('mağazaya teklif jetonuyla gidiyor', async () => {
    storeMock.loadSubscriptions.mockResolvedValue([storePrice(SUBSCRIPTION_IDS.yearly, '₺1.190,00')]);
    storeMock.buy.mockResolvedValue({
      productId: SUBSCRIPTION_IDS.yearly,
      purchaseToken: 'token',
      transactionDate: Date.now(),
      autoRenewing: true,
    });
    const service = new PlaySubscriptionService();

    const entitlement = await service.purchase(SUBSCRIPTION_IDS.yearly);

    expect(storeMock.buy).toHaveBeenCalledWith(
      SUBSCRIPTION_IDS.yearly,
      'offer-' + SUBSCRIPTION_IDS.yearly,
    );
    expect(entitlement.active).toBe(true);
    expect(entitlement.source).toBe('play-billing');
  });

  it('mağaza hatası yutulmuyor', async () => {
    storeMock.loadSubscriptions.mockResolvedValue([storePrice(SUBSCRIPTION_IDS.yearly, '₺1.190,00')]);
    storeMock.buy.mockRejectedValue(new Error('Satın alma tamamlanmadı.'));
    const service = new PlaySubscriptionService();

    await expect(service.purchase(SUBSCRIPTION_IDS.yearly)).rejects.toThrow(
      'Satın alma tamamlanmadı.',
    );
    const stored = await localStore.read(STORAGE_KEYS.subscription, FREE_ENTITLEMENT);
    expect(stored.active).toBe(false);
  });

  it('iptal uygulama içinde değil, Play\'de yapılıyor', async () => {
    await localStore.write(STORAGE_KEYS.subscription, premiumFromPlay);
    const service = new PlaySubscriptionService();

    const result = await service.cancel();

    expect(storeMock.openManageSubscriptions).toHaveBeenCalledWith(SUBSCRIPTION_IDS.yearly);
    // Hak durumu değişmiyor: iptali mağaza işler, biz kendi kaydımızı silmeyiz.
    expect(result.active).toBe(true);
  });
});
