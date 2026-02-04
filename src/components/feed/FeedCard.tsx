import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import FastImage from 'react-native-fast-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { CARD_BORDER_RADIUS } from '../../theme/layout';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

type FeedItem = {
  id: string;
  type: 'content' | 'ad';
  data?: any;
};

interface FeedCardProps {
  item: FeedItem;
  onLike: (feedId: string) => void;
  onBookmark: (feedId: string) => void;
  onComment: (feedId: string) => void;
  onPress: (feedId: string) => void;
}

export default function FeedCard({
  item,
  onLike,
  onBookmark,
  onComment,
  onPress,
}: FeedCardProps) {
  const post = item.data;
  const postType = post?.type || 'GENERAL';

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'JOB':
        return colors.primary;
      case 'QUIZ':
        return colors.success;
      case 'EVENT':
        return colors.warning;
      default:
        return colors.textSecondary;
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.95}
        onPress={() => onPress(post.id)}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.userInfo}>
            {post.user?.profileImage ? (
              <FastImage
                source={{ uri: post.user.profileImage, priority: FastImage.priority.normal }}
                style={styles.avatar}
                resizeMode={FastImage.resizeMode.cover}
              />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>
                  {post.user?.email?.charAt(0).toUpperCase() || 'U'}
                </Text>
              </View>
            )}
            <View style={styles.userDetails}>
              <Text style={styles.userName} numberOfLines={1}>
                {post.user?.email?.split('@')[0] || 'User'}
              </Text>
              <Text style={styles.postTime}>
                {new Date(post.createdAt).toLocaleDateString()}
              </Text>
            </View>
          </View>
          <View style={[styles.typeBadge, { backgroundColor: getTypeColor(postType) }]}>
            <Text style={styles.typeText}>{postType}</Text>
          </View>
        </View>

        {/* Content */}
        <View style={styles.content}>
          <Text style={styles.postTitle} numberOfLines={2}>
            {post.title}
          </Text>
          <Text style={styles.postDescription} numberOfLines={4}>
            {post.description}
          </Text>

          {post.images && post.images.length > 0 && (
            <FastImage
              source={{ uri: post.images[0], priority: FastImage.priority.normal }}
              style={styles.postImage}
              resizeMode={FastImage.resizeMode.cover}
            />
          )}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => onLike(post.id)}
          >
            <Ionicons
              name="heart-outline"
              size={24}
              color={colors.textPrimary}
            />
            <Text style={styles.actionCount}>
              {post._count?.likes || 0}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => onComment(post.id)}
          >
            <Ionicons
              name="chatbubble-outline"
              size={24}
              color={colors.textPrimary}
            />
            <Text style={styles.actionCount}>
              {post._count?.comments || 0}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => onBookmark(post.id)}
          >
            <Ionicons
              name="bookmark-outline"
              size={24}
              color={colors.textPrimary}
            />
          </TouchableOpacity>

          {postType === 'JOB' && (
            <TouchableOpacity
              style={styles.applyButton}
              onPress={() => onPress(post.id)}
            >
              <Text style={styles.applyButtonText}>Apply</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.background,
  },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginVertical: spacing.sm,
    borderRadius: CARD_BORDER_RADIUS,
    padding: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    ...typography.bodyBold,
    fontSize: 20,
    color: colors.textInverse,
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    ...typography.bodyBold,
    color: colors.textPrimary,
  },
  postTime: {
    ...typography.small,
    color: colors.textSecondary,
    marginTop: spacing.xs / 2,
  },
  typeBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 8,
  },
  typeText: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textInverse,
    fontSize: 10,
  },
  content: {
    flex: 1,
    marginBottom: spacing.md,
  },
  postTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  postDescription: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  postImage: {
    width: '100%',
    height: 200,
    borderRadius: CARD_BORDER_RADIUS,
    marginTop: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: spacing.lg,
  },
  actionCount: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: spacing.xs,
  },
  applyButton: {
    marginLeft: 'auto',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  applyButtonText: {
    ...typography.bodyBold,
    color: colors.textInverse,
  },
});
