import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  freshRequest,
  GramhaneClient,
  LivePriceFeed,
  TcmbFxClient,
  TruncgilClient,
} from '@/services/PriceFeedService';
import type { QuoteMemory, StoredQuote } from '@/services/PriceFeedService';
import { describeValuationSources } from '@/services/ValuationService';
import type { ValuationSnapshot } from '@/types';

/**
 * Bağlantı kopunca ne gösterdiğimiz.
 *
 * Eskiden canlı okuma başarısız olur olmaz uygulamayla gelen sabit tabloya
 * düşüyorduk; kullanıcı bir dakika önce gördüğü fiyat yerine derleme
 * gününün fiyatını görüyordu ve ekranda yine "piyasa fiyatı" yazıyordu.
 * Buradaki testler sırayı sabitliyor: canlı → bu telefonun son bildiği →
 * sabit tablo; ve canlı olmayanın hiçbir zaman canlı gibi sunulmadığını.
 */

interface Row {
  alis: number;
  satis: number;
}

/** Açılıp kapatılabilen sahte sağlayıcılar. */
function fakeNetwork() {
  const state = {
    online: true,
    truncgil: {} as Record<string, Row>,
    gramhaneZiynet: {} as Record<string, Row>,
  };
  const truncgil = {
    getSnapshot: async () =>
      state.online ? { rows: state.truncgil, fetchedAt: new Date().toISOString() } : null,
    invalidate: () => undefined,
  } as unknown as TruncgilClient;
  const gramhane = {
    getSnapshot: async () =>
      state.online
        ? { kurlar: {}, ziynet: state.gramhaneZiynet, fetchedAt: new Date().toISOString() }
        : null,
    invalidate: () => undefined,
  } as unknown as GramhaneClient;
  const tcmb = {
    getRates: async () => null,
    invalidate: () => undefined,
  } as unknown as TcmbFxClient;
  return { state, truncgil, gramhane, tcmb };
}

function memoryStore(initial: Record<string, StoredQuote> = {}) {
  const box = { data: { ...initial }, saves: 0 };
  const memory: QuoteMemory = {
    load: async () => ({ ...box.data }),
    save: async (all) => {
      box.data = { ...all };
      box.saves += 1;
    },
  };
  return { box, memory };
}

function feedWith(net: ReturnType<typeof fakeNetwork>, memory: QuoteMemory) {
  return new LivePriceFeed(net.gramhane, net.truncgil, net.tcmb, 'https://ornek.invalid/kripto', memory);
}

