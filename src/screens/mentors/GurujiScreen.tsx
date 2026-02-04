import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import Card from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';

export default function GurujiScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);

  const { data: content, isLoading, refetch } = useQuery({
    queryKey: ['guruji-content'],
    queryFn: async () => {
      const response = await globalApiClient.get('/mentors/guruji');
      return response.data.data || response.data;
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  if (isLoading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Guruji</Text>
          <Text style={styles.headerSubtitle}>Wisdom from Industry Leaders</Text>
        </View>

        {content && content.length > 0 ? (
          content.map((item: any) => (
            <Card
              key={item.id}
              style={styles.contentCard}
              onPress={() => navigation.navigate('GurujiDetail', { contentId: item.id })}
              variant="default"
            >
              <View style={styles.contentHeader}>
                <View style={[styles.iconContainer, { backgroundColor: colors.warning }]}>
                  <Ionicons name="sparkles" size={24} color={colors.textInverse} />
                </View>
                <View style={styles.contentInfo}>
                  <Text style={styles.contentTitle}>{item.title}</Text>
                  <Text style={styles.contentAuthor}>By {item.author || 'Guruji'}</Text>
                </View>
              </View>
              <Text style={styles.contentDescription} numberOfLines={3}>
                {item.description || item.content}
              </Text>
              <View style={styles.contentFooter}>
                <Text style={styles.contentDate}>
                  {new Date(item.createdAt).toLocaleDateString()}
                </Text>
                <View style={styles.readMoreContainer}>
                  <Text style={styles.readMoreText}>Read More</Text>
                  <Ionicons name="arrow-forward" size={16} color={colors.primary} />
                </View>
              </View>
            </Card>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="book-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No Guruji content available</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: spacing.xl,
    paddingTop: spacing['2xl'],
    paddingBottom: spacing.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  contentCard: {
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.base,
  },
  contentHeader: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  contentInfo: {
    flex: 1,
  },
  contentTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  contentAuthor: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  contentDescription: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  contentFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  contentDate: {
    ...typography.small,
    color: colors.textSecondary,
  },
  readMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  readMoreText: {
    ...typography.captionBold,
    color: colors.textPrimary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing['5xl'],
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

