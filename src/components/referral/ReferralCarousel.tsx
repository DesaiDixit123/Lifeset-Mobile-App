import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CAROUSEL_HEIGHT = 200;
const AUTO_SWIPE_INTERVAL = 2000; // 2 seconds

interface CarouselItem {
  id: string;
  type: 'image' | 'topPerformer';
  imageUrl?: string;
  title?: string;
  subtitle?: string;
  redirectLink?: string;
  performer?: {
    name: string;
    referrals: number;
    rank: number;
  };
}

interface ReferralCarouselProps {
  onPress?: () => void;
}

export default function ReferralCarousel({ onPress }: ReferralCarouselProps) {
  const navigation = useNavigation<any>();
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const autoSwipeTimer = useRef<NodeJS.Timeout | null>(null);

  // Fetch carousel configuration from backend
  const { data: carouselConfig } = useQuery({
    queryKey: ['referral-carousel'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/app-config/referral-carousel');
        return response.data.data || response.data;
      } catch (error) {
        return { items: [] };
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch top 3 performers
  const { data: topPerformers, isLoading: isLoadingPerformers } = useQuery({
    queryKey: ['referral-leaderboard-top-3'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/referral/leaderboard', {
          params: { limit: 3 },
        });
        const data = response.data.data || response.data || [];
        return Array.isArray(data) ? data.slice(0, 3) : [];
      } catch (error) {
        return [];
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Build carousel items from backend config and top performers
  const carouselItems: CarouselItem[] = [];
  
  // Add configured items from backend
  if (carouselConfig?.items && carouselConfig.items.length > 0) {
    carouselItems.push(...carouselConfig.items);
  }
  
  // Add top performers (only if no items from backend, or if backend items are less than 3)
  if (carouselItems.length === 0 && topPerformers && topPerformers.length > 0) {
    carouselItems.push(
      ...topPerformers.map((performer: any, index: number) => ({
        id: `performer-${performer.userId || index}`,
        type: 'topPerformer' as const,
        performer: {
          name: performer.user?.email?.split('@')[0] || performer.user?.studentProfile?.firstName || 'User',
          referrals: performer.referralCount || 0,
          rank: index + 1,
        },
      }))
    );
  }

  // Fallback to default if no items
  if (carouselItems.length === 0) {
    carouselItems.push({
      id: 'default-1',
      type: 'image',
      imageUrl: require('../../../assets/icons/referral_image.jpg'),
      // No title or subtitle - overlay removed
    });
  }

  // Auto-swipe functionality
  useEffect(() => {
    if (carouselItems.length <= 1) return;

    autoSwipeTimer.current = setInterval(() => {
      setCurrentIndex((prevIndex) => {
        const nextIndex = (prevIndex + 1) % carouselItems.length;
        scrollViewRef.current?.scrollTo({
          x: nextIndex * SCREEN_WIDTH,
          animated: true,
        });
        return nextIndex;
      });
    }, AUTO_SWIPE_INTERVAL);

    return () => {
      if (autoSwipeTimer.current) {
        clearInterval(autoSwipeTimer.current);
      }
    };
  }, [carouselItems.length]);

  const handleScroll = (event: any) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / SCREEN_WIDTH);
    setCurrentIndex(index);
  };

  const handleItemPress = async (item: CarouselItem) => {
    if (item.redirectLink) {
      try {
        // Try to open the link
        const canOpen = await Linking.canOpenURL(item.redirectLink);
        if (canOpen) {
          await Linking.openURL(item.redirectLink);
        } else {
          // If deep link doesn't work, try navigation or fallback
          if (item.redirectLink.startsWith('lifeset://')) {
            // Handle deep links - could navigate to specific screen
            const screen = item.redirectLink.replace('lifeset://', '').split('/')[0];
            if (screen === 'referral' && navigation) {
              navigation.navigate('Referral');
            }
          }
        }
      } catch (error) {
        // Fallback to default onPress handler
        if (onPress) {
          onPress();
        }
      }
    } else {
      // No redirect link, use default handler
      if (onPress) {
        onPress();
      }
    }
  };

  const renderCarouselItem = (item: CarouselItem, index: number) => {
    if (item.type === 'topPerformer' && item.performer) {
      return (
        <View key={item.id} style={styles.carouselItem}>
          <View style={styles.performerCard}>
            <View style={styles.performerHeader}>
              <View style={[styles.rankBadge, { backgroundColor: item.performer.rank === 1 ? '#FFD700' : item.performer.rank === 2 ? '#C0C0C0' : '#CD7F32' }]}>
                <Text style={styles.rankText}>#{item.performer.rank}</Text>
              </View>
              <Text style={styles.topPerformersTitle}>Top Performers</Text>
            </View>
            <View style={styles.performerContent}>
              <Text style={styles.performerName}>{item.performer.name}</Text>
              <Text style={styles.performerStats}>{item.performer.referrals} Referrals</Text>
            </View>
          </View>
        </View>
      );
    }

    // Image item
    return (
      <TouchableOpacity
        key={item.id}
        style={styles.carouselItem}
        activeOpacity={0.9}
        onPress={() => handleItemPress(item)}
      >
        {typeof item.imageUrl === 'string' ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.carouselImage}
            resizeMode="cover"
          />
        ) : (
          <Image
            source={item.imageUrl}
            style={styles.carouselImage}
            resizeMode="cover"
          />
        )}
        {/* Overlay removed - no text overlay on referral carousel images */}
      </TouchableOpacity>
    );
  };

  if (isLoadingPerformers && carouselItems.length === 1) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (carouselItems.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollViewContent}
      >
        {carouselItems.map((item, index) => renderCarouselItem(item, index))}
      </ScrollView>

      {/* Pagination dots */}
      {carouselItems.length > 1 && (
        <View style={styles.pagination}>
          {carouselItems.map((_, index) => (
            <View
              key={index}
              style={[
                styles.paginationDot,
                index === currentIndex && styles.paginationDotActive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: CAROUSEL_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  scrollView: {
    flex: 1,
  },
  scrollViewContent: {
    alignItems: 'center',
  },
  carouselItem: {
    width: SCREEN_WIDTH, // Full screen width - no margins
    height: CAROUSEL_HEIGHT,
    marginHorizontal: 0, // Remove horizontal margins to eliminate gap
  },
  carouselImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16, // Keep border radius for rounded corners
  },
  // Overlay styles removed - overlay no longer displayed
  performerCard: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 16, // Keep border radius for rounded corners
    padding: spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  performerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  rankBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  rankText: {
    ...typography.h3,
    color: colors.white,
    fontWeight: 'bold',
  },
  topPerformersTitle: {
    ...typography.h2,
    color: colors.white,
    fontWeight: 'bold',
  },
  performerContent: {
    alignItems: 'center',
  },
  performerName: {
    ...typography.h3,
    color: colors.white,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  performerStats: {
    ...typography.body,
    color: colors.white,
    opacity: 0.9,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.white,
    opacity: 0.4,
    marginHorizontal: 4,
  },
  paginationDotActive: {
    opacity: 1,
    width: 24,
  },
  loadingContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
