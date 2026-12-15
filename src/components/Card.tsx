import React from 'react';
import { StyleSheet, View, ViewProps, ViewStyle } from 'react-native';

import { colors, elevation, radius, spacing } from '@/theme';

interface CardProps extends ViewProps {
  padded?: boolean;
  elevated?: boolean;
  style?: ViewStyle | ViewStyle[];
}

/**
 * Açık temada kart, zeminden RENKLE değil IŞIKLA ayrılır: ikisi de beyaza
 * yakın, kartı yukarı kaldıran şey altındaki yumuşak gölge. `elevated` artık
 * daha açık bir dolgu değil (zaten beyaz), bir kademe daha yüksek gölge.
 */
export function Card({ children, padded = true, elevated = false, style, ...rest }: CardProps) {
  return (
    <View
      {...rest}
      style={[styles.base, elevated && styles.elevated, padded && styles.padded, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...elevation.md,
  },
  elevated: {
    backgroundColor: colors.cardElevated,
    borderColor: colors.borderStrong,
    ...elevation.lg,
  },
  padded: {
    padding: spacing.md,
  },
});
