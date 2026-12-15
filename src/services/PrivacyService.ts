import { localStore, STORAGE_KEYS } from '@/data/storage';

/**
 * PrivacyService (gizlilik merkezi mantığı).
 *
 * Şifreleme YOKTUR; depo katmanı XOR ile gizleme yapıyor (bkz. storage.ts).
 * Ayarlar ekranı bunu kullanıcıya olduğu gibi söylüyor.
 *
 * Mimari taahhütler:
 *  - Varlık verisi cihazda kalır.
 *  - Sunucuya yalnızca kategori/birim düzeyinde minimal fiyat sorgusu gider.
 *  - Analitik ve reklam katmanları varlık verisine erişemez.
 */

export interface PrivacyPreferences {
  /**
   * Reklam tercihi burada YOK: ücretsiz kademede kapatılamaz, premium'da
   * zaten gösterilmez. Bkz. AdService.
   */
  biometricLockEnabled: boolean;
  /** Ürün analitiği — asla varlık verisi içermez. */
  anonymousDiagnosticsEnabled: boolean;
  ageGatePassed: boolean;
  currency: 'TRY';
}

export const DEFAULT_PREFERENCES: PrivacyPreferences = {
  biometricLockEnabled: false,
  anonymousDiagnosticsEnabled: false,
  ageGatePassed: false,
  currency: 'TRY',
};

export interface DataInventoryEntry {
  key: string;
  label: string;
  location: 'device' | 'server';
  description: string;
}

export interface IPrivacyService {
  getPreferences(): Promise<PrivacyPreferences>;
  updatePreferences(patch: Partial<PrivacyPreferences>): Promise<PrivacyPreferences>;
  /** Cihazdaki tüm KAPAMETRE verisini siler. Geri alınamaz. */
  deleteAllLocalData(): Promise<{ removedKeys: number }>;
  /** Biyometrik kilit stub'ı — gerçek üründe LocalAuthentication'a bağlanır. */
  authenticateWithBiometrics(): Promise<{ success: boolean; reason: string }>;
  /** Şifreleme durumunu UI'da göstermek için. */
  getEncryptionStatus(): { algorithm: string; keyLocation: string; isStub: boolean };
  getDataInventory(): DataInventoryEntry[];
}

class LocalPrivacyService implements IPrivacyService {
  async getPreferences(): Promise<PrivacyPreferences> {
    return localStore.read<PrivacyPreferences>(STORAGE_KEYS.preferences, DEFAULT_PREFERENCES);
  }

  async updatePreferences(patch: Partial<PrivacyPreferences>): Promise<PrivacyPreferences> {
    const current = await this.getPreferences();
    const next = { ...current, ...patch };
    await localStore.write(STORAGE_KEYS.preferences, next);
    return next;
  }

  async deleteAllLocalData(): Promise<{ removedKeys: number }> {
    const removedKeys = await localStore.wipeAll();
    return { removedKeys };
  }

  async authenticateWithBiometrics(): Promise<{ success: boolean; reason: string }> {
    await new Promise((resolve) => setTimeout(resolve, 600));
    // Stub: gerçek üründe expo-local-authentication çağrılır.
    return { success: true, reason: 'Demo modunda biyometrik doğrulama simüle edildi.' };
  }

  getEncryptionStatus() {
    return {
      // Gerçek şifreleme yok; depo yalnızca düz metin okunmasın diye perdeli.
      algorithm: 'Yok (yalnızca perdeleme)',
      keyLocation: 'Yok',
      isStub: true,
    };
  }

  /**
   * Ekranda "neyin nerede duruyor" diye gösterilen liste. Buradaki her cümle
   * uygulamanın GERÇEKTE yaptığı şeyi söylemeli: eskiden "şifreli depo",
   * "sunucuya takma kimlik gönderilir" gibi, olmayan şeyleri anlatıyordu.
   */
  getDataInventory(): DataInventoryEntry[] {
    return [
      {
        key: 'assets',
        label: 'Varlıkların ve alımların',
        location: 'device',
        description: 'Telefonunda durur, hiçbir yere gönderilmez. Sunucumuz yok.',
      },
      {
        key: 'account',
        label: 'Hesap bilgilerin',
        location: 'device',
        description: 'Ad, doğum yılı ve meslek. E-posta hiç istenmiyor; telefonunda kalır.',
      },
      {
        key: 'smartAdd',
        label: 'Akıllı eklemedeki görsel',
        location: 'device',
        description: 'Yazı telefonda okunur. Görsel saklanmaz, hiçbir yere gönderilmez.',
      },
      {
        key: 'rank',
        label: 'Sıralama',
        location: 'device',
        description: 'Telefonunda hesaplanır; başkalarıyla karşılaştırma yok, hiçbir şey gönderilmez.',
      },
      {
        key: 'priceQuery',
        label: 'Fiyat listeleri',
        location: 'server',
        description:
          'Altın, döviz ve kripto fiyatları herkese açık servislerden indirilir. Neyin olduğu ya da ne kadar olduğu gönderilmez.',
      },
      {
        key: 'ads',
        label: 'Reklam',
        location: 'server',
        description:
          'Reklamları Google gösterir ve bunun için cihaz bilgisi alır. Kişiselleştirme kapalı; neyin olduğu reklama gitmez.',
      },
    ];
  }
}

export const privacyService: IPrivacyService = new LocalPrivacyService();
