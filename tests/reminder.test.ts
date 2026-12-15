import { describe, expect, it, vi } from 'vitest';

// Hatırlatma servisi bildirim kanalı için Platform'a bakıyor; testte gerçek
// react-native yüklenemez.
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

import { DEFAULT_REMINDER, reminderService } from '@/services/ReminderService';
import type { Asset, ReminderSettings } from '@/types';

/**
 * Hatırlatma kuralları.
 *
 * Denetimde çıkan üç hata burada kilitleniyor: kapatılan şerit geri
 * geliyordu, canlı fiyatla değerlenen premium kullanıcıya "fiyatını
 * güncellemedin" deniyordu, ve elle fiyatlanan tek kalemi olmayana da
 * bildirim kuruluyordu.
 */

const DAY = 86_400_000;
const NOW = Date.parse('2027-03-01T10:00:00.000Z');
const iso = (ms: number) => new Date(ms).toISOString();

function asset(over: Partial<Asset> = {}): Asset {
  const base: Asset = {
    id: 'a1',
    name: 'Koltuk takımı',
    typeId: 'manual_other',
    category: 'other',
    condition: 'good',
    quantity: 1,
    unit: 'piece',
    attributes: {},
    components: [],
    lots: [],
    declaredSaleValue: null,
    manualPrices: { fast: 16_000, normal: 20_000, patient: 24_000 },
    createdAt: iso(NOW - 100 * DAY),
    updatedAt: iso(NOW - 100 * DAY),
    isArchived: false,
  };
  return { ...base, ...over };
}

const gold = (over: Partial<Asset> = {}) =>
  asset({
    id: 'g1',
    typeId: GOLD_TYPE,
    category: 'gold',
    manualPrices: null,
    declaredSaleValue: 50_000,
    ...over,
  });

const settings = (over: Partial<ReminderSettings> = {}): ReminderSettings => ({
  ...DEFAULT_REMINDER,
  ...over,
});

const GOLD_TYPE = 'gold_gram';

describe('bayat kalemler', () => {
  it('süresi geçmiş elle fiyatlı kalemi bulur', () => {
    const stale = reminderService.findStaleAssets([asset()], settings(), false, NOW);
    expect(stale.map((a) => a.id)).toEqual(['a1']);
  });

  it('süresi dolmamış kalemi saymaz', () => {
    const fresh = asset({ valueUpdatedAt: iso(NOW - 5 * DAY) });
    expect(reminderService.findStaleAssets([fresh], settings(), false, NOW)).toEqual([]);
  });

  it('kullanıcının değer girmediği kalem bayatlamaz', () => {
    const estimated = asset({ manualPrices: null, declaredSaleValue: null });
    expect(reminderService.findStaleAssets([estimated], settings(), false, NOW)).toEqual([]);
  });

  it('şerit kapatıldıysa bir sıklık süresi boyunca geri gelmez', () => {
    const dismissed = settings({ lastPromptedAt: iso(NOW - 3 * DAY) });
    expect(reminderService.findStaleAssets([asset()], dismissed, false, NOW)).toEqual([]);
  });

  it('kapatmanın üstünden sıklık süresi geçince yeniden gösterir', () => {
    const longAgo = settings({ lastPromptedAt: iso(NOW - 31 * DAY) });
    expect(reminderService.findStaleAssets([asset()], longAgo, false, NOW)).toHaveLength(1);
  });

  it('sıklık haftalıksa kapatma da bir hafta sürer', () => {
    const weekly = settings({ frequency: 'weekly', lastPromptedAt: iso(NOW - 8 * DAY) });
    expect(reminderService.findStaleAssets([asset()], weekly, false, NOW)).toHaveLength(1);
  });

  it('ücretsiz kademede altına girilen değer bayatlar', () => {
    expect(reminderService.findStaleAssets([gold()], settings(), false, NOW)).toHaveLength(1);
  });

  it('premiumda altın canlı fiyatlanır, bayat sayılmaz', () => {
    expect(reminderService.findStaleAssets([gold()], settings(), true, NOW)).toEqual([]);
  });

  it('premiumda da elle fiyatlanan eşya bayatlar', () => {
    const stale = reminderService.findStaleAssets([gold(), asset()], settings(), true, NOW);
    expect(stale.map((a) => a.id)).toEqual(['a1']);
  });
});

describe('bildirim planı', () => {
  it('elle fiyatlanan kalem yoksa bildirim kurulmaz', () => {
    const none = asset({ manualPrices: null, declaredSaleValue: null });
    expect(reminderService.planNext([none], settings(), false, NOW)).toEqual({ kind: 'none' });
    expect(reminderService.planNext([], settings(), false, NOW)).toEqual({ kind: 'none' });
  });

  it('premiumda yalnızca altını olan için bildirim kurulmaz', () => {
    expect(reminderService.planNext([gold()], settings(), true, NOW)).toEqual({ kind: 'none' });
  });

  it('bildirim, ilk kalemin bayatlayacağı güne kurulur', () => {
    const soon = asset({ id: 'yakın', valueUpdatedAt: iso(NOW - 20 * DAY) });
    const later = asset({ id: 'uzak', valueUpdatedAt: iso(NOW - 2 * DAY) });

    const plan = reminderService.planNext([later, soon], settings(), false, NOW);

    expect(plan).toEqual({ kind: 'at', at: iso(NOW + 10 * DAY) });
  });

  it('uygulamayı yeniden açmak planı ileri atmaz', () => {
    const item = asset({ valueUpdatedAt: iso(NOW - 20 * DAY) });
    const today = reminderService.planNext([item], settings(), false, NOW);
    const tomorrow = reminderService.planNext([item], settings(), false, NOW + DAY);
    expect(tomorrow).toEqual(today);
  });

  it('bayat kalem zaten varsa "gecikmiş" der', () => {
    expect(reminderService.planNext([asset()], settings(), false, NOW)).toEqual({ kind: 'overdue' });
  });

  it('sıklık değişince gün de değişir', () => {
    const item = asset({ valueUpdatedAt: iso(NOW - 2 * DAY) });
    const weekly = reminderService.planNext([item], settings({ frequency: 'weekly' }), false, NOW);
    expect(weekly).toEqual({ kind: 'at', at: iso(NOW + 5 * DAY) });
  });
});
