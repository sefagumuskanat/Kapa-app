/**
 * Google Play Billing'in dar sarmalayıcısı.
 *
 * Amaç: `SubscriptionService` doğrudan expo-iap tiplerine bağlanmasın. Burada
 * sadece uygulamanın ihtiyaç duyduğu beş işlem var; geri kalan her şey (teklif
 * jetonları, olay dinleyicileri, işlem kapatma) bu dosyada kalıyor.
 *
 * Sunucu yok: satın alma doğrulaması cihazda, Play'in kendi yanıtına dayanıyor.
 * Bu, sunucu taraflı doğrulamadan daha zayıftır; projenin "arka uç yok" kararının
 * bilinçli sonucu. Gerçek bir doğrulama sunucusu eklenirse `finishTransaction`
 * çağrısı o doğrulamadan sonraya alınmalı.
 */
import {
  deepLinkToSubscriptions,
  endConnection,
  fetchProducts,
  finishTransaction,
  getActiveSubscriptions,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  restorePurchases as iapRestorePurchases,
} from 'expo-iap';

import { PACKAGE_NAME, PURCHASE_TIMEOUT_MS, STORE_QUERY_TIMEOUT_MS } from '@/config/billing';

export const billingAvailable = true;

export interface StoreProduct {
  productId: string;
  /** Mağazanın kendi biçimlendirdiği fiyat metni, ör. "₺149,00". */
  displayPrice: string;
  title: string;
  /** Android abonelik satın alması için gereken teklif jetonu. */
  offerToken: string | null;
}

export interface StorePurchase {
  productId: string;
  purchaseToken: string | null;
  transactionDate: number;
  autoRenewing: boolean;
}

let connected = false;

