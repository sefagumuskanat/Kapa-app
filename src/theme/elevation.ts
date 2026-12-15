import { Platform, ViewStyle } from 'react-native';

import { colors } from './colors';

/**
 * Kabartma (3D) katmanları.
 *
 * Açık temada derinlik renkle değil ışıkla anlatılır: kart zeminle aynı
 * beyazlıkta kalır, altındaki yumuşak gölge onu yukarı kaldırır.
 *
 * Gölge rengi siyah değil koyu erik — siyah gölge açık lila zeminin üstünde
 * gri ve kirli durur, markanın morundan gelen bir gölge zeminle aynı aileye
 * ait olur.
 *
 * iOS shadow* ailesini, Android `elevation` sayısını kullanır; ikisini de
 * verdiğimiz için her iki platformda da gölge çıkar. Android'de `elevation`
 * gölgesinin görünmesi için görünümün saydam olmayan bir arka planı olmak
 * zorunda — kartlar beyaz olduğu için bu şart sağlanıyor.
 */
/** `#2A1B40` → `rgba(42, 27, 64, a)` — gölgeyi web'de string olarak kurmak için. */
function shadowRgba(alpha: number): string {
  const hex = colors.text.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function layer(height: number, radius: number, opacity: number, android: number): ViewStyle {
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: colors.text,
      shadowOffset: { width: 0, height },
      shadowOpacity: opacity,
      shadowRadius: radius,
    },
    android: {
      elevation: android,
      shadowColor: colors.text,
    },
    /**
     * React Native Web `elevation`'ı bilmiyor, shadow* ailesini de artık
     * yok sayıyor; web'de gölge `boxShadow` ile kurulur. Web çıktısı
     * (dist-offline) gerçek bir teslimat olduğu için burası atlanamaz,
     * yoksa web'de bütün kabartma düzleşiyor.
     */
    default: {
      boxShadow: `0px ${height}px ${radius * 2}px ${shadowRgba(opacity)}`,
    } as ViewStyle,
  }) as ViewStyle;
}

export const elevation = {
  /** Satır, çip, input — yüzeyden az önde. */
  sm: layer(2, 6, 0.07, 2),
  /** Standart kart. */
  md: layer(6, 16, 0.1, 6),
  /** Ana metrik kartı, modal, yüzen buton. */
  lg: layer(14, 28, 0.14, 12),
} as const;

export type ElevationName = keyof typeof elevation;
