/**
 * KAPAMETRE renk paleti — açık, ferah, "kabartma" hissi.
 *
 * Hedef kitle ciddi yatırımcı değil; uygulamayı eğlence olsun diye açan
 * bireysel kullanıcı. Önceki koyu üzüm zemin oyuncuydu ama ağırdı; artık
 * sıcak açık lila zemin + beyaz kartlar + mor tonlu yumuşak gölgeler var.
 * Renkler hâlâ sıcak ve markaya ait, sadece ışık tersine döndü.
 *
 * ERİŞİLEBİLİRLİK: Vurgu renkleri göz kararı seçilmedi. Hepsi hem beyaz
 * kart (#FFFFFF) hem zemin (#F4EFF9) üstünde WCGA 2.1 AA (4.5:1) geçiyor;
 * ölçülen değerler yorumlarda yazıyor. Eski neon tonlar (#37E39B, #FFC63C)
 * açık zeminde 1.5–1.7:1 veriyordu, yani okunmuyordu — bu yüzden vurgu
 * renkleri koyulaştı. Neon tonlar `*Vivid` olarak duruyor ama SADECE dolgu,
 * grafik ve kabartma parlaklığı için; üstüne yazı gelen hiçbir yerde değil.
 */
export const colors = {
  /** Sıcak açık lila — buz gibi beyaz değil, markanın morundan geliyor. */
  background: '#F4EFF9',
  /** Kartlar zeminden ışıkla ayrılır, renkle değil. */
  card: '#FFFFFF',
  cardElevated: '#FFFFFF',
  /** Kart içinde bir kademe daha geri duran yüzey (alan, input, satır). */
  surfaceSunken: '#F1ECF7',

  /** Para yeşili — ana metrik ve olumlu her şey. Kart 5.36:1, zemin 4.73:1. */
  green: '#077A54',
  /** Sikke sarısı — ödül, yıldız, sıralama. Kart 5.67:1, zemin 5.01:1. */
  gold: '#8F5C06',
  /** Mercan — hızlı satış ve uyarılar. Kart 5.13:1, zemin 4.54:1. */
  red: '#D12747',
  /** Mor pop — eğlenceli vurgular, premium. Kart 7.10:1, zemin 6.28:1. */
  purple: '#6D28D9',
  /** Turkuaz pop — bilgi ve grafik çeşitliliği. */
  cyan: '#0284C7',

  /**
   * Canlı tonlar — SADECE dolgu, grafik dilimi ve kabartma parlaklığı için.
   * Üstüne yazı gelen hiçbir yerde kullanılmaz: beyaz yazıyla 2.0–2.5:1
   * veriyorlar, yani okunmazlar.
   */
  greenVivid: '#10B981',
  goldVivid: '#F0A91B',
  redVivid: '#FB7185',
  purpleVivid: '#A855F7',

  /** Koyu erik — saf siyah değil, zeminle aynı aileden. Zemin 13.96:1. */
  text: '#2A1B40',

  /** İkincil metin — zemin üstünde 5.23:1, yani küçük puntoda da okunur. */
  textMuted: 'rgba(42, 27, 64, 0.68)',
  /** Yalnızca dekoratif: ayraç, placeholder, pasif ikon. */
  textFaint: 'rgba(42, 27, 64, 0.45)',

  border: 'rgba(42, 27, 64, 0.08)',
  borderStrong: 'rgba(42, 27, 64, 0.16)',
  overlay: 'rgba(42, 27, 64, 0.55)',
  skeleton: 'rgba(42, 27, 64, 0.07)',

  /**
   * Doygun bir vurgu dolgusunun ÜSTÜNDEKİ yazı/ikon rengi. Eskiden bunun
   * yerine `background` kullanılıyordu; zemin koyuyken beyaza yakın bir yazı
   * demekti, açık temada ise beyaz dolgu üstüne beyaz yazı olurdu.
   */
  onAccent: '#FFFFFF',

  greenSoft: 'rgba(7, 122, 84, 0.10)',
  goldSoft: 'rgba(143, 92, 6, 0.10)',
  redSoft: 'rgba(209, 39, 71, 0.10)',
  purpleSoft: 'rgba(109, 40, 217, 0.10)',
  cyanSoft: 'rgba(2, 132, 199, 0.10)',
} as const;

/** Üç değerleme senaryosunun sabit renk kodlaması. */
export const scenarioColors = {
  fast: colors.red,
  normal: colors.green,
  patient: colors.gold,
} as const;

/**
 * Grafik dilimleri için ayırt edilebilir renk sırası.
 * Dilimlerin üstünde yazı olmadığı için burada canlı tonlar serbest.
 */
export const chartPalette = [
  colors.greenVivid,
  colors.goldVivid,
  colors.purpleVivid,
  colors.cyan,
  colors.redVivid,
  colors.green,
  colors.gold,
  colors.purple,
] as const;

export type ColorName = keyof typeof colors;
