/**
 * Bu kurulum bir deneme kurulumu mu?
 *
 * Deneme kurulumunda iki şey açık: parasız premium veren demo mağaza ve
 * Ayarlar'daki "Demo" bölümü (örnek listeyi yükle, internetsiz gibi yap).
 * Mağazaya çıkan sürümde ikisi de KAPALI olmalı: denetimde gördük ki yayın
 * derlemesi Play'e ulaşamayınca demo mağazaya düşüyor, "Premium'a geç"e
 * basan herkese bedava ve kalıcı premium veriyordu.
 *
 * Açık olduğu yerler:
 *  - geliştirme (`__DEV__`),
 *  - tarayıcıda çalışan önizleme paketi (orada gerçek mağaza zaten yok),
 *  - bilerek işaretlenmiş test APK'sı: derlerken EXPO_PUBLIC_DEMO_STORE=1.
 *
 * Play'e yüklenecek paket bu değişken OLMADAN derlenir.
 */
const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
const isWeb = typeof document !== 'undefined';

export const DEMO_BUILD: boolean = isDev || isWeb || process.env.EXPO_PUBLIC_DEMO_STORE === '1';
