import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import ProfileCompletionModal from '../../components/ui/ProfileCompletionModal';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import FeedCard from '../../components/feed/FeedCard';
import AdCard from '../../components/feed/AdCard';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// Feed Item Type
type FeedItem = {
  id: string;
  type: 'content' | 'ad';
  data?: any;
};

// Ad Injection: Every 5th item with real ads from backend
function injectAds(content: FeedItem[], adCampaigns: any[]): FeedItem[] {
  const result: FeedItem[] = [];
  let adIndex = 0;

  content.forEach((item, index) => {
    result.push(item);

    // Inject ad after every 5 content items
    if ((index + 1) % 5 === 0 && adCampaigns.length > 0) {
      // Cycle through available ads
      const adCampaign = adCampaigns[adIndex % adCampaigns.length];
      result.push({
        id: `ad-${adCampaign.id}-${index}`,
        type: 'ad',
        data: adCampaign,
      });
      adIndex++;
    }
  });

  return result;
}

export default function FeedScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const scrollViewRef = useRef<ScrollView>(null);
  const { checkAndProceed, showModal: showProfileModal, onClose: onCloseProfileModal, onCompleteProfile, completionCheck } = useProfileCompletion();

  // Fetch active ad campaigns
  const { data: adCampaigns = [] } = useQuery({
    queryKey: ['ad-campaigns', 'active'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/ads/campaigns/active');
        return response.data.data || response.data || [];
      } catch (error: any) {
        if (__DEV__) {
          console.error('Ad campaigns fetch error:', error.response?.data || error.message);
        }
        return [];
      }
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Initial feed fetch (only 5 items for instant load)
  const { data: initialData, isLoading, refetch } = useQuery({
    queryKey: ['feed-posts', 'initial'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/feeds', {
          params: { type: 'GENERAL', limit: 5, page: 1 },
        });
        const feedData = response.data.data?.data || response.data.data || [];
        const pagination = response.data.data?.pagination || response.data.pagination;
        return {
          feeds: Array.isArray(feedData) ? feedData : [],
          pagination: pagination || { page: 1, totalPages: 1 },
        };
      } catch (error: any) {
        if (__DEV__) {
          console.error('Feed fetch error:', error.response?.data || error.message);
        }
        throw error;
      }
    },
    retry: 1,
    staleTime: 0, // Always fetch fresh data
  });

  // Load more feeds (prefetch)
  const loadMore = useCallback(async () => {
    if (isFetching || !hasMore) return;

    setIsFetching(true);
    try {
      const nextPage = page + 1;
      const response = await globalApiClient.get('/feeds', {
        params: { type: 'GENERAL', limit: 10, page: nextPage },
      });
      const feedData = response.data.data?.data || response.data.data || [];
      const pagination = response.data.data?.pagination || response.data.pagination;

      if (Array.isArray(feedData) && feedData.length > 0) {
        // Update query cache with new items
        queryClient.setQueryData(['feed-posts', 'initial'], (old: any) => {
          const oldFeeds = old?.feeds || [];
          return {
            feeds: [...oldFeeds, ...feedData],
            pagination: pagination || old?.pagination,
          };
        });
        setPage(nextPage);
        setHasMore(nextPage < (pagination?.totalPages || 1));
      } else {
        setHasMore(false);
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error('Load more error:', error.response?.data || error.message);
      }
    } finally {
      setIsFetching(false);
    }
  }, [page, hasMore, isFetching, queryClient]);

  // Transform feeds to FeedItem format with ads
  const feedItems: FeedItem[] = useMemo(() => {
    if (!initialData?.feeds) return [];
    
    const contentItems: FeedItem[] = initialData.feeds.map((post: any) => ({
      id: post.id,
      type: 'content' as const,
      data: post,
    }));

    return injectAds(contentItems, adCampaigns || []);
  }, [initialData, adCampaigns]);

  // Mutations
  const likeMutation = useMutation({
    mutationFn: (feedId: string) => globalApiClient.post(`/feeds/${feedId}/like`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feed-posts'] });
    },
  });

  const bookmarkMutation = useMutation({
    mutationFn: (feedId: string) => globalApiClient.post(`/feeds/${feedId}/bookmark`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['feed-posts'] });
    },
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setPage(1);
    setHasMore(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const handleLike = useCallback((feedId: string) => {
    likeMutation.mutate(feedId);
  }, [likeMutation]);

  const handleBookmark = useCallback((feedId: string) => {
    checkAndProceed(() => {
      bookmarkMutation.mutate(feedId);
    });
  }, [bookmarkMutation, checkAndProceed]);

  const handleComment = useCallback((feedId: string) => {
    navigation.navigate('FeedDetail', { feedId });
  }, [navigation]);

  const handlePress = useCallback((feedId: string) => {
    navigation.navigate('FeedDetail', { feedId });
  }, [navigation]);

  // Track ad campaign impression
  const trackAdImpression = useCallback(async (adCampaignId: string) => {
    try {
      await globalApiClient.post('/ads/campaigns/impression', {
        adCampaignId,
      });
      if (__DEV__) {
        console.log('Ad impression tracked:', adCampaignId);
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error('Ad impression tracking error:', error.response?.data || error.message);
      }
    }
  }, []);

  // Track feed item view (analytics)
  const trackFeedItemView = useCallback(async (feedId: string) => {
    try {
      // You can add analytics tracking here
      // For example, track to your analytics service
      if (__DEV__) {
        console.log('Feed item viewed:', feedId);
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error('Feed view tracking error:', error);
      }
    }
  }, []);

  // Render item
  // Render feed item
  const renderFeedItem = useCallback((item: FeedItem) => {
    if (item.type === 'ad') {
      return <AdCard key={item.id} item={item} onImpression={trackAdImpression} />;
    }
    return (
      <FeedCard
        key={item.id}
        item={item}
        onLike={handleLike}
        onBookmark={handleBookmark}
        onComment={handleComment}
        onPress={handlePress}
      />
    );
  }, [handleLike, handleBookmark, handleComment, handlePress, trackAdImpression]);

  // Loading state (only show on initial load, not during prefetch)
  if (isLoading && !refreshing && feedItems.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {feedItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No posts available</Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          contentContainerStyle={styles.feedContent}
          // Reels-style settings
          pagingEnabled
          snapToInterval={SCREEN_HEIGHT}
          decelerationRate="fast"
          snapToAlignment="start"
          showsVerticalScrollIndicator={false}
          // Refresh
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          onScrollEndDrag={(e) => {
            const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
            const paddingToBottom = SCREEN_HEIGHT;
            if (layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom) {
              loadMore();
            }
          }}
        >
          {feedItems.map((item) => (
            <View key={item.id} style={{ height: SCREEN_HEIGHT }}>
              {renderFeedItem(item)}
            </View>
          ))}
          {isFetching && feedItems.length > 0 && (
            <View style={styles.footerLoader}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          )}
        </ScrollView>
      )}

      {/* Profile Completion Modal */}
      <ProfileCompletionModal
        visible={showProfileModal}
        onClose={onCloseProfileModal}
        onCompleteProfile={onCompleteProfile}
        completionCheck={completionCheck}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  },
  footerLoader: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  feedContent: {
    paddingBottom: spacing.xl,
  },
});
