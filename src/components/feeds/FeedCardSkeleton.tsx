import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from '../ui/Skeleton';
import { spacing } from '../../theme/spacing';
import { colors } from '../../theme/colors';

export const FeedCardSkeleton: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Skeleton width={40} height={40} borderRadius={20} />
        <View style={styles.headerText}>
          <Skeleton width={120} height={16} />
          <Skeleton width={80} height={12} style={styles.subtitle} />
        </View>
      </View>
      <Skeleton width="100%" height={180} borderRadius={8} style={styles.image} />
      <Skeleton width="85%" height={20} style={styles.title} />
      <Skeleton width="100%" height={16} style={styles.text} />
      <Skeleton width="90%" height={16} style={styles.text} />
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerText: {
    marginLeft: spacing.sm,
    flex: 1,
  },
  subtitle: {
    marginTop: spacing.xs,
  },
  image: {
    marginBottom: spacing.md,
  },
  title: {
    marginBottom: spacing.sm,
  },
  text: {
    marginTop: spacing.xs,
  },
});
