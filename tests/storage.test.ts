import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Depo testleri.
 *
 * Buradaki asıl derdimiz iki şey:
 *  1. Gizleme anahtarı değişmesin. XOR anahtarı değişirse kurulu cihazlardaki
 *     kayıtlar çözülemez, `read()` sessizce varsayılana döner ve kullanıcının
 *     listesi güncellemede silinmiş gibi olur. Aşağıdaki sabit zarf bunu
 *     kilitliyor: anahtar değişirse bu test düşer.
 *  2. "Tüm verimi sil" sadece KAPAMETRE'nin anahtarlarını silsin, telefonun
 *     geri kalanına dokunmasın.
 */

const mem = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => mem.get(k) ?? null,
    setItem: async (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: async (k: string) => {
      mem.delete(k);
    },
    getAllKeys: async () => Array.from(mem.keys()),
  },
}));

import { localStore, ObfuscatedLocalStore, STORAGE_KEYS } from '@/data/storage';

beforeEach(() => {
  mem.clear();
});

describe('yerel depo', () => {
  it('yazılanı geri okuyor', async () => {
    await localStore.write('deneme', { a: 1, b: 'iki' });
    expect(await localStore.read('deneme', null)).toEqual({ a: 1, b: 'iki' });
  });

  it('kayıt düz metin durmuyor', async () => {
    await localStore.write('deneme', { gizli: 'çeyrek altın' });
    const raw = Array.from(mem.values())[0];
    expect(raw).toContain('kpm1:');
    expect(raw).not.toContain('çeyrek');
    expect(raw).not.toContain('gizli');
  });

  it('gizleme anahtarı değişmedi', async () => {
    // Bu zarf, mevcut anahtarla yazılmış {"n":42} kaydı. Anahtar değişirse
    // çözülemez ve test düşer — kasıtlı. Kurulu cihazlardaki veri bu anahtara
    // bağlı; değiştirmek kullanıcının listesini silmek demek.
    const store = new ObfuscatedLocalStore();
    await store.write('pin', { n: 42 });
    const envelope = mem.get('kapametre.v1.pin');
    expect(envelope).toBe('kpm1:EEMeQ1dRRg8=');
  });

  it('bozuk kayıtta çökmüyor, varsayılana dönüyor', async () => {
    mem.set('kapametre.v1.bozuk', 'kpm1:@@@bozuk@@@');
    expect(await localStore.read('bozuk', { güvenli: true })).toEqual({ güvenli: true });
  });

  it('tüm veriyi silmek yalnızca KAPAMETRE anahtarlarını siliyor', async () => {
    await localStore.write(STORAGE_KEYS.subscription, { tier: 'free' });
    mem.set('baska.uygulama.verisi', 'dokunma');

    const silinen = await localStore.wipeAll();

    expect(silinen).toBe(1);
    expect(mem.get('baska.uygulama.verisi')).toBe('dokunma');
  });
});
