import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Text from './Text';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

interface BadgeProps {
  count: number | string;
  style?: ViewStyle;
  variant?: 'default' | 'small';
}

export default function Badge({ count, style, variant = 'default' }: BadgeProps) {
  return (
    <View style={[styles.badge, variant === 'small' && styles.smallBadge, style]}>
      <Text style={styles.badgeText} variant="small">
        {count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.primary, // Yellow badge
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  smallBadge: {
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  badgeText: {
    color: colors.black, // Black text on yellow badge
    fontSize: 12,
    fontWeight: '600',
  },
});