describe('bağlantı kopunca fiyat', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-03-01T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('canlı fiyat geldiyse onu verir ve canlı der', async () => {
    const net = fakeNetwork();
    net.state.truncgil = { HAS: { alis: 7200, satis: 7300 } };
    const feed = feedWith(net, memoryStore().memory);

    const quote = await feed.getMetalGram('gold');

    expect(quote.unitPrice).toBe(7200);
    expect(quote.isLive).toBe(true);
    expect(quote.source.kind).toBe('metal-price');
    expect(quote.freshness).toBeUndefined();
  });

  it('bağlantı koparsa sabit tabloya değil, az önce aldığı fiyata döner', async () => {
    const net = fakeNetwork();
    net.state.truncgil = { HAS: { alis: 7200, satis: 7300 } };
    const feed = feedWith(net, memoryStore().memory);
    await feed.getMetalGram('gold');

    net.state.online = false;
    vi.setSystemTime(new Date('2027-03-01T13:00:00.000Z'));
    feed.invalidate();
    const quote = await feed.getMetalGram('gold');

    expect(quote.unitPrice).toBe(7200);
    expect(quote.isLive).toBe(false);
    expect(quote.freshness).toBe('last-known');
    expect(quote.source.kind).toBe('stale-price');
    // Zaman damgası fiyatın ALINDIĞI an; "az önce" diye yalan söylemez.
    expect(quote.source.timestamp).toBe('2027-03-01T10:00:00.000Z');
  });

  it('hiç canlı fiyat almamışsa sabit tabloyu kullanır ve bunu söyler', async () => {
    const net = fakeNetwork();
    net.state.online = false;
    const feed = feedWith(net, memoryStore().memory);

    const pending = feed.getMetalGram('gold');
    await vi.runAllTimersAsync();
    const quote = await pending;

    expect(quote.unitPrice).toBeGreaterThan(0);
    expect(quote.isLive).toBe(false);
    expect(quote.freshness).toBe('reference');
    expect(quote.source.kind).toBe('stale-price');
  });

  it('son bilinen fiyat uygulama kapanıp açılınca da durur', async () => {
    const net = fakeNetwork();
    net.state.truncgil = { HAS: { alis: 7200, satis: 7300 }, USD: { alis: 55, satis: 56 } };
    const { box, memory } = memoryStore();
    const first = feedWith(net, memory);
    await first.getMetalGram('gold');
    await first.getQuote('fx', 'USD');
    await first.flush();
    expect(Object.keys(box.data).sort()).toEqual(['fx:USD', 'metal:gold']);

    // Yeni oturum, bağlantı yok.
    net.state.online = false;
    const second = feedWith(net, memory);
    const usd = await second.getQuote('fx', 'USD');

    expect(usd.unitPrice).toBe(55);
    expect(usd.freshness).toBe('last-known');
  });

  it('yazarken bu oturumda sorulmamış kalemleri depodan silmez', async () => {
    const net = fakeNetwork();
    net.state.truncgil = { HAS: { alis: 7200, satis: 7300 } };
    const { box, memory } = memoryStore({
      'fx:EUR': { unitPrice: 60, label: 'Serbest piyasa kuru (Truncgil)', timestamp: '2027-02-27T09:00:00.000Z' },
    });
    const feed = feedWith(net, memory);

    await feed.getMetalGram('gold');
    await feed.flush();

    expect(box.data['fx:EUR']?.unitPrice).toBe(60);
    expect(box.data['metal:gold']?.unitPrice).toBe(7200);
  });

  it('art arda gelen fiyatları tek yazmada toplar', async () => {
    const net = fakeNetwork();
    net.state.truncgil = {
      HAS: { alis: 7200, satis: 7300 },
      GUMUS: { alis: 90, satis: 92 },
      USD: { alis: 55, satis: 56 },
    };
    const { box, memory } = memoryStore();
    const feed = feedWith(net, memory);

    await feed.getMetalGram('gold');
    await feed.getMetalGram('silver');
    await feed.getQuote('fx', 'USD');
    await vi.runAllTimersAsync();

    expect(box.saves).toBe(1);
    expect(Object.keys(box.data)).toHaveLength(3);
  });

  it('uygulamadaki tablodan eski kayıt işe yaramaz, tablo kullanılır', async () => {
    const net = fakeNetwork();
    net.state.online = false;
    const { memory } = memoryStore({
      'metal:gold': { unitPrice: 1, label: 'eski', timestamp: '2025-01-01T00:00:00.000Z' },
    });
    const feed = feedWith(net, memory);

    const pending = feed.getMetalGram('gold');
    await vi.runAllTimersAsync();
    const quote = await pending;

    expect(quote.freshness).toBe('reference');
    expect(quote.unitPrice).toBeGreaterThan(1);
  });

  it('bozuk depo kaydı uygulamayı düşürmez', async () => {
    const net = fakeNetwork();
    net.state.online = false;
    const memory: QuoteMemory = {
      load: async () =>
        ({ 'metal:gold': { unitPrice: 'çok', timestamp: 12 }, 'fx:USD': null }) as unknown as Record<
          string,
          StoredQuote
        >,
      save: async () => undefined,
    };
    const feed = feedWith(net, memory);

    const pending = feed.getQuote('fx', 'USD');
    await vi.runAllTimersAsync();
    const quote = await pending;

    expect(quote.freshness).toBe('reference');
  });

  it('depo okunamazsa da fiyat verir', async () => {
    const net = fakeNetwork();
    net.state.online = false;
    const memory: QuoteMemory = {
      load: async () => {
        throw new Error('depo yok');
      },
      save: async () => {
        throw new Error('depo yok');
      },
    };
    const feed = feedWith(net, memory);

    const pending = feed.getMetalGram('silver');
    await vi.runAllTimersAsync();
    const quote = await pending;

    expect(quote.unitPrice).toBeGreaterThan(0);
    await expect(feed.flush()).resolves.toBeUndefined();
  });

  it('sikkenin son bilinen fiyatını da hatırlar', async () => {
    const net = fakeNetwork();
    net.state.gramhaneZiynet = { 'Çeyrek (Eski)': { alis: 11800, satis: 12000 } };
    const feed = feedWith(net, memoryStore().memory);
    const live = await feed.getZiynet('Çeyrek (Eski)');
    expect(live?.isLive).toBe(true);

    net.state.online = false;
    feed.invalidate();
    const stale = await feed.getZiynet('Çeyrek (Eski)');

    expect(stale?.unitPrice).toBe(11800);
    expect(stale?.isLive).toBe(false);
    expect(stale?.source.kind).toBe('stale-price');
  });

  it('hiç görmediği sikkede uydurmaz, null döner', async () => {
    const net = fakeNetwork();
    net.state.online = false;
    const feed = feedWith(net, memoryStore().memory);

    expect(await feed.getZiynet('Çeyrek (Yeni)')).toBeNull();
  });

  it('kriptoda da son bilinen fiyata döner', async () => {
    const net = fakeNetwork();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ bitcoin: { try: 2_300_000 } }) })
      .mockRejectedValue(new Error('ağ yok'));
    vi.stubGlobal('fetch', fetchMock);
    const feed = feedWith(net, memoryStore().memory);

    const live = await feed.getQuote('crypto', 'BTC');
    expect(live.unitPrice).toBe(2_300_000);
    expect(live.isLive).toBe(true);

    feed.invalidate();
    const stale = await feed.getQuote('crypto', 'BTC');

    expect(stale.unitPrice).toBe(2_300_000);
    expect(stale.freshness).toBe('last-known');
  });

  it('sunucu gövdeyi yarıda bırakırsa sonsuza kadar beklemez', async () => {
    const net = fakeNetwork();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: () => new Promise(() => undefined) }),
    );
    const feed = feedWith(net, memoryStore().memory);

    const pending = feed.getQuote('crypto', 'BTC');
    await vi.advanceTimersByTimeAsync(60_000);
    const quote = await pending;

    expect(quote.isLive).toBe(false);
  });
});

