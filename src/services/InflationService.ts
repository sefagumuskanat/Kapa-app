import {
  TUFE_AS_OF_MONTH,
  TUFE_MONTHLY_CHANGE,
  TUFE_SOURCE_LABEL,
  TUFE_START_MONTH,
} from '@/data/inflation';

/**
 * InflationService — "o zamanki para, bugün ne eder" sorusunun cevabı.
 *
 * Türkiye'de ikinci el değerini alış fiyatından tahmin etmek, enflasyon
 * düzeltmesi olmadan anlamsız. İki ayrı kuvvet var ve ters yönde çalışıyorlar:
 *
 *   1. TL eriyor      → aynı malın nominal TL fiyatı yükseliyor
 *   2. Eşya eskiyor   → reel değeri düşüyor
 *
 * Bu servis yalnızca birinciyi hesaplar. İkincisi `catalog/depreciation.ts`
 * işi. İkisini çarpan yer ValuationService.
 *
 * Tasarım kuralı: son bilinen aydan SONRASI için düzeltme uygulanmaz.
 * Seri bayatsa bile ileriye doğru uydurma projeksiyon yapmıyoruz; bunun
 * yerine `monthsStale` döndürüp güven skorunun düşmesini sağlıyoruz.
 */

export interface InflationFactor {
  /** Çarpan. 1 = düzeltme uygulanmadı. */
  factor: number;
  /** Düzeltmenin kapsadığı ay sayısı. */
  months: number;
  /** TÜFE serisinin son ayından bu yana geçen ay (bayatlık). */
  monthsStale: number;
  /** Hesap serinin dışına taştı mı (çok eski alış tarihi). */
  clamped: boolean;
  sourceLabel: string;
  /** Kullanıcıya gösterilecek kısa açıklama. */
  explanation: string;
}

/** 'YYYY-MM' → seri içindeki indeks. */
function monthIndex(month: string): number {
  const [y, m] = month.split('-').map(Number);
  const [sy, sm] = TUFE_START_MONTH.split('-').map(Number);
  return (y - sy) * 12 + (m - sm);
}

function toMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Zincirlenmiş endeks. TCMB aylık yüzde değişim yayımlıyor; endeks
 * seviyesini bunlardan bir kez üretip saklıyoruz.
 * index[i] = i. ayın sonundaki seviye, başlangıç 100.
 */
const INDEX: number[] = (() => {
  const out: number[] = [];
  let level = 100;
  for (const change of TUFE_MONTHLY_CHANGE) {
    level *= 1 + change / 100;
    out.push(level);
  }
  return out;
})();

const LAST_INDEX = INDEX.length - 1;
const AS_OF_INDEX = monthIndex(TUFE_AS_OF_MONTH);

export interface IInflationService {
  /** İki tarih arasındaki TÜFE çarpanı. */
  factorBetween(fromIso: string, toIso?: string): InflationFactor;
  /** Serinin son ayı. */
  asOfMonth(): string;
  /** Serinin kaç ay bayatladığı. */
  monthsStale(now?: Date): number;
}

class InflationServiceImpl implements IInflationService {
  factorBetween(fromIso: string, toIso?: string): InflationFactor {
    const neutral = (explanation: string, monthsStale = this.monthsStale()): InflationFactor => ({
      factor: 1,
      months: 0,
      monthsStale,
      clamped: false,
      sourceLabel: TUFE_SOURCE_LABEL,
      explanation,
    });

    const from = new Date(fromIso);
    if (Number.isNaN(from.getTime())) return neutral('Alış tarihi okunamadı');

    const to = toIso ? new Date(toIso) : new Date();
    if (Number.isNaN(to.getTime())) return neutral('Tarih okunamadı');

    let fromIdx = monthIndex(toMonth(from));
    let toIdx = monthIndex(toMonth(to));

    // Gelecek tarihli alış (kullanıcı yanlış girmiş) — düzeltme yok.
    if (toIdx <= fromIdx) return neutral('Alış tarihi bugünden sonra görünüyor');

    let clamped = false;
    if (fromIdx < 0) {
      // Seriden eski alış: elimizdeki en eski aydan itibaren düzeltiyoruz.
      fromIdx = 0;
      clamped = true;
    }
    if (toIdx > LAST_INDEX) {
      // Serinin bittiği yerde duruyoruz; ileriye uydurma yapmıyoruz.
      toIdx = LAST_INDEX;
    }
    if (toIdx <= fromIdx) return neutral('Enflasyon serisi bu aralığı kapsamıyor');

    const factor = INDEX[toIdx] / INDEX[fromIdx];
    const months = toIdx - fromIdx;
    const stale = this.monthsStale(to);

    const parts = [`Enflasyon düzeltmesi ×${factor.toFixed(2)}`];
    if (clamped) parts.push('alış tarihi serinin başından eski');
    if (stale > 1) parts.push(`TÜFE verisi ${stale} ay geride`);

    return {
      factor,
      months,
      monthsStale: stale,
      clamped,
      sourceLabel: TUFE_SOURCE_LABEL,
      explanation: parts.join(' · '),
    };
  }

  asOfMonth(): string {
    return TUFE_AS_OF_MONTH;
  }

  monthsStale(now: Date = new Date()): number {
    return Math.max(0, monthIndex(toMonth(now)) - AS_OF_INDEX);
  }
}

export const inflationService: IInflationService = new InflationServiceImpl();

/** Test ve doğrulama için: belirli bir ayın endeks seviyesi. */
export function tufeIndexAt(month: string): number | null {
  const i = monthIndex(month);
  return i >= 0 && i <= LAST_INDEX ? INDEX[i] : null;
}
