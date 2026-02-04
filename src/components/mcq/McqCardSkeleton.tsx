import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from '../ui/Skeleton';
import { spacing } from '../../theme/spacing';
import { colors } from '../../theme/colors';

export const McqCardSkeleton: React.FC = () => {
  return (
    <View style={styles.container}>
      <Skeleton width="100%" height={16} style={styles.category} />
      <Skeleton width="90%" height={24} style={styles.question} />
      <Skeleton width="100%" height={16} style={styles.option} />
      <Skeleton width="95%" height={16} style={styles.option} />
      <Skeleton width="90%" height={16} style={styles.option} />
      <Skeleton width="85%" height={16} style={styles.option} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 12,
    marginBottom: spacing.md,
    padding: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  category: {
    marginBottom: spacing.sm,
  },
  question: {
    marginBottom: spacing.md,
  },
  option: {
    marginTop: spacing.sm,
  },
});
