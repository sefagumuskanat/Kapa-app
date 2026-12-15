/**
 * KAPAMETRE renk paleti — fildişi kâğıt, mürekkep siyahı, eskitilmiş altın.
 *
 * Önceki lila + neon vurgu takımı "şablon uygulama" gibi duruyordu: her
 * bölümün kendi rengi, her ikonun arkasında renkli bir kutu. Yeni dilde
 * tek bir vurgu var (altın); gerisi kâğıt ve mürekkep. Yeşil ve kırmızı
 * yalnızca anlam taşıdıkları yerde (kâr / zarar, senaryo) görünür ve
 * onlar da doygun değil, kumaş tonunda.
 *
 * ERİŞİLEBİLİRLİK: Yazı olarak kullanılan her renk kart (#FFFDF9), zemin
 * (#F5F1E8) ve çökük yüzey (#EFE9DC) üstünde WCAG 2.1 AA (4.5:1) geçiyor;
 * ölçülen değerler yorumlarda. `*Vivid` tonlar SADECE dolgu, grafik ve ince
 * çizgi içindir; üstlerine açık renk yazı gelmez.
 */
export const colors = {
  /** Fildişi kâğıt — beyaz değil, sıcak. */
  background: '#F5F1E8',
  /** Kartlar zeminden bir ton açık; ayrımı ince çizgi yapar, gölge değil. */
  card: '#FFFDF9',
  cardElevated: '#FFFDF9',
  /** Kart içinde bir kademe geri duran yüzey (alan, input, satır). */
  surfaceSunken: '#EFE9DC',

  /** Zümrüt — kâr ve ana metrik. Kart 7.84:1, zemin 7.06:1. */
  green: '#1E5B45',
  /** Eskitilmiş altın — tek vurgu rengi. Kart 6.25:1, zemin 5.63:1. */
  gold: '#7A5A1E',
  /** Bordo — zarar, hızlı satış, uyarı. Kart 8.17:1, zemin 7.36:1. */
  red: '#8E2B2B',
  /**
   * Eski "mor pop"un yeri: sıcak kömür. Adı geriye dönük uyum için duruyor;
   * artık ayrı bir renk değil, mürekkebin bir kademe açığı. Kart 12.12:1.
   */
  purple: '#3A342B',
  /** Eski turkuazın yeri: küllü petrol. Kart 7.32:1, zemin 6.60:1. */
  cyan: '#3D5A5E',

  /** Dolgu / grafik / ince çizgi tonları. Üstlerine açık yazı gelmez. */
  greenVivid: '#3F7D66',
  goldVivid: '#B8935A',
  redVivid: '#B4564E',
  purpleVivid: '#8C8272',

  /** Mürekkep — saf siyah değil, sıcak. Zemin 16.29:1. */
  text: '#17140F',

  /** İkincil metin — zemin 5.64:1, çökük yüzey 5.49:1. */
  textMuted: 'rgba(23, 20, 15, 0.66)',
  /** Yalnızca dekoratif: ayraç, placeholder, pasif ikon. */
  textFaint: 'rgba(23, 20, 15, 0.42)',

  border: 'rgba(23, 20, 15, 0.10)',
  borderStrong: 'rgba(23, 20, 15, 0.20)',
  overlay: 'rgba(20, 18, 15, 0.62)',
  skeleton: 'rgba(23, 20, 15, 0.07)',

  /** Koyu dolgunun (yeşil, bordo, altın, mürekkep) üstündeki yazı / ikon. */
  onAccent: '#FFFDF9',

  /**
   * "Siyah kart" yüzeyi: ana rakam, birincil düğme, sekme çubuğundaki artı.
   * Üstündeki yazılar: fildişi 15.79:1, soluk fildişi 7.73:1, altın 9.22:1.
   */
  ink: '#14120F',
  inkRaised: '#211D17',
  onInk: '#F3EBDD',
  onInkMuted: 'rgba(243, 235, 221, 0.68)',
  goldOnInk: '#D1B27A',
  greenOnInk: '#8FC7AE',
  redOnInk: '#E39A90',
  hairlineOnInk: 'rgba(209, 178, 122, 0.28)',

  greenSoft: 'rgba(30, 91, 69, 0.09)',
  goldSoft: 'rgba(122, 90, 30, 0.10)',
  redSoft: 'rgba(142, 43, 43, 0.08)',
  purpleSoft: 'rgba(23, 20, 15, 0.05)',
  cyanSoft: 'rgba(61, 90, 94, 0.09)',
} as const;

/** Üç değerleme senaryosunun sabit renk kodlaması. */
export const scenarioColors = {
  fast: colors.red,
  normal: colors.green,
  patient: colors.gold,
} as const;

/**
 * Grafik dilimleri: aynı kumaştan, birbirinden ayırt edilebilir tonlar.
 * Dilimlerin üstünde yazı yok; komşu dilimler açık-koyu sırayla diziliyor.
 */
export const chartPalette = [
  '#1E5B45',
  '#B8935A',
  '#3A342B',
  '#8FA89B',
  '#8E2B2B',
  '#D7C4A0',
  '#3D5A5E',
  '#8C8272',
] as const;

export type ColorName = keyof typeof colors;
