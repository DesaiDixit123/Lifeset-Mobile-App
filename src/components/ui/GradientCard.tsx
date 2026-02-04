import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

interface GradientCardProps {
  children: React.ReactNode;
  gradient?: boolean;
  gradientColors?: string[];
  style?: ViewStyle;
  padding?: number;
}

export default function GradientCard({
  children,
  gradient = false,
  gradientColors,
  style,
  padding = spacing.base,
}: GradientCardProps) {
  const cardStyle = [
    styles.card,
    { padding },
    style,
  ];
  
  if (gradient) {
    return (
      <LinearGradient
        colors={gradientColors || [colors.white, colors.gray50]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={cardStyle}
      >
        {children}
      </LinearGradient>
    );
  }
  
  return (
    <View style={[cardStyle, { backgroundColor: colors.white }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
});










