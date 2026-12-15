import { Platform } from 'react-native';

import { getAssetType } from '@/catalog';
import { localStore, STORAGE_KEYS } from '@/data/storage';
import { Asset, ReminderFrequency, ReminderSettings } from '@/types';
import { nowIso } from '@/utils/id';

/**
 * ReminderService — elle güncellenen değerler için hatırlatma.
 *
 * Altın/gümüş piyasadan otomatik güncellenir; pırlanta, ev, arsa ve elle üç
 * fiyat girilen kalemler bayatlar. Hatırlatma bu yüzden HER ZAMAN açıktır,
 * kullanıcı yalnızca sıklığını seçer.
 *
 * Bildirim: expo-notifications varsa yerel bildirim planlanır. Expo Go veya
 * web gibi izin/altyapı olmayan ortamlarda sessizce devre dışı kalır ve
 * uygulama içi hatırlatma şeridi devreye girer — yani hatırlatma hiçbir
 * koşulda tamamen kaybolmaz.
 */

export const FREQUENCY_DAYS: Record<ReminderFrequency, number> = {
  weekly: 7,
  biweekly: 14,
  monthly: 30,
  quarterly: 90,
};

export const FREQUENCY_LABEL: Record<ReminderFrequency, string> = {
  weekly: 'Haftada bir',
  biweekly: 'İki haftada bir',
  monthly: 'Ayda bir',
  quarterly: 'Üç ayda bir',
};

export const DEFAULT_REMINDER: ReminderSettings = {
  frequency: 'monthly',
  lastPromptedAt: null,
};

/** Samimi dille hatırlatma metinleri. */
const NUDGES = [
  { title: 'Hey, bir bakıver', body: 'Elle girdiğin fiyatlar bayatladı. Güncelle de karnen doğru çıksın.' },
  { title: 'Fiyatlar eskidi', body: 'Bazı eşyaların değerini epeydir güncellemedin. Bir dakikanı alır.' },
  { title: 'Karnen yanlış olabilir', body: 'Güncellenmeyi bekleyen kalemler var. Şöyle bir göz at.' },
  { title: 'Malın kaç para etti?', body: 'Elle takip ettiğin kalemlerin fiyatını tazelemenin vakti geldi.' },
];

export function pickNudge() {
  return NUDGES[Math.floor(Math.random() * NUDGES.length)];
}

/**
 * Bir sonraki bildirimin ne zaman atılacağı.
 *
 *  - none   : bayatlayabilecek kalem yok, bildirim kurulmaz
 *  - at     : ilk kalemin bayatlayacağı an
 *  - overdue: bayat kalem zaten var; sıklık kadar sonra bir daha hatırlat
 */
export type ReminderPlan = { kind: 'none' } | { kind: 'overdue' } | { kind: 'at'; at: string };

export interface IReminderService {
  getSettings(): Promise<ReminderSettings>;
  setFrequency(frequency: ReminderFrequency): Promise<ReminderSettings>;
  markPrompted(): Promise<ReminderSettings>;
  /**
   * Elle güncellenmesi gereken ve süresi geçmiş varlıklar. Kullanıcı şeridi
   * kapattıysa bir sıklık süresi boyunca boş döner.
   */
  findStaleAssets(
    assets: Asset[],
    settings: ReminderSettings,
    isPremium?: boolean,
    now?: number,
  ): Asset[];
  /** Bir varlık elle mi fiyatlanıyor (yani bayatlar mı)? */
  isManuallyPriced(asset: Asset, isPremium?: boolean): boolean;
  /** Bildirimin ne zaman atılacağını varlıklardan çıkarır. */
  planNext(
    assets: Asset[],
    settings: ReminderSettings,
    isPremium?: boolean,
    now?: number,
  ): ReminderPlan;
  /** Yerel bildirimi planlar. Ortam desteklemiyorsa sessizce false döner. */
  schedule(settings: ReminderSettings, plan: ReminderPlan): Promise<boolean>;
  cancelAll(): Promise<void>;
}

class ReminderServiceImpl implements IReminderService {
  async getSettings(): Promise<ReminderSettings> {
    return localStore.read<ReminderSettings>(STORAGE_KEYS.reminders, DEFAULT_REMINDER);
  }

