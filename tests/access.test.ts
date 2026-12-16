import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Erişim kodu testleri.
 *
 * Play incelemecisi koda güveniyor: kod tutmazsa premium'u göremez ve uygulama
 * reddedilir. Öte yandan kodla açılan premium yayın sürümünde de ayakta
 * kalmalı; mağaza "bu hesapta abonelik yok" diyecek (incelemeci satın almadı)
 * ve demo kapısı devrede olacak.
 *
 * Gerçek kod depoda yok; burada özetini bildiğimiz bir deneme kodu kullanılıyor.
 */

const TEST_CODE = 'KAPA-TEST-KODU-2345';
const TEST_DIGEST = 'cd947ab296ce5d7071dd919c181c6a060104ab45d6671de0e7297bfe9e12274b';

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

// Servis gerçek özet listesine bakıyor; testte deneme kodunun özetini veriyoruz.
vi.mock('@/config/access', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/access')>();
  return {
    ...actual,
    isValidAccessCode: (input: string) => actual.isValidAccessCode(input, [TEST_DIGEST]),
  };
});

import { SUBSCRIPTION_IDS } from '@/config/billing';
import { localStore, STORAGE_KEYS } from '@/data/storage';
import { FREE_ENTITLEMENT, SubscriptionGateway } from '@/services/SubscriptionService';
import type { SubscriptionEntitlement } from '@/types';
import { sha256Hex } from '@/utils/sha256';

const storePrice = (productId: string, displayPrice: string) => ({
  productId,
  displayPrice,
  title: 'KAPAMETRE Premium',
  offerToken: 'offer-' + productId,
});

beforeEach(async () => {
  vi.clearAllMocks();
  storeMock.billingAvailable = true;
  storeMock.loadSubscriptions.mockResolvedValue([storePrice(SUBSCRIPTION_IDS.yearly, '₺1.189,99')]);
  storeMock.activeSubscriptions.mockResolvedValue([]);
  storeMock.restore.mockResolvedValue([]);
  await localStore.write(STORAGE_KEYS.subscription, FREE_ENTITLEMENT);
});

describe('sha256', () => {
  it('bilinen özetleri veriyor', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('Türkçe harf ve emojiyi UTF-8 olarak özetliyor', () => {
    expect(sha256Hex('çğış ₺ 😀')).toBe(
      'd79c8ef6ddc920b360ae6f646df6a9752198560a61783c5a077ca3b6c84ecaaf',
    );
  });

  it('bir bloktan uzun metinde de doğru', () => {
    // 56 baytlık sınır: dolgu ikinci bloğa taşar.
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
    expect(sha256Hex('a'.repeat(1000))).toBe(
      '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3',
    );
  });
});

describe('erişim kodu doğrulama', () => {
  it('yazım farkları kodu bozmuyor', async () => {
    const { isValidAccessCode } = await vi.importActual<typeof import('@/config/access')>(
      '@/config/access',
    );
    const digests = [TEST_DIGEST];
    expect(isValidAccessCode(TEST_CODE, digests)).toBe(true);
    expect(isValidAccessCode('kapa test kodu 2345', digests)).toBe(true);
    expect(isValidAccessCode('  KAPATESTKODU2345 ', digests)).toBe(true);
  });

  it('yanlış, eksik ya da boş kod tutmuyor', async () => {
    const { isValidAccessCode } = await vi.importActual<typeof import('@/config/access')>(
      '@/config/access',
    );
    const digests = [TEST_DIGEST];
    expect(isValidAccessCode('KAPA-TEST-KODU-2346', digests)).toBe(false);
    expect(isValidAccessCode('KAPA-TEST', digests)).toBe(false);
    expect(isValidAccessCode('', digests)).toBe(false);
  });

  it('depodaki gerçek özet listesi deneme kodunu kabul etmiyor', async () => {
    const { isValidAccessCode } = await vi.importActual<typeof import('@/config/access')>(
      '@/config/access',
    );
    // Deneme kodu bu dosyada açık yazıyor; gerçek uygulamada işe yaramamalı.
    expect(isValidAccessCode(TEST_CODE)).toBe(false);
  });
});

describe('kodla açılan premium (yayın sürümü)', () => {
  it('doğru kod premium açıyor ve kaydediliyor', async () => {
    const gateway = new SubscriptionGateway(false);

    const result = await gateway.redeemAccessCode(TEST_CODE);

    expect(result?.active).toBe(true);
    expect(result?.tier).toBe('premium');
    expect(result?.source).toBe('access-code');
    expect(result?.features).toEqual(expect.arrayContaining(['auto-pricing', 'ad-free']));
    const stored = await localStore.read<SubscriptionEntitlement>(
      STORAGE_KEYS.subscription,
      FREE_ENTITLEMENT,
    );
    expect(stored.source).toBe('access-code');
    expect(storeMock.buy).not.toHaveBeenCalled();
  });

  it('yanlış kod hiçbir şeyi değiştirmiyor', async () => {
    const gateway = new SubscriptionGateway(false);

    expect(await gateway.redeemAccessCode('KAPA-YANLIS-KOD-0000')).toBeNull();

    const stored = await localStore.read<SubscriptionEntitlement>(
      STORAGE_KEYS.subscription,
      FREE_ENTITLEMENT,
    );
    expect(stored.active).toBe(false);
  });

  it('mağaza "abonelik yok" dese de premium duruyor', async () => {
    const gateway = new SubscriptionGateway(false);
    await gateway.prepare();
    await gateway.redeemAccessCode(TEST_CODE);

    // Uygulama yeniden açıldı: mağazaya soruluyor, incelemecinin aboneliği yok.
    const afterRestart = await gateway.getEntitlement();
    expect(afterRestart.active).toBe(true);
    expect(afterRestart.source).toBe('access-code');

    const afterRestore = await gateway.restorePurchases();
    expect(afterRestore.active).toBe(true);
  });

  it('gerçek abonelik gelirse onun yerini alıyor', async () => {
    const gateway = new SubscriptionGateway(false);
    await gateway.prepare();
    await gateway.redeemAccessCode(TEST_CODE);
    storeMock.activeSubscriptions.mockResolvedValue([{ productId: SUBSCRIPTION_IDS.monthly }]);

    const entitlement = await gateway.getEntitlement();

    expect(entitlement.source).toBe('play-billing');
    expect(entitlement.productId).toBe(SUBSCRIPTION_IDS.monthly);
  });

  it('"kodu bırak" Play\'i açmıyor, hakkı siliyor', async () => {
    const gateway = new SubscriptionGateway(false);
    await gateway.prepare();
    await gateway.redeemAccessCode(TEST_CODE);

    const result = await gateway.cancel();

    expect(result.active).toBe(false);
    expect(storeMock.openManageSubscriptions).not.toHaveBeenCalled();
    expect((await gateway.getEntitlement()).active).toBe(false);
  });
});
