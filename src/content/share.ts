import { BRAND } from './vibes';
import type { KapaTier } from './vibes';

import type { CategoryBreakdown } from '@/types';
import { CATEGORY_LABEL, formatCurrency } from '@/utils/format';

/**
 * Paylaşım kartının metinleri.
 *
 * Ekran bileşeninden ayrı duruyor: hem saf fonksiyonlar oldukları için test
 * edilebilsinler diye, hem de kartta ne göründüğünün tek bir yerde
 * tanımlanması gerektiği için — kullanıcıya "görselde şu var, şu yok" diye
 * söz veriyoruz, o sözü burası tutuyor.
 */

/** Kullanıcı neyi paylaşmak istiyor: yalnızca toplam mı, mal varlığıyla mı. */
export type ShareMode = 'total' | 'detailed';

export interface ShareLine {
  label: string;
  value: number;
  /** Bu satırın kaç kalemi topladığı. */
  count: number;
}

/** Story'ye sığan satır sayısı; fazlası "Diğer" satırında toplanır. */
export const MAX_SHARE_LINES = 6;

/** Uygulamanın sana söylediği: "500 bin liralık adamsın". */
export function liralikAdamsin(value: number): string {
  return `${roundedLira(value)} liralık adamsın`;
}

/** Senin dünyaya söylediğin: "500 bin liralık adamım". */
export function liralikAdamim(value: number): string {
  return `${roundedLira(value)} liralık adamım`;
}

function roundedLira(value: number): string {
  // 999.500 ve üstü bine yuvarlanınca "1000 bin" çıkıyordu; orası artık milyon.
  if (value >= 999_500) {
    const millions = value / 1_000_000;
    const text =
      millions >= 10 ? Math.round(millions).toString() : millions.toFixed(1).replace('.', ',');
    return `${text.replace(',0', '')} milyon`;
  }
  if (value >= 1000) {
    return `${Math.round(value / 1000)} bin`;
  }
  return formatCurrency(value).replace(' ₺', '');
}

/**
 * Mal varlığı satırları — kategori kategori, büyükten küçüğe.
 *
 * Tek tek kalem adı yazmıyoruz: adları kullanıcı koyuyor ("annemin
 * bileziği", "Ahmet'ten aldığım araba") ve story'ye başkasının adı düşsün
 * istemeyiz. Kategori hem bunu engelliyor hem de 40 kalemi olanın kartı
 * okunur kalıyor.
 */
export function buildShareLines(
  byCategory: CategoryBreakdown[],
  max: number = MAX_SHARE_LINES,
): ShareLine[] {
  const sorted = byCategory
    .filter((entry) => entry.normalValue > 0)
    .sort((a, b) => b.normalValue - a.normalValue)
    .map((entry) => ({
      label: CATEGORY_LABEL[entry.category],
      value: entry.normalValue,
      count: entry.assetCount,
    }));

  if (sorted.length <= max) return sorted;

  const head = sorted.slice(0, max - 1);
  const rest = sorted.slice(max - 1);
  return [
    ...head,
    {
      label: 'Diğer',
      value: rest.reduce((sum, line) => sum + line.value, 0),
      count: rest.reduce((sum, line) => sum + line.count, 0),
    },
  ];
}

/** Paylaşım metni — görsel paylaşılamazsa bu gider. */
export function buildShareMessage(
  normalValue: number,
  tier: KapaTier,
  lines: ShareLine[] = [],
): string {
  const body = [`${tier.emoji} ${liralikAdamim(normalValue)}.`, `"${tier.title}" seviyesindeyim.`];

  if (lines.length > 0) {
    body.push('');
    for (const line of lines) {
      body.push(`${line.label}: ${formatCurrency(line.value, 'TRY', true)}`);
    }
  }

  body.push('', `Sen kaç paralık adamsın? ${BRAND.name} ile ölç.`);
  return body.join('\n');
}
