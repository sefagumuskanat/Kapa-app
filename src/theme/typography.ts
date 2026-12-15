import { TextStyle } from 'react-native';

/**
 * Yazı tipi ailesi — serif rakam, sade gövde.
 *
 * Başlık ve rakamlar: Fraunces (yumuşak serif; ₺ işareti ve Türkçe harfler
 *                     tam, rakamları satır hizalı — para için şart)
 * Gövde:              Inter (küçük puntoda net, etiketlerde harf aralığı
 *                     açılınca düzgün duruyor)
 *
 * Anahtar adları (displayBold, headingSemi…) eski aileden kalma; ekranlar
 * bu adlarla yazıldığı için aynen korundu.
 */
export const fonts = {
  displayBold: 'Fraunces_600SemiBold',
  display: 'Fraunces_500Medium',
  headingSemi: 'Fraunces_500Medium',
  body: 'Inter_400Regular',
  bodySemi: 'Inter_500Medium',
  bodyBold: 'Inter_600SemiBold',
} as const;

type Variant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'caption'
  | 'label'
  | 'mono'
  | 'shout';

export const typography: Record<Variant, TextStyle> = {
  /** Ekranın en büyük sesi — toplam varlık gibi. */
  display: { fontFamily: fonts.displayBold, fontSize: 40, lineHeight: 48, letterSpacing: -0.8 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.display, fontSize: 21, lineHeight: 27, letterSpacing: -0.2 },
  subheading: { fontFamily: fonts.headingSemi, fontSize: 17, lineHeight: 23, letterSpacing: -0.1 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19 },
  /** Küçük büyük harfli etiket: geniş harf aralığı "antetli kâğıt" hissini verir. */
  label: { fontFamily: fonts.bodyBold, fontSize: 10.5, lineHeight: 15, letterSpacing: 1.5 },
  mono: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  /** Kutlama ekranındaki bağırtı. */
  shout: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 37, letterSpacing: -0.5 },
};

/** App.tsx içinde useFonts'a verilecek harita. */
export { Fraunces_500Medium, Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
export { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