/** Bir sözü süreyle sınırlar; mağaza yanıt vermezse akış kilitlenmesin. */
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label}: mağaza yanıt vermedi.`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

export async function connect(): Promise<boolean> {
  if (connected) return true;
  try {
    await withTimeout(Promise.resolve(initConnection()), STORE_QUERY_TIMEOUT_MS, 'Bağlantı');
    connected = true;
  } catch {
    connected = false;
  }
  return connected;
}

export async function disconnect(): Promise<void> {
  if (!connected) return;
  try {
    await endConnection();
  } catch {
    /* kapanış hatası akışı etkilemiyor */
  }
  connected = false;
}

export async function loadSubscriptions(skus: string[]): Promise<StoreProduct[]> {
  if (!(await connect())) return [];
  try {
    const raw = await withTimeout(
      Promise.resolve(fetchProducts({ skus, type: 'subs' })),
      STORE_QUERY_TIMEOUT_MS,
      'Ürün sorgusu',
    );
    const list = Array.isArray(raw) ? raw : [];
    return list.map((p) => {
      const product = p as {
        id?: string;
        displayPrice?: string;
        title?: string;
        subscriptionOffers?: { offerToken?: string | null; offerTokenAndroid?: string | null }[];
      };
      const offer = product.subscriptionOffers?.[0];
      return {
        productId: product.id ?? '',
        displayPrice: product.displayPrice ?? '',
        title: product.title ?? '',
        offerToken: offer?.offerToken ?? offer?.offerTokenAndroid ?? null,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Satın almayı başlatır ve sonucu bekler.
 *
 * expo-iap sonucu dönüş değeriyle değil olay dinleyicisiyle veriyor; burada o
 * olay söze çevriliyor. Dinleyiciler her çıkışta kaldırılıyor, yoksa ikinci
 * satın almada eski dinleyici de tetikleniyor.
 */
export async function buy(productId: string, offerToken: string | null): Promise<StorePurchase> {
  if (!(await connect())) throw new Error('Google Play faturalandırmasına bağlanılamadı.');

  return new Promise<StorePurchase>((resolve, reject) => {
    let done = false;
    const subs: { remove: () => void }[] = [];
    const timer = setTimeout(() => finish(() => reject(new Error('Satın alma zaman aşımına uğradı.'))), PURCHASE_TIMEOUT_MS);

    const finish = (action: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      subs.forEach((s) => {
        try {
          s.remove();
        } catch {
          /* dinleyici zaten kalkmış olabilir */
        }
      });
      action();
    };

    subs.push(
      purchaseUpdatedListener((purchase) => {
        const p = purchase as unknown as {
          id?: string;
          productId?: string;
          purchaseToken?: string | null;
          transactionDate?: number;
          isAutoRenewing?: boolean;
        };
        if (p.productId && p.productId !== productId) return;
        // Sunucu doğrulaması yok; Play'in verdiği satın alma doğrudan kapatılıyor.
        // Android'de 3 gün içinde kapatılmayan satın alma otomatik iade ediliyor.
        void (async () => {
          try {
            await finishTransaction({ purchase, isConsumable: false });
          } catch {
            /* kapatma hatası kullanıcıyı premium'dan etmemeli; Play yeniden deneyecek */
          }
          finish(() =>
            resolve({
              productId: p.productId ?? productId,
              purchaseToken: p.purchaseToken ?? null,
              transactionDate: p.transactionDate ?? Date.now(),
              autoRenewing: p.isAutoRenewing ?? true,
            }),
          );
        })();
      }),
    );

    subs.push(
      purchaseErrorListener((error) => {
        const message = (error as unknown as { message?: string }).message;
        finish(() => reject(new Error(message || 'Satın alma tamamlanmadı.')));
      }),
    );

    void (async () => {
      try {
        await requestPurchase({
          type: 'subs',
          request: {
            google: {
              skus: [productId],
              ...(offerToken ? { subscriptionOffers: [{ sku: productId, offerToken }] } : {}),
            },
            apple: { sku: productId },
          },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        finish(() => reject(new Error(message)));
      }
    })();
  });
}

/**
 * Aktif abonelikler.
 *
 * `null` = mağazaya soramadık (bağlantı yok, sorgu düştü). Boş dizi = sorduk,
 * aboneliği yok. Bu ayrım önemli: ikisini birbirine karıştırırsak ağı olmayan
 * bir abonenin premium'unu yanlışlıkla geri alırız.
 */
export async function activeSubscriptions(skus: string[]): Promise<StorePurchase[] | null> {
  if (!(await connect())) return null;
  try {
    const raw = await withTimeout(
      Promise.resolve(getActiveSubscriptions(skus)),
      STORE_QUERY_TIMEOUT_MS,
      'Abonelik sorgusu',
    );
    const list = Array.isArray(raw) ? raw : [];
    return list
      .filter((s) => (s as { isActive?: boolean }).isActive !== false)
      .map((s) => {
        const sub = s as {
          productId?: string;
          purchaseToken?: string | null;
          transactionDate?: number;
          autoRenewingAndroid?: boolean | null;
        };
        return {
          productId: sub.productId ?? '',
          purchaseToken: sub.purchaseToken ?? null,
          transactionDate: sub.transactionDate ?? Date.now(),
          autoRenewing: sub.autoRenewingAndroid ?? true,
        };
      });
  } catch {
    return null;
  }
}

/** Mağazadan geri yükleme: önce mağazaya senkronu söyler, sonra aktifleri okur. */
export async function restore(skus: string[]): Promise<StorePurchase[] | null> {
  if (!(await connect())) return null;
  try {
    await withTimeout(Promise.resolve(iapRestorePurchases()), STORE_QUERY_TIMEOUT_MS, 'Geri yükleme');
  } catch {
    /* senkron başarısızsa da aktifleri okumayı deniyoruz */
  }
  return activeSubscriptions(skus);
}

/**
 * Aboneliği uygulama içinden iptal etmek mümkün değil; Play'in kendi yönetim
 * ekranını açıyoruz. Google'ın kuralı da bu.
 */
export async function openManageSubscriptions(productId: string): Promise<void> {
  await deepLinkToSubscriptions({ skuAndroid: productId, packageNameAndroid: PACKAGE_NAME });
}
