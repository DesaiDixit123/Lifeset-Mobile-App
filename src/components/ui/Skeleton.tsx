import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  style?: any;
  borderRadius?: number;
}

export const Skeleton: React.FC<SkeletonProps> = ({ 
  width = '100%', 
  height = 20, 
  style,
  borderRadius = 4,
}) => {
  return (
    <View style={[styles.skeleton, { width, height, borderRadius }, style]}>
      <ActivityIndicator size="small" color={colors.border} />
    </View>
  );
};

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.3,
  },
});
