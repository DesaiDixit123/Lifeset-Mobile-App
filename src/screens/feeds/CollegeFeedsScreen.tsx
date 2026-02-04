import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';

export default function CollegeFeedsScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const { user } = useAuthStore();

  const { data: feeds, isLoading, refetch } = useQuery({
    queryKey: ['college-feeds'],
    queryFn: async () => {
      const response = await globalApiClient.get('/feeds', {
        params: { type: 'COLLEGE_FEED' },
      });
      return response.data.data || response.data;
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const queryClient = useQueryClient();

  const likeMutation = useMutation({
    mutationFn: (feedId: string) => globalApiClient.post(`/feeds/${feedId}/like`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['college-feeds'] });
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: (feedId: string) => globalApiClient.post(`/feeds/${feedId}/bookmark`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['college-feeds'] });
    },
  });

  const handleLike = (feedId: string) => {
    likeMutation.mutate(feedId);
  };

  const handleBookmark = (feedId: string) => {
    bookmarkMutation.mutate(feedId);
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
          <Text style={styles.headerTitle}>College Feeds</Text>
          <Text style={styles.headerSubtitle}>Stay updated with college news and events</Text>
        </View>

        {feeds && feeds.length > 0 ? (
          feeds.map((feed: any) => (
            <Card
              key={feed.id}
              style={styles.feedCard}
              onPress={() => navigation.navigate('FeedDetail', { feedId: feed.id })}
              variant="default"
            >
              {/* Header */}
              <View style={styles.feedHeader}>
                <View style={styles.userInfo}>
                  <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                    <Text style={styles.avatarText}>
                      {feed.user?.email?.charAt(0).toUpperCase() || 'U'}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.userName}>
                      {feed.user?.email?.split('@')[0] || 'User'}
                    </Text>
                    <Text style={styles.timeAgo}>
                      {new Date(feed.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Content */}
              <Text style={styles.feedTitle}>{feed.title}</Text>
              <Text style={styles.feedDescription} numberOfLines={3}>
                {feed.description}
              </Text>

              {/* Images */}
              {feed.images && feed.images.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesContainer}>
                  {feed.images.map((image: string, index: number) => (
                    <Image key={index} source={{ uri: image }} style={styles.feedImage} />
                  ))}
                </ScrollView>
              )}

              {/* Actions */}
              <View style={styles.feedActions}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => handleLike(feed.id)}
                >
                  <Ionicons name="heart-outline" size={20} color={colors.textSecondary} />
                  <Text style={styles.actionText}>{feed._count?.likes || 0}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionButton}>
                  <Ionicons name="chatbubble-outline" size={20} color={colors.textSecondary} />
                  <Text style={styles.actionText}>{feed._count?.comments || 0}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => handleBookmark(feed.id)}
                >
                  <Ionicons name="bookmark-outline" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </Card>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="school-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No college feeds available</Text>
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
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xl,
    paddingBottom: spacing['2xl'],
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 28,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    fontWeight: typography.fontWeight.bold,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  feedCard: {
    marginHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  avatarText: {
    ...typography.bodyBold,
    fontSize: 20,
    color: colors.textInverse,
  },
  userName: {
    ...typography.bodyBold,
    color: colors.textPrimary,
  },
  timeAgo: {
    ...typography.small,
    color: colors.textSecondary,
    marginTop: spacing.xs / 2,
  },
  feedTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  feedDescription: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    textAlign: 'justify', // Justify alignment
  },
  imagesContainer: {
    marginBottom: spacing.md,
  },
  feedImage: {
    width: 200,
    height: 200,
    borderRadius: BUTTON_BORDER_RADIUS,
    marginRight: spacing.sm,
  },
  feedActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    marginTop: spacing.md,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing.lg,
  },
  actionText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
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
    marginTop: spacing.base,
  },
});

