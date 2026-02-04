import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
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

export default function FeedDetailScreen({ navigation, route }: any) {
  const { feedId } = route.params;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: feed, isLoading } = useQuery({
    queryKey: ['feed-detail', feedId],
    queryFn: async () => {
      const response = await globalApiClient.get(`/feeds/${feedId}`);
      return response.data.data || response.data;
    },
  });

  const { data: comments } = useQuery({
    queryKey: ['feed-comments', feedId],
    queryFn: async () => {
      const response = await globalApiClient.get(`/feeds/${feedId}/comments`);
      return response.data.data || response.data;
    },
  });

  const likeMutation = useMutation({
    mutationFn: () => globalApiClient.post(`/feeds/${feedId}/like`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feed-detail', feedId] });
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: () => globalApiClient.post(`/feeds/${feedId}/bookmark`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feed-detail', feedId] });
    },
  });

  const handleLike = () => {
    likeMutation.mutate();
  };

  const handleBookmark = () => {
    bookmarkMutation.mutate();
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!feed) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="document-text-outline" size={64} color={colors.textTertiary} />
        <Text style={styles.emptyText}>Feed not found</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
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
              <Text style={styles.postTime}>
                {new Date(feed.createdAt).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
            </View>
          </View>
        </View>

        {/* Content */}
        <Card style={styles.content} variant="default">
          <Text style={styles.title}>{feed.title}</Text>
          <Text style={styles.description}>
            {(() => {
              const text = feed.description || feed.content || '';
              // Remove HTML tags and decode entities
              return text
                .replace(/<[^>]*>/g, '')
                .replace(/&nbsp;/g, ' ')
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'")
                .trim();
            })()}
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
          <View style={styles.actionsContainer}>
            <TouchableOpacity style={styles.actionButton} onPress={handleLike}>
              <Ionicons name="heart-outline" size={20} color={colors.primary} />
              <Text style={styles.actionCount}>{feed._count?.likes || 0}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="chatbubble-outline" size={20} color={colors.primary} />
              <Text style={styles.actionCount}>{feed._count?.comments || 0}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} onPress={handleBookmark}>
              <Ionicons name="bookmark-outline" size={20} color={colors.primary} />
              <Text style={styles.actionText}>Save</Text>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Comments Section */}
        <View style={styles.commentsSection}>
          <Text style={styles.commentsTitle}>Comments ({comments?.length || 0})</Text>
          {comments && comments.length > 0 ? (
            comments.map((comment: any) => (
              <Card key={comment.id} style={styles.commentCard} variant="default">
                <View style={styles.commentHeader}>
                  <View style={[styles.commentAvatar, { backgroundColor: colors.primary }]}>
                    <Text style={styles.commentAvatarText}>
                      {comment.user?.email?.charAt(0).toUpperCase() || 'U'}
                    </Text>
                  </View>
                  <View style={styles.commentInfo}>
                    <Text style={styles.commentUserName}>
                      {comment.user?.email?.split('@')[0] || 'User'}
                    </Text>
                    <Text style={styles.commentTime}>
                      {new Date(comment.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.commentText}>{comment.content}</Text>
              </Card>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="chatbubbles-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.noComments}>No comments yet</Text>
            </View>
          )}
        </View>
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
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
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
  postTime: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs / 2,
  },
  content: {
    margin: layout.screenPadding,
    marginTop: spacing.md,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.base,
  },
  imagesContainer: {
    marginBottom: spacing.base,
  },
  feedImage: {
    width: 300,
    height: 200,
    borderRadius: spacing.sm,
    marginRight: spacing.sm,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.base,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing['2xl'],
    gap: spacing.xs,
  },
  actionCount: {
    ...typography.captionBold,
    color: colors.textSecondary,
  },
  actionText: {
    ...typography.captionBold,
    color: colors.textSecondary,
  },
  commentsSection: {
    margin: layout.screenPadding,
    marginTop: spacing.md,
  },
  commentsTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.base,
  },
  commentCard: {
    marginBottom: spacing.md,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  commentAvatarText: {
    ...typography.captionBold,
    fontSize: 14,
    color: colors.textInverse,
  },
  commentInfo: {
    flex: 1,
  },
  commentUserName: {
    ...typography.captionBold,
    color: colors.textPrimary,
  },
  commentTime: {
    ...typography.small,
    color: colors.textSecondary,
  },
  commentText: {
    ...typography.body,
    color: colors.textSecondary,
    marginLeft: spacing['4xl'],
  },
  emptyContainer: {
    alignItems: 'center',
    padding: spacing.xl,
  },
  noComments: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

