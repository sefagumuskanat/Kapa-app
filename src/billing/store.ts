/**
 * Metro bu dosyayı kullanmıyor: platform uzantılarını (`store.native.ts`,
 * `store.web.ts`) kendisi seçiyor. Bu dosya sadece TypeScript `@/billing/store`
 * içe aktarmasını çözebilsin diye var.
 */
export * from './store.native';
