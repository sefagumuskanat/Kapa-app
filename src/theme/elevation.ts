import { Platform, ViewStyle } from 'react-native';

import { colors } from './colors';

/**
 * Derinlik katmanları.
 *
 * Yeni dilde kartları zeminden ayıran şey ince çizgi; gölge yalnızca
 * "bu yüzey kâğıdın üstünde duruyor" demek için var ve çok hafif.
 * Gölge rengi mürekkebin kendisi — sıcak fildişi üstünde gri durmaz.
 *
 * iOS shadow* ailesini, Android `elevation` sayısını kullanır. Android'de
 * gölgenin görünmesi için görünümün saydam olmayan bir arka planı olmalı.
 */
/** `#17140F` → `rgba(23, 20, 15, a)` — gölgeyi web'de string olarak kurmak için. */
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
  sm: layer(1, 3, 0.05, 1),
  /** Standart kart. */
  md: layer(4, 12, 0.07, 3),
  /** Ana metrik kartı, modal, yüzen buton. */
  lg: layer(12, 24, 0.16, 8),
} as const;

export type ElevationName = keyof typeof elevation;
