import React from 'react';
import { StyleSheet, View, ViewProps, ViewStyle } from 'react-native';

import { colors, elevation, radius, spacing } from '@/theme';

interface CardProps extends ViewProps {
  padded?: boolean;
  elevated?: boolean;
  style?: ViewStyle | ViewStyle[];
}

/**
 * Kart zeminden ince bir çizgiyle ayrılır; gölge neredeyse yok. `elevated`
 * çizgiyi bir kademe koyulaştırır ve hafif bir gölge ekler — "bu kart
 * ekranın asıl konusu" demek için.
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
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...elevation.sm,
  },
  elevated: {
    backgroundColor: colors.cardElevated,
    borderColor: colors.borderStrong,
    ...elevation.md,
  },
  padded: {
    padding: spacing.md,
  },
});