  async setFrequency(frequency: ReminderFrequency): Promise<ReminderSettings> {
    const current = await this.getSettings();
    const next = { ...current, frequency };
    await localStore.write(STORAGE_KEYS.reminders, next);
    // Bildirimi AppContext yeniden kurar: ne zaman atılacağı varlıklara bağlı.
    return next;
  }

  async markPrompted(): Promise<ReminderSettings> {
    const current = await this.getSettings();
    const next = { ...current, lastPromptedAt: nowIso() };
    await localStore.write(STORAGE_KEYS.reminders, next);
    return next;
  }

  /**
   * Bu varlığın BAYATLAYABİLECEK bir değeri var mı.
   *
   * Sadece kullanıcının kendi girdiği rakam bayatlar. Eğer kullanıcı hiç
   * değer girmediyse değer tahminden geliyordur; tahmin her hesaplamada
   * TÜFE'den yeniden üretildiği için bayatlamaz ve "şu değeri güncellemedin"
   * demek yanlış olur — ortada onun girdiği bir değer yok.
   *
   * `metal` ve `quote` canlı fiyatlı: premium'da hiç bayatlamaz (değer her
   * hesaplamada piyasadan gelir, kullanıcının girdiği rakam kullanılmaz),
   * ücretsiz kademede ise kullanıcının girdiği değer üzerinden bayatlar.
   * Eskiden premium'a bakılmıyordu; altını canlı fiyatla değerlenen premium
   * kullanıcıya "fiyatını güncellemedin" deniyordu.
   */
  isManuallyPriced(asset: Asset, isPremium = false): boolean {
    const type = getAssetType(asset.typeId);
    if (type == null) return false;
    const autoPriced = type.pricing === 'metal' || type.pricing === 'quote';
    if (autoPriced && isPremium) return false;
    const hasOwnValue =
      (asset.declaredSaleValue != null && asset.declaredSaleValue > 0) ||
      (asset.manualPrices != null && asset.manualPrices.normal > 0);
    return hasOwnValue;
  }

  /** Kalemin bayatlayacağı an (ms); elle fiyatlanmıyorsa null. */
  private staleAt(asset: Asset, settings: ReminderSettings, isPremium: boolean): number | null {
    if (!this.isManuallyPriced(asset, isPremium)) return null;
    const then = new Date(asset.valueUpdatedAt ?? asset.updatedAt).getTime();
    if (Number.isNaN(then)) return null;
    return then + FREQUENCY_DAYS[settings.frequency] * 86_400_000;
  }

  findStaleAssets(
    assets: Asset[],
    settings: ReminderSettings,
    isPremium = false,
    now: number = Date.now(),
  ): Asset[] {
    /**
     * Şeridi kapatan kullanıcıya bir sıklık süresi boyunca bir daha
     * gösterilmez. Eskiden kapatma anı kaydediliyor ama hiç okunmuyordu:
     * çarpıya basınca şerit bir sonraki çizimde geri geliyordu.
     */
    const limitMs = FREQUENCY_DAYS[settings.frequency] * 86_400_000;
    const dismissedAt = settings.lastPromptedAt ? new Date(settings.lastPromptedAt).getTime() : NaN;
    if (Number.isFinite(dismissedAt) && now >= dismissedAt && now - dismissedAt < limitMs) {
      return [];
    }
    return assets.filter((asset) => {
      const at = this.staleAt(asset, settings, isPremium);
      return at != null && now >= at;
    });
  }

  planNext(
    assets: Asset[],
    settings: ReminderSettings,
    isPremium = false,
    now: number = Date.now(),
  ): ReminderPlan {
    let earliest: number | null = null;
    for (const asset of assets) {
      const at = this.staleAt(asset, settings, isPremium);
      if (at == null) continue;
      if (at <= now) return { kind: 'overdue' };
      if (earliest == null || at < earliest) earliest = at;
    }
    return earliest == null ? { kind: 'none' } : { kind: 'at', at: new Date(earliest).toISOString() };
  }

