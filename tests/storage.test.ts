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

describe('liste okuması: "yok" ile "okunamadı" ayrı', () => {
  it('kayıt hiç yoksa varsayılanı döner', async () => {
    expect(await localStore.readStrict(STORAGE_KEYS.assets, [])).toEqual([]);
  });

  it('sağlam kaydı okur', async () => {
    await localStore.write(STORAGE_KEYS.assets, [{ id: 'a1' }]);
    expect(await localStore.readStrict(STORAGE_KEYS.assets, [])).toEqual([{ id: 'a1' }]);
  });

  it('bozuk kayıtta boş liste dönmez, hata atar ve kaydı kenara alır', async () => {
    await localStore.write(STORAGE_KEYS.assets, [{ id: 'a1' }]);
    const key = Array.from(mem.keys())[0];
    const broken = `${mem.get(key)?.slice(0, 20)}`;
    mem.set(key, broken);

    await expect(localStore.readStrict(STORAGE_KEYS.assets, [])).rejects.toMatchObject({
      name: 'StorageReadError',
      reason: 'corrupt',
    });
    // Asıl kayıt yerinde, bir kopyası da kenarda.
    expect(mem.get(key)).toBe(broken);
    expect(mem.get(`${key}.bozuk`)).toBe(broken);
  });

  it('depoya ulaşılamıyorsa boş liste dönmez, hata atar', async () => {
    const store = new ObfuscatedLocalStore({
      getItem: async () => {
        throw new Error('disk dolu');
      },
      setItem: async () => undefined,
      removeItem: async () => undefined,
      getAllKeys: async () => [],
    });

    await expect(store.readStrict(STORAGE_KEYS.assets, [])).rejects.toMatchObject({
      reason: 'unavailable',
    });
    // Eski gevşek okuma aynı durumda sessizce boş liste veriyordu.
    expect(await store.read(STORAGE_KEYS.assets, [])).toEqual([]);
  });

  it('"her şeyi sil" kenara alınan kopyayı da siler', async () => {
    await localStore.write(STORAGE_KEYS.assets, [{ id: 'a1' }]);
    const key = Array.from(mem.keys())[0];
    mem.set(key, 'kpm1:%%%');
    await localStore.readStrict(STORAGE_KEYS.assets, []).catch(() => undefined);
    expect(mem.size).toBe(2);

    await localStore.wipeAll();
    expect(mem.size).toBe(0);
  });
});
