import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { colors, elevation, fonts, radius, spacing } from '@/theme';

/** `onInk`: koyu (mürekkep) kartın üstünde duran, altın çizgili düğme. */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'onInk';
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
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} size="small" />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={17} color={palette.text} /> : null}
          <Text style={[styles.label, { color: palette.text }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * `primary` mürekkep dolgu: ekrandaki tek "ağır" düğme o olmalı. Renkli
 * dolgu yalnızca `danger`'da var, çünkü orada renk bir anlam taşıyor.
 */
const PALETTE: Record<Variant, { background: string; border: string; text: string }> = {
  primary: { background: colors.ink, border: colors.ink, text: colors.onInk },
  secondary: { background: colors.card, border: colors.borderStrong, text: colors.text },
  ghost: { background: 'transparent', border: colors.borderStrong, text: colors.text },
  danger: { background: colors.red, border: colors.red, text: colors.onAccent },
  onInk: { background: 'transparent', border: colors.goldVivid, text: colors.goldOnInk },
};

/** Sadece mürekkep dolgulu düğme hafifçe yükselir; diğerleri çizgiyle durur. */
const RAISED: Record<Variant, boolean> = {
  primary: true,
  secondary: false,
  ghost: false,
  danger: false,
  onInk: false,
};

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: {
    minHeight: 54,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 14.5,
    lineHeight: 20,
    letterSpacing: 0.2,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  raised: {
    ...elevation.sm,
  },
  pressed: {
    opacity: 0.82,
    // Üç platformun üç ayrı gölge mekanizması da sıfırlanmalı.
    shadowOpacity: 0,
    elevation: 0,
    boxShadow: 'none',
  },
  disabled: {
    opacity: 0.4,
  },
});