  /**
   * Bildirimi kalemlerin gerçekten bayatlayacağı güne kurar.
   *
   * Eskiden "şu andan itibaren N gün" diye tekrarlayan bir sayaç kuruluyor
   * ve uygulama her açıldığında sıfırlanıyordu. İki sorunu vardı: uygulamayı
   * sıklıktan daha sık açan kullanıcıya bildirim hiç gelmiyordu, ve elle
   * fiyatlanan tek kalemi olmayan kullanıcıya "fiyatların bayatladı" diye
   * doğru olmayan bir bildirim gidiyordu.
   */
  async schedule(settings: ReminderSettings, plan: ReminderPlan): Promise<boolean> {
    const notifications = await loadNotifications();
    if (!notifications) return false;

    // Bayatlayacak bir şey yoksa bildirim de, izin sorusu da yok.
    if (plan.kind === 'none') {
      await this.cancelAll();
      return false;
    }

    const periodMs = FREQUENCY_DAYS[settings.frequency] * 86_400_000;
    const target = plan.kind === 'at' ? new Date(plan.at).getTime() : Date.now() + periodMs;
    // Geçmişe ya da hemen şimdiye kurulmasın.
    const fireAt = new Date(Math.max(target, Date.now() + 60_000));

    try {
      const permission = await notifications.getPermissionsAsync();
      let granted = permission.granted;
      if (!granted) {
        const asked = await notifications.requestPermissionsAsync();
        granted = asked.granted;
      }
      if (!granted) return false;

      /**
       * Android 8'den beri her bildirim bir kanala bağlı olmak zorunda.
       * Kanal açılmadığında sistem bildirimi düşük öncelikli bir yedek
       * kanala atıyor; kullanıcı sessize alınmış bir hatırlatma görüyor ya
       * da hiç görmüyordu. Kanalı burada açıyoruz, kimlik de tetikleyiciye
       * veriliyor.
       */
      if (Platform.OS === 'android') {
        await notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
          name: 'Değer hatırlatmaları',
          description: 'Elle girdiğin değerler bayatlayınca haber veririz.',
          importance: notifications.AndroidImportance?.DEFAULT ?? 3,
          sound: 'default',
        });
      }

      await notifications.cancelAllScheduledNotificationsAsync();
      const nudge = pickNudge();
      await notifications.scheduleNotificationAsync({
        content: { title: nudge.title, body: nudge.body },
        trigger: {
          type: 'date',
          date: fireAt,
          ...(Platform.OS === 'android' ? { channelId: REMINDER_CHANNEL_ID } : {}),
        },
      });
      return true;
    } catch {
      // Bildirim kurulamadıysa uygulama çalışmaya devam eder.
      return false;
    }
  }

  async cancelAll(): Promise<void> {
    const notifications = await loadNotifications();
    if (!notifications) return;
    try {
      await notifications.cancelAllScheduledNotificationsAsync();
    } catch {
      /* yoksay */
    }
  }
}

/** Android bildirim kanalı kimliği. */
const REMINDER_CHANNEL_ID = 'kapametre-hatirlatma';

/**
 * Uygulama açıkken gelen bildirimi de gösterir.
 *
 * Varsayılan davranışta ön plandaki bildirim hiç çizilmiyor: kullanıcı
 * uygulamayı açık tutuyorsa hatırlatmayı hiç görmüyordu. Hatırlatma bu
 * uygulamada kapatılamaz bir özellik olduğu için bu sessiz kayıp kabul
 * edilemezdi.
 */
export async function primeNotifications(): Promise<void> {
  const notifications = await loadNotifications();
  if (!notifications?.setNotificationHandler) return;
  try {
    notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    /* bildirim altyapısı yoksa uygulama çalışmaya devam eder */
  }
}

/**
 * expo-notifications'ı isteğe bağlı yükler. Web'de ve modülün bulunmadığı
 * ortamlarda uygulamayı çökertmemek için dinamik import kullanılıyor.
 */
async function loadNotifications(): Promise<any | null> {
  try {
    const mod = await import('expo-notifications');
    if (!mod?.scheduleNotificationAsync) return null;
    return mod;
  } catch {
    return null;
  }
}

export const reminderService: IReminderService = new ReminderServiceImpl();
