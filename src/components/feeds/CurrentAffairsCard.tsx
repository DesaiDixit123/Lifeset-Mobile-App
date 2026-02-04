import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Share,
  Alert,
  ActivityIndicator,
  Linking,
  ScrollView,
  Image,
} from 'react-native';
import FastImage from 'react-native-fast-image';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RenderHTML from 'react-native-render-html';
import { useWindowDimensions } from 'react-native';
import { globalApiClient } from '../../services/api/client';
import Card from '../ui/Card';
import ReportModal from '../ui/ReportModal';
import ProfileCompletionModal from '../ui/ProfileCompletionModal';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { CARD_BORDER_RADIUS } from '../../theme/layout';
import { extractImageUrl } from '../../utils/imageUtils';

interface CurrentAffairsCardProps {
  article: any;
  onPress: (article: any) => void;
  onViewStart?: (articleId: string) => void;
  onViewEnd?: (articleId: string, duration: number) => void;
  onReadMore?: (articleId: string) => void; // Callback when Read More is clicked
}

const CurrentAffairsCard = React.memo(({
  article,
  onPress,
  onViewStart,
  onViewEnd,
  onReadMore,
}: CurrentAffairsCardProps) => {
  const { width } = useWindowDimensions();
  const [isBookmarked, setIsBookmarked] = useState(article.isBookmarked || false);
  const [showReportModal, setShowReportModal] = useState(false);
  const viewStartTime = useRef<number | null>(null);
  const queryClient = useQueryClient();
  const buttonPressedRef = useRef(false);
  const { checkAndProceed, showModal: showProfileModal, onClose: onCloseProfileModal, onCompleteProfile, completionCheck } = useProfileCompletion();

  // Sync bookmark state with prop changes
  useEffect(() => {
    if (article.isBookmarked !== undefined) {
      setIsBookmarked(article.isBookmarked);
    }
  }, [article.isBookmarked]);

  // Track view start when card becomes visible
  useEffect(() => {
    if (article.id && onViewStart) {
      viewStartTime.current = Date.now();
      onViewStart(article.id);
    }

    return () => {
      // Track view end when card is no longer visible
      if (viewStartTime.current && onViewEnd) {
        const duration = Math.floor((Date.now() - viewStartTime.current) / 1000);
        if (duration > 0) {
          onViewEnd(article.id, duration);
        }
      }
    };
  }, [article.id, onViewStart, onViewEnd]);

  // Bookmark mutation with optimistic updates
  const bookmarkMutation = useMutation({
    mutationFn: async () => {
      // Use a shorter timeout for bookmark operations (10 seconds)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const endpoint = `/cms/current-affairs/${article.id}/bookmark`;
      
      if (__DEV__) {
        console.log('=== Making Bookmark API Call ===');
        console.log('Endpoint:', endpoint);
        console.log('Article ID:', article.id);
      }
      
      try {
        // Get token to verify it's available
        const token = await AsyncStorage.getItem('token');
        if (__DEV__) {
          console.log('=== Before API Call ===');
          console.log('Token available:', !!token);
          console.log('Token length:', token?.length || 0);
        }
        
        const response = await globalApiClient.post(endpoint, {}, {
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        
        if (__DEV__) {
          console.log('=== Bookmark API Response ===');
          console.log('Status:', response.status);
          console.log('Response data:', JSON.stringify(response.data, null, 2));
        }
        
        return response;
      } catch (error: any) {
        clearTimeout(timeoutId);
        // Handle various cancel/timeout error formats
        if (
          error.name === 'AbortError' || 
          error.name === 'CanceledError' ||
          error.code === 'ECONNABORTED' || 
          error.code === 'ERR_CANCELED' ||
          error.message === 'canceled' ||
          error.message?.toLowerCase().includes('canceled') ||
          error.message?.toLowerCase().includes('aborted')
        ) {
          throw new Error('Request was canceled. Please try again.');
        }
        throw error;
      }
    },
    onMutate: async () => {
      // Capture previous state for potential rollback
      const previousBookmarked = isBookmarked;
      // Optimistic update - immediately update UI
      setIsBookmarked(!isBookmarked);
      return { previousBookmarked };
    },
    onSuccess: (response: any, variables, context) => {
      // Backend response format: { success: true, data: { bookmarked: true/false, message: "..." } }
      // Try multiple response paths to handle different response structures
      const responseData = response?.data?.data || response?.data || response;
      
      // Extract bookmarked status from response
      let bookmarked: boolean;
      if (responseData?.bookmarked !== undefined) {
        bookmarked = responseData.bookmarked;
      } else if (response?.data?.bookmarked !== undefined) {
        bookmarked = response.data.bookmarked;
      } else {
        // Fallback to optimistic update (opposite of previous state)
        bookmarked = !context?.previousBookmarked;
      }
      
      if (__DEV__) {
        console.log('Bookmark success:', {
          articleId: article?.id,
          bookmarked,
          responseData,
          fullResponse: response?.data,
          previousState: context?.previousBookmarked,
        });
      }
      
      // Update state based on backend response
      setIsBookmarked(bookmarked);
      
      // Invalidate queries to sync state
      queryClient.invalidateQueries({ queryKey: ['current-affairs'] });
      queryClient.invalidateQueries({ queryKey: ['bookmarked-current-affairs'] });
    },
    onError: (error: any, variables, context) => {
      // Revert optimistic update on error using captured previous state
      if (context?.previousBookmarked !== undefined) {
        setIsBookmarked(context.previousBookmarked);
      }
      
      const errorMessage = error?.message || error?.response?.data?.message || error?.response?.data?.error?.message;
      
      if (__DEV__) {
        console.error('=== Bookmark Error ===');
        console.error('Article ID:', article?.id);
        console.error('Error status:', error?.response?.status);
        console.error('Error message:', errorMessage);
        console.error('Error code:', error?.code);
        console.error('Error name:', error?.name);
        console.error('Full error:', error);
        console.error('Response data:', error?.response?.data);
      }
      
      // Check if request was canceled (don't show error for canceled requests)
      const isCanceled = 
        error?.code === 'ERR_CANCELED' ||
        error?.code === 'ECONNABORTED' ||
        error?.name === 'CanceledError' ||
        error?.name === 'AbortError' ||
        errorMessage?.toLowerCase() === 'canceled' ||
        errorMessage?.toLowerCase() === 'request was canceled. please try again.' ||
        errorMessage?.toLowerCase().includes('canceled') ||
        errorMessage?.toLowerCase().includes('aborted');
      
      if (isCanceled) {
        // Don't show alert for canceled requests - they're usually intentional (component unmount, etc.)
        if (__DEV__) {
          console.log('Bookmark request was canceled (likely component unmounted or user navigated away)');
        }
        return; // Exit early, don't show error alert
      }
      
      // Handle different error types
      if (errorMessage && (errorMessage.includes('timeout') || errorMessage.includes('timed out'))) {
        Alert.alert('Timeout', 'The bookmark request took too long. Please check your connection and try again.');
      } else if (error?.response?.status === 401 || error?.response?.status === 403) {
        Alert.alert('Authentication Error', 'Please log in again to bookmark items.');
      } else {
        Alert.alert('Error', errorMessage || 'Failed to update bookmark. Please try again.');
      }
    },
  });

  // Report mutation
  const reportMutation = useMutation({
    mutationFn: async (feedback: string) => {
      return globalApiClient.post(`/cms/current-affairs/${article.id}/report`, {
        feedback,
        type: 'current-affairs',
      });
    },
    onSuccess: () => {
      setShowReportModal(false);
      Alert.alert('Success', 'Your report has been submitted. Thank you for your feedback.');
    },
    onError: (error: any) => {
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    },
  });

  const handleBookmark = () => {
    if (__DEV__) {
      console.log('=== handleBookmark CALLED ===');
      console.log('Article:', article);
      console.log('Article ID:', article?.id);
      console.log('Current isBookmarked state:', isBookmarked);
      console.log('Mutation isPending:', bookmarkMutation.isPending);
    }
    
    // Prevent multiple simultaneous bookmark requests
    if (bookmarkMutation.isPending) {
      if (__DEV__) {
        console.log('Bookmark already in progress, skipping...');
      }
      return;
    }
    
    // Validate article ID exists
    if (!article?.id) {
      Alert.alert('Error', 'Article ID is missing. Cannot bookmark.');
      if (__DEV__) {
        console.error('Bookmark failed: article.id is missing', article);
      }
      return;
    }
    
    if (__DEV__) {
      console.log('=== Triggering Bookmark Mutation ===');
      console.log('Article ID:', article.id);
      console.log('Current bookmark state:', isBookmarked);
      console.log('API Endpoint:', `/cms/current-affairs/${article.id}/bookmark`);
    }
    
    // Trigger the mutation - authentication check happens in the API client
    bookmarkMutation.mutate();
  };

  const handleShare = async () => {
    try {
      // Strip HTML for plain text share
      const plainPreviewText = (article.description || article.content || article.summary || '')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim()
        .substring(0, 200) + '...';
      
      const deepLinkUrl = `lifeset://current-affairs/${article.id}`;
      const webUrl = `https://lifeset.app/article/${article.id}`;
      const appStoreUrl = 'https://apps.apple.com/app/lifeset';
      const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.lifeset.app';
      
      // Create rich formatted share message with card design
      const shareText = `📰 *${article.title}*\n\n${plainPreviewText}\n\n━━━━━━━━━━━━━━━━\n\n🔗 Read full article:\n${webUrl}\n\n📱 *Download LifeSet App:*\n• iOS: ${appStoreUrl}\n• Android: ${playStoreUrl}\n\n💡 *If you have the app installed, tap the link above to open directly in LifeSet!*`;
      
      // Try to share with WhatsApp specifically if available
      try {
        // Use Linking to open WhatsApp with pre-filled message
        const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(shareText)}`;
        const canOpen = await Linking.canOpenURL(whatsappUrl);
        
        if (canOpen) {
          await Linking.openURL(whatsappUrl);
          return;
        }
      } catch (whatsappError) {
        // Fallback to regular share if WhatsApp not available
      }
      
      // Fallback to regular share
      await Share.share({
        message: shareText,
        title: article.title,
        url: deepLinkUrl, // Deep link for app if installed
      });
    } catch (error: any) {
      if (error.message !== 'User did not share') {
        Alert.alert('Error', 'Failed to share article.');
      }
    }
  };

  const handleReport = () => {
    // Reporting doesn't require profile completion - users should be able to report issues freely
    setShowReportModal(true);
  };

  const handleReportSubmit = async (feedback: string) => {
    await reportMutation.mutateAsync(feedback);
  };

  // Get full text without truncation
  const getPreviewText = () => {
    const text = article.description || article.content || article.summary || '';
    const cleanText = text
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
    
    // Return full text without truncation
    return cleanText;
  };

  // Format date
  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const previewText = getPreviewText();
  const imageUrl = extractImageUrl(article, ['thumbnail', 'image', 'articleImage']);
  const categoryName = article.category?.name || 'Current Affairs';
  const viewCount = article.viewCount || article._count?.views || 0;
  const articleDate = formatDate(article.createdAt || article.date);

  return (
    <>
      <Card
        style={styles.card}
        variant="default"
      >
        <View style={styles.cardContent}>
          {/* Header with Category Tag and Date on same line */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              {categoryName && (
                <Text style={styles.categoryTag}>{categoryName}</Text>
              )}
            </View>
            {/* Date */}
            <Text style={styles.date}>{articleDate}</Text>
          </View>

          {/* Image */}
          {imageUrl && (
            <FastImage
              source={{
                uri: imageUrl,
                priority: FastImage.priority.normal,
                cache: FastImage.cacheControl.immutable,
              }}
              style={styles.image}
              resizeMode={FastImage.resizeMode.cover}
              defaultSource={require('../../../assets/icons/background.png')}
            />
          )}

          {/* Title */}
          <Text style={styles.title} numberOfLines={3}>
            {article.title || 'Untitled'}
          </Text>

          {/* Description Text - Render HTML if present */}
          <ScrollView 
            style={styles.previewTextContainer}
            nestedScrollEnabled={true}
            showsVerticalScrollIndicator={false}
          >
            {previewText.includes('<') || previewText.includes('&lt;') ? (
              <RenderHTML
                contentWidth={width - spacing.base * 4}
                source={{ html: previewText }}
                baseStyle={styles.previewText}
                tagsStyles={{
                  p: { margin: 0, padding: 0, marginBottom: spacing.xs, textAlign: 'justify' },
                  strong: { fontWeight: 'bold', color: colors.textPrimary },
                  b: { fontWeight: 'bold', color: colors.textPrimary },
                  em: { fontStyle: 'italic' },
                  i: { fontStyle: 'italic' },
                  span: { color: colors.textSecondary },
                }}
                defaultTextProps={{}}
              />
            ) : (
              <Text style={styles.previewText}>
                {previewText}
              </Text>
            )}
          </ScrollView>

          {/* Footer with Read More and actions */}
          <View style={styles.footer}>
          {/* Icons on the left */}
          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={styles.actionButton}
              onPressIn={() => {
                buttonPressedRef.current = true;
              }}
              onPress={() => {
                buttonPressedRef.current = false;
                handleShare();
              }}
            >
              <Image
                source={require('../../../assets/icons/share_9318892.png')}
                style={{ width: 20, height: 20 }}
                resizeMode="contain"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPressIn={() => {
                if (__DEV__) {
                  console.log('=== Bookmark Button Pressed (onPressIn) ===');
                }
                buttonPressedRef.current = true;
              }}
              onPress={() => {
                if (__DEV__) {
                  console.log('=== Bookmark Button Pressed (onPress) ===');
                }
                buttonPressedRef.current = false;
                handleBookmark();
              }}
              disabled={bookmarkMutation.isPending}
              activeOpacity={0.7}
            >
              {bookmarkMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Image
                  source={require('../../../assets/icons/bookmark.png')}
                  style={{ 
                    width: 20, 
                    height: 20, 
                    tintColor: isBookmarked ? colors.primary : colors.textSecondary,
                    opacity: isBookmarked ? 1 : 0.5
                  }}
                  resizeMode="contain"
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPressIn={() => {
                buttonPressedRef.current = true;
              }}
              onPress={() => {
                buttonPressedRef.current = false;
                handleReport();
              }}
            >
              <Image
                source={require('../../../assets/icons/Report.png')}
                style={{ width: 20, height: 20 }}
                resizeMode="contain"
              />
            </TouchableOpacity>
          </View>

          {/* Read More Button on the right */}
          <TouchableOpacity
            style={styles.readMoreButton}
            onPress={() => {
              buttonPressedRef.current = true;
              // Call onReadMore callback if provided (for Daily Digest tracking)
              if (onReadMore) {
                onReadMore(article.id);
              }
              onPress(article);
              buttonPressedRef.current = false;
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.readMoreText}>Read More</Text>
          </TouchableOpacity>
        </View>
        </View>
      </Card>

      {/* Report Modal */}
      <ReportModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        onSubmit={handleReportSubmit}
        itemType="current-affairs"
      />
      
      {/* Profile Completion Modal */}
      <ProfileCompletionModal
        visible={showProfileModal}
        onClose={onCloseProfileModal}
        onCompleteProfile={onCompleteProfile}
        completionCheck={completionCheck}
      />
    </>
  );
});

CurrentAffairsCard.displayName = 'CurrentAffairsCard';

export default CurrentAffairsCard;

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 0, // Remove margin when used in SlideView - padding handled by container
    marginBottom: 0, // Remove margin when used in SlideView
    borderRadius: CARD_BORDER_RADIUS,
    padding: 0, // Remove padding, will be added to content
    flex: 1,
    height: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  cardContent: {
    padding: spacing.lg,
    flex: 1,
    height: '100%',
    justifyContent: 'space-between',
    minHeight: 0, // Allow flex children to shrink
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  categoryTag: {
    ...typography.small,
    fontSize: 12,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textPrimary,
    paddingHorizontal: spacing.xs,
  },
  categoryName: {
    ...typography.h4,
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
    color: '#000000', // Black color as requested
    marginBottom: spacing.sm,
  },
  categoryBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 8,
  },
  categoryText: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textPrimary,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  readMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.primary + '10',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary + '30',
  },
  readMoreText: {
    ...typography.body,
    color: colors.black,
    fontWeight: typography.fontWeight.semiBold,
    fontSize: 13,
  },
  unreadBadge: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  date: {
    ...typography.small,
    fontSize: 12,
    color: colors.textSecondary,
  },
  image: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: spacing.md,
    backgroundColor: colors.gray100,
  },
  title: {
    ...typography.h4,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 24,
    flexShrink: 1, // Allow title to shrink if needed
  },
  previewTextContainer: {
    marginBottom: spacing.md,
    backgroundColor: 'transparent',
    flexShrink: 1, // Allow container to shrink
    minHeight: 0, // Allow content to shrink
    maxHeight: 300, // Increased max height to show more content
    flex: 1, // Take available space
  },
  previewText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    flexShrink: 1, // Allow text to shrink
    textAlign: 'justify', // Justify alignment
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 'auto', // Push footer to bottom
    flexShrink: 0, // Prevent footer from shrinking
  },
  viewCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  viewCount: {
    ...typography.small,
    fontSize: 12,
    color: colors.textSecondary,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionButton: {
    padding: spacing.xs,
  },
});

