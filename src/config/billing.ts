/**
 * Play Billing sabitleri.
 *
 * Ürün kimlikleri Play Console'da bu adlarla oluşturulacak. Play'in kuralı:
 * küçük harf, rakam, alt çizgi ve nokta; harf veya rakamla başlar.
 *
 * Bunlar gizli bilgi değil — pakete gömülüyorlar, mağazada herkese görünüyorlar.
 */

export const PACKAGE_NAME = 'com.kapametre.app';

export const SUBSCRIPTION_IDS = {
  monthly: 'kapametre.premium.monthly',
  yearly: 'kapametre.premium.yearly',
} as const;

export const ALL_SUBSCRIPTION_IDS: string[] = Object.values(SUBSCRIPTION_IDS);

/**
 * Satın alma akışının mağazadan yanıt beklediği üst sınır. Kullanıcı Play
 * penceresini açık unutursa söz sonsuza kadar asılı kalmasın diye var;
 * iptal/başarısızlık zaten hata dinleyicisinden geliyor.
 */
export const PURCHASE_TIMEOUT_MS = 180_000;

/**
 * Mağaza sorgusu için üst sınır. Ağ yoksa açılış ekranı burada kilitlenmesin.
 */
export const STORE_QUERY_TIMEOUT_MS = 12_000;
