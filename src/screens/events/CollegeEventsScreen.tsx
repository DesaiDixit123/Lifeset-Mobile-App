import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Share,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import ReportModal from '../../components/ui/ReportModal';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';
import { extractImageUrl } from '../../utils/imageUtils';

export default function CollegeEventsScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [reportingEventId, setReportingEventId] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const queryClient = useQueryClient();

  const { data: events, isLoading, refetch } = useQuery({
    queryKey: ['college-events'],
    queryFn: async () => {
      try {
        // Use the dedicated public endpoint for college events
        // Endpoint: GET /api/v1/cms/college-events (public, no auth required)
        const response = await globalApiClient.get('/cms/college-events', {
          params: {
            page: 1,
            limit: 50, // Fetch a reasonable number of events
            isPublished: true, // Only get published events (default: true)
            // Include registrations relation to check user registration status
            include: 'registrations',
          },
          timeout: 10000, // 10 second timeout
        });
        
        // Always log the raw response structure (works in production too)
        console.log('[CollegeEvents] 📥 Raw API response structure:', {
          hasData: !!response.data,
          hasDataData: !!response.data?.data,
          hasDataDataData: !!response.data?.data?.data,
          dataType: typeof response.data,
          dataDataType: typeof response.data?.data,
          dataDataDataType: typeof response.data?.data?.data,
          topLevelKeys: Object.keys(response.data || {}),
          dataKeys: Object.keys(response.data?.data || {}),
        });
        
        // Handle paginated response structure
        // Response format possibilities:
        // 1. { data: { data: [...], pagination: {...} } }
        // 2. { data: { items: [...], pagination: {...} } }
        // 3. { data: [...] }
        // 4. { data: { data: [...] } }
        let eventData = null;
        
        // Try different response structures
        if (Array.isArray(response.data.data?.data)) {
          eventData = response.data.data.data;
          console.log('[CollegeEvents] ✅ Found events in response.data.data.data');
        } else if (Array.isArray(response.data.data?.items)) {
          eventData = response.data.data.items;
          console.log('[CollegeEvents] ✅ Found events in response.data.data.items');
        } else if (Array.isArray(response.data.data)) {
          eventData = response.data.data;
          console.log('[CollegeEvents] ✅ Found events in response.data.data');
        } else if (Array.isArray(response.data)) {
          eventData = response.data;
          console.log('[CollegeEvents] ✅ Found events in response.data');
        } else {
          console.warn('[CollegeEvents] ⚠️ Could not find events array in response');
          console.warn('[CollegeEvents] Response structure:', JSON.stringify(response.data, null, 2).substring(0, 500));
        }
        
        // Ensure we return an array
        const eventsArray = Array.isArray(eventData) ? eventData : [];
        
        // Always log (works in production too)
        console.log('[CollegeEvents] ✅ Extracted events:', {
          count: eventsArray.length,
          pagination: response.data.data?.pagination || response.data.pagination,
          firstEventId: eventsArray[0]?.id,
          firstEventTitle: eventsArray[0]?.title,
        });
        
        if (eventsArray.length === 0) {
          console.warn('[CollegeEvents] ⚠️ No events found in response');
          console.warn('[CollegeEvents] Full response:', JSON.stringify(response.data, null, 2).substring(0, 1000));
        }
        
        return eventsArray;
      } catch (error: any) {
        // Always log errors (works in production too)
        console.error('[CollegeEvents] ❌ Error fetching events from CMS endpoint');
        console.error('[CollegeEvents] Error message:', error.message);
        console.error('[CollegeEvents] Error status:', error.response?.status);
        
        // Check if it's a backend Prisma error (400 with specific message)
        const isPrismaError = error.response?.status === 400 && 
          error.response?.data?.error?.message?.includes('include') &&
          error.response?.data?.error?.message?.includes('select');
        
        if (isPrismaError) {
          console.error('[CollegeEvents] ⚠️ Backend Prisma error: Cannot use both include and select');
          console.error('[CollegeEvents] This is a backend issue that needs to be fixed');
          console.error('[CollegeEvents] Falling back to /feeds?type=EVENT endpoint...');
          
          // Fallback to feeds endpoint if CMS endpoint has Prisma error
          try {
            const fallbackResponse = await globalApiClient.get('/feeds', {
              params: { type: 'EVENT' },
              timeout: 10000,
            });
            
            const fallbackData = fallbackResponse.data.data?.data || fallbackResponse.data.data || fallbackResponse.data;
            const fallbackArray = Array.isArray(fallbackData) ? fallbackData : [];
            
            console.log('[CollegeEvents] ✅ Fallback endpoint returned', fallbackArray.length, 'events');
            return fallbackArray;
          } catch (fallbackError: any) {
            console.error('[CollegeEvents] ❌ Fallback endpoint also failed:', fallbackError.message);
            return [];
          }
        }
        
        if (__DEV__) {
          console.error('[CollegeEvents] Full error response:', error.response?.data);
        }
        return [];
      }
    },
    retry: 1, // Reduced retries since we have fallback
    staleTime: 0, // Always fetch fresh data
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  // Bookmark mutation
  const bookmarkMutation = useMutation({
    mutationFn: async ({ eventId, isBookmarked }: { eventId: string; isBookmarked: boolean }) => {
      const endpoint = `/cms/college-events/${eventId}/bookmark`;
      const response = await globalApiClient.post(endpoint, { bookmarked: !isBookmarked });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['college-events'] });
    },
    onError: (error: any) => {
      Alert.alert('Error', 'Failed to update bookmark. Please try again.');
    },
  });

  // Report mutation
  const reportMutation = useMutation({
    mutationFn: async ({ eventId, feedback }: { eventId: string; feedback: string }) => {
      return globalApiClient.post(`/cms/college-events/${eventId}/report`, { feedback });
    },
    onSuccess: () => {
      setShowReportModal(false);
      setReportingEventId(null);
      Alert.alert('Success', 'Your report has been submitted. Thank you for your feedback.');
    },
    onError: () => {
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    },
  });

  // Share handler
  const handleShare = async (event: any) => {
    try {
      const webUrl = `https://lifeset.app/events/${event.id}`;
      const appStoreUrl = 'https://apps.apple.com/app/lifeset';
      const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.lifeset.app';
      const shareText = `📅 *${event.title}*\n\n${event.description?.substring(0, 200) || ''}\n\n━━━━━━━━━━━━━━━━\n\n🔗 View event:\n${webUrl}\n\n📱 *Download LifeSet App:*\n• iOS: ${appStoreUrl}\n• Android: ${playStoreUrl}`;
      
      await Share.share({
        message: shareText,
        title: event.title,
      });
    } catch (error: any) {
      if (error.message !== 'User did not share') {
        Alert.alert('Error', 'Failed to share event.');
      }
    }
  };

  // Bookmark handler
  const handleBookmark = (event: any) => {
    if (!event?.id) {
      Alert.alert('Error', 'Event ID is missing. Cannot bookmark.');
      return;
    }
    bookmarkMutation.mutate({ eventId: event.id, isBookmarked: event.isBookmarked || false });
  };

  // Report handler
  const handleReport = (event: any) => {
    setReportingEventId(event.id);
    setShowReportModal(true);
  };

  // Report submit handler
  const handleReportSubmit = async (feedback: string) => {
    if (!reportingEventId) return;
    await reportMutation.mutateAsync({ eventId: reportingEventId, feedback });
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
          <Text style={styles.headerTitle}>College Events</Text>
          <Text style={styles.headerSubtitle}>Discover upcoming events and activities</Text>
        </View>
        {events && events.length > 0 ? (
          events.map((event: any, index: number) => {
            // Log each event being rendered (first few only to avoid spam)
            if (index < 3) {
              console.log(`[CollegeEvents] Rendering event ${index + 1}:`, {
                id: event.id,
                title: event.title,
                isPublished: event.isPublished,
                metadata: event.metadata ? 'exists' : 'missing',
              });
            }
            // Get event image from CMS
            const eventImageUrl = extractImageUrl(event, ['image', 'imageUrl', 'thumbnail', 'eventImage']);
            
            // Handle different date formats from the new endpoint
            // Priority: eventDate > eventDates[0] > createdAt
            let eventDate: Date;
            if (event.metadata?.eventDate) {
              eventDate = new Date(event.metadata.eventDate);
            } else if (event.metadata?.eventDates && Array.isArray(event.metadata.eventDates) && event.metadata.eventDates.length > 0) {
              eventDate = new Date(event.metadata.eventDates[0]);
            } else if (event.eventDate) {
              eventDate = new Date(event.eventDate);
            } else {
              eventDate = new Date(event.createdAt);
            }
            
            return (
              <Card
                key={event.id}
                style={styles.eventCard}
                variant="default"
              >
                <View style={styles.eventHeader}>
                  {/* Event Image - Replace date box with image */}
                  {eventImageUrl ? (
                    <Image 
                      source={{ uri: eventImageUrl }} 
                      style={styles.eventImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={[styles.eventImagePlaceholder, { backgroundColor: colors.primary }]}>
                      <Ionicons name="image-outline" size={24} color={colors.textInverse} />
                    </View>
                  )}
                  <View style={styles.eventInfo}>
                    <Text style={styles.eventTitle}>{event.title}</Text>
                    <View style={styles.eventMeta}>
                      <Ionicons name="time" size={16} color={colors.textSecondary} />
                      <Text style={styles.eventTime}>
                        {eventDate.toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                      {(event.metadata?.location || event.location) && (
                        <>
                          <Ionicons name="location" size={16} color={colors.textSecondary} style={styles.metaIcon} />
                          <Text style={styles.eventLocation}>
                            {event.metadata?.location || event.location}
                          </Text>
                        </>
                      )}
                    </View>
                  </View>
                </View>
                <Text style={styles.eventDescription} numberOfLines={2}>
                  {event.description}
                </Text>
                
                {/* Action Icons: Share | Bookmark | Report */}
                <View style={styles.cardActionsContainer}>
                  <View style={styles.actionsContainer}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleShare(event)}
                    >
                      <Ionicons name="share-outline" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleBookmark(event)}
                      disabled={bookmarkMutation.isPending}
                      activeOpacity={0.7}
                    >
                      {bookmarkMutation.isPending ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <Ionicons
                          name={event.isBookmarked ? 'bookmark' : 'bookmark-outline'}
                          size={20}
                          color={event.isBookmarked ? colors.primary : colors.textSecondary}
                        />
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleReport(event)}
                    >
                      <Ionicons name="flag-outline" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  
                  {/* View Button on the right */}
                  <Button
                    title="View"
                    onPress={() => navigation.navigate('EventDetail', { eventId: event.id })}
                    variant="primary"
                    size="small"
                    style={styles.viewButton}
                  />
                </View>
              </Card>
            );
          })
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No college events available</Text>
          </View>
        )}
      </ScrollView>
      
      {/* Report Modal */}
      <ReportModal
        visible={showReportModal}
        onClose={() => {
          setShowReportModal(false);
          setReportingEventId(null);
        }}
        onSubmit={handleReportSubmit}
        itemType="college-event"
      />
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
  eventCard: {
    marginHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  eventHeader: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  eventImage: {
    width: 60,
    height: 60,
    borderRadius: BUTTON_BORDER_RADIUS,
    marginRight: spacing.md,
    backgroundColor: colors.gray100,
  },
  eventImagePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: BUTTON_BORDER_RADIUS,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  eventInfo: {
    flex: 1,
  },
  eventTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  metaIcon: {
    marginLeft: spacing.sm,
  },
  eventTime: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  eventLocation: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  eventDescription: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    textAlign: 'justify', // Justify alignment
  },
  cardActionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  actionButton: {
    padding: spacing.xs,
  },
  viewButton: {
    marginTop: 0,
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