describe('ana sayfadaki kaynak yazısı', () => {
  const snapshot = (kind: ValuationSnapshot['source']['kind']) =>
    ({ source: { kind, label: '', timestamp: '2027-03-01T10:00:00.000Z' } }) as ValuationSnapshot;

  it('canlı fiyatta piyasa fiyatı der', () => {
    expect(describeValuationSources([snapshot('metal-price')])).toBe(
      'Rakamlar piyasa fiyatı üzerinden hesaplandı',
    );
  });

  it('bağlantı yokken piyasa fiyatı demez', () => {
    const text = describeValuationSources([snapshot('stale-price')]);
    expect(text).not.toContain('piyasa fiyatı');
    expect(text).toContain('eski fiyat');
  });

  it('karışıkta eski fiyatı ayrıca sayar', () => {
    const text = describeValuationSources([snapshot('stale-price'), snapshot('user-declared')]);
    expect(text).toContain('eski fiyat');
    expect(text).toContain('senin girdiklerin');
  });
});

describe('fiyat isteği önbellekten cevaplanmaz', () => {
  /**
   * Truncgil yanıtına 10 yıllık önbellek süresi koyuyor; Android bunu
   * dinleyip altın ve doları ilk açılıştaki fiyatta donduruyordu.
   */
  it('telefonda önbelleği atlatan başlıkla gider', () => {
    const request = freshRequest({ 'user-agent': 'KAPAMETRE/1.0' }, false);
    expect(request.headers['cache-control']).toBe('no-cache, no-store');
    expect(request.headers.pragma).toBe('no-cache');
    expect(request.headers['user-agent']).toBe('KAPAMETRE/1.0');
    expect(request.cache).toBeUndefined();
  });

  it('tarayıcıda özel başlık yerine fetch seçeneği kullanır (CORS ön kontrolü olmasın)', () => {
    const request = freshRequest(undefined, true);
    expect(request.cache).toBe('no-store');
    expect(request.headers['cache-control']).toBeUndefined();
  });

  it('gerçek istekte başlık gerçekten gönderilir', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ bitcoin: { try: 2_300_000 } }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const net = fakeNetwork();
    const feed = feedWith(net, memoryStore().memory);

    await feed.getQuote('crypto', 'BTC');

    const init = fetchMock.mock.calls[0][1] as { headers: Record<string, string> };
    expect(init.headers['cache-control']).toBe('no-cache, no-store');
    vi.unstubAllGlobals();
  });
});
