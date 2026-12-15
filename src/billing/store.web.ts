/**
 * Web karşılığı: mağaza yok.
 *
 * `dist-offline` gerçek bir teslimat (kurulumsuz çalışan sürüm). Orada satın
 * alma başlatılamaz; `billingAvailable` false olduğu için SubscriptionService
 * demo mağazaya düşüyor ve ekran bunu açıkça yazıyor.
 */

export const billingAvailable = false;

export interface StoreProduct {
  productId: string;
  displayPrice: string;
  title: string;
  offerToken: string | null;
}

export interface StorePurchase {
  productId: string;
  purchaseToken: string | null;
  transactionDate: number;
  autoRenewing: boolean;
}

export async function connect(): Promise<boolean> {
  return false;
}

export async function disconnect(): Promise<void> {}

export async function loadSubscriptions(): Promise<StoreProduct[]> {
  return [];
}

export async function buy(): Promise<StorePurchase> {
  throw new Error('Bu sürümde mağaza yok.');
}

/** `null` = mağazaya soramadık. Web'de mağaza hiç yok, yani hep null. */
export async function activeSubscriptions(): Promise<StorePurchase[] | null> {
  return null;
}

export async function restore(): Promise<StorePurchase[] | null> {
  return null;
}

export async function openManageSubscriptions(): Promise<void> {}
