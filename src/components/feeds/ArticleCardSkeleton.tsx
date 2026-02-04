import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from '../ui/Skeleton';
import { spacing } from '../../theme/spacing';
import { colors } from '../../theme/colors';

export const ArticleCardSkeleton: React.FC = () => {
  return (
    <View style={styles.container}>
      <Skeleton width="100%" height={200} borderRadius={12} />
      <View style={styles.content}>
        <Skeleton width="80%" height={20} style={styles.title} />
        <Skeleton width="100%" height={16} style={styles.text} />
        <Skeleton width="90%" height={16} style={styles.text} />
        <Skeleton width="60%" height={16} style={styles.text} />
      </View>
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
  content: {
    marginTop: spacing.md,
  },
  title: {
    marginBottom: spacing.sm,
  },
  text: {
    marginTop: spacing.xs,
  },
});
