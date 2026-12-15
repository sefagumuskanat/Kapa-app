import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { colors, elevation, radius, spacing, typography } from '@/theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  accessibilityHint,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const palette = PALETTE[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' && styles.large,
        { backgroundColor: palette.background, borderColor: palette.border },
        RAISED[variant] && !isDisabled && styles.raised,
        fullWidth && styles.fullWidth,
        // Basılınca kabartma sönüyor: buton gerçekten aşağı iniyor gibi durur.
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} size="small" />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={18} color={palette.text} /> : null}
          <Text style={[typography.bodyStrong, { color: palette.text }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * `primary` ve `danger` doygun dolgu üstüne yazı koyuyor; o yüzden yazı rengi
 * `onAccent`. Eskiden burada `colors.background` yazıyordu — zemin koyuyken
 * bu beyaza yakın bir yazı demekti, açık temada ise beyaz dolgu üstüne beyaz
 * yazı olurdu, yani buton boş görünürdü.
 */
const PALETTE: Record<Variant, { background: string; border: string; text: string }> = {
  primary: { background: colors.green, border: colors.green, text: colors.onAccent },
  secondary: { background: colors.card, border: colors.borderStrong, text: colors.text },
  ghost: { background: 'transparent', border: colors.borderStrong, text: colors.text },
  danger: { background: colors.red, border: colors.red, text: colors.onAccent },
};

/** Sadece dolgulu butonlar kabarır; ghost düz kalır. */
const RAISED: Record<Variant, boolean> = {
  primary: true,
  secondary: true,
  ghost: false,
  danger: true,
};

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    // Hap şeklinde butonlar tonu belirgin şekilde yumuşatıyor.
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: {
    minHeight: 56,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  raised: {
    ...elevation.sm,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ translateY: 1 }],
    // Üç platformun üç ayrı gölge mekanizması da sıfırlanmalı.
    shadowOpacity: 0,
    elevation: 0,
    boxShadow: 'none',
  },
  disabled: {
    opacity: 0.4,
  },
});
