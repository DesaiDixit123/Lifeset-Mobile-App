import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../../services/api/client';
import { useAuthStore } from '../../../store/authStore';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import ReportModal from '../../../components/ui/ReportModal';
import Input from '../../../components/ui/Input';
import { colors } from '../../../theme/colors';
import { typography } from '../../../theme/typography';
import { spacing } from '../../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../../theme/layout';
import { extractImageUrl } from '../../../utils/imageUtils';

export default function RegisteredEventsTab({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [reportingEventId, setReportingEventId] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Debounce search query
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);
    
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  // Fetch all events
  const { data: events, isLoading, refetch } = useQuery({
    queryKey: ['college-events'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/cms/college-events', {
          params: {
            page: 1,
            limit: 50,
            isPublished: true,
          },
          timeout: 10000,
        });
        
        let eventData = null;
        if (Array.isArray(response.data.data?.data)) {
          eventData = response.data.data.data;
        } else if (Array.isArray(response.data.data?.items)) {
          eventData = response.data.data.items;
        } else if (Array.isArray(response.data.data)) {
          eventData = response.data.data;
        } else if (Array.isArray(response.data)) {
          eventData = response.data;
        }
        
        return Array.isArray(eventData) ? eventData : [];
      } catch (error: any) {
        console.error('[RegisteredEvents] Error fetching events:', error);
        return [];
      }
    },
    retry: 1,
    staleTime: 0,
  });

  // Fetch registration status for each event by checking event details
  // This is a workaround since the list endpoint doesn't return registrations
  const { data: registeredEventIds } = useQuery({
    queryKey: ['registered-event-ids', user?.id, events?.length],
    queryFn: async () => {
      if (!events || !Array.isArray(events) || events.length === 0 || !user?.id) {
        return [];
      }

      console.log('[RegisteredEvents] 🔍 Checking registration status for', events.length, 'events...');
      
      // Check each event's detail to see if user is registered
      const registrationChecks = await Promise.allSettled(
        events.map(async (event: any) => {
          try {
            // Fetch event detail which should include registrations
            const detailResponse = await globalApiClient.get(`/cms/college-events/${event.id}`);
            const eventDetail = detailResponse.data?.data || detailResponse.data;
            
            // Check if user is in registrations
            const isRegistered = eventDetail?.registrations?.some((reg: any) => {
              return reg.userId === user.id || 
                     reg.user?.id === user.id ||
                     reg.userId?.toString() === user.id?.toString() ||
                     reg.user?._id === user.id ||
                     reg.user?._id?.toString() === user.id?.toString();
            });
            
            if (isRegistered) {
              console.log('[RegisteredEvents] ✅ User is registered for event:', event.id, event.title);
              return event.id;
            }
            return null;
          } catch (error: any) {
            // If detail fetch fails, try feeds endpoint
            try {
              const feedsResponse = await globalApiClient.get(`/feeds/${event.id}`);
              const feedDetail = feedsResponse.data?.data || feedsResponse.data;
              
              const isRegistered = feedDetail?.registrations?.some((reg: any) => {
                return reg.userId === user.id || 
                       reg.user?.id === user.id ||
                       reg.userId?.toString() === user.id?.toString();
              });
              
              if (isRegistered) {
                console.log('[RegisteredEvents] ✅ User is registered for event (via feeds):', event.id);
                return event.id;
              }
            } catch (feedsError) {
              // Silently fail - event might not exist in feeds
            }
            return null;
          }
        })
      );

      const registeredIds = registrationChecks
        .filter((result) => result.status === 'fulfilled' && result.value !== null)
        .map((result: any) => result.value);

      console.log('[RegisteredEvents] 📋 Found', registeredIds.length, 'registered events:', registeredIds);
      return registeredIds;
    },
    enabled: !!user?.id && !!events && events.length > 0,
    retry: 1,
    staleTime: 30000, // Cache for 30 seconds
  });

  // Filter only registered events and apply search
  const filteredEvents = useMemo(() => {
    if (!events || !user?.id) return [];
    
    // Use the registered event IDs from the separate query
    const registeredIdsSet = new Set(registeredEventIds || []);
    
    // Filter only events user has registered for
    let registeredEvents = events.filter((event: any) => {
      // Primary method: Check against registered event IDs
      if (registeredIdsSet.has(event.id)) {
        return true;
      }
      
      // Fallback: Check registrations array if it exists (for backwards compatibility)
      if (Array.isArray(event.registrations)) {
        return event.registrations.some((reg: any) => {
          return reg.userId === user.id || 
                 reg.user?.id === user.id || 
                 reg.userId?.toString() === user.id?.toString() ||
                 reg.user?._id === user.id ||
                 reg.user?._id?.toString() === user.id?.toString();
        });
      }
      
      return false;
    });
    
    // Apply search filter
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase().trim();
      registeredEvents = registeredEvents.filter((event: any) => {
        const title = (event.title || '').toLowerCase();
        const description = (event.description || '').toLowerCase();
        const location = ((event.metadata?.location || event.location) || '').toLowerCase();
        
        return title.includes(query) || description.includes(query) || location.includes(query);
      });
    }
    
    // Log filtered results for debugging (always log)
    console.log('[RegisteredEvents] 🔍 Filtered registered events:', {
      totalEvents: events.length,
      registeredCount: registeredEvents.length,
      registeredEventIdsCount: registeredEventIds?.length || 0,
      userId: user.id,
      registeredEventIds: registeredEvents.map((e: any) => e.id),
      registeredEventTitles: registeredEvents.map((e: any) => e.title),
    });
    
    return registeredEvents;
  }, [events, user?.id, debouncedSearchQuery, registeredEventIds]);

  // Refetch when tab becomes active (user navigates to this tab)
  useFocusEffect(
    useCallback(() => {
      console.log('[RegisteredEvents] 🔄 Tab focused - refetching events...');
      if (user?.id) {
        refetch();
      }
    }, [user?.id, refetch])
  );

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
    <View style={styles.container}>
      {/* Fixed Header */}
      <View style={styles.fixedHeader}>
        <Text style={styles.headerTitle}>Registered Events</Text>
        <Text style={styles.headerSubtitle}>Events you've registered for</Text>
      </View>

      {/* Scrollable Content with Search Bar */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Search Bar - Scrolls with content */}
        <View style={styles.searchContainer}>
          <Input
            placeholder="Search registered events..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            leftIcon={<Ionicons name="search" size={20} color={colors.textTertiary} />}
            rightIcon={
              searchQuery.length > 0 ? (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  style={styles.clearButton}
                >
                  <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : undefined
            }
            style={styles.searchInput}
          />
        </View>

        {filteredEvents && filteredEvents.length > 0 ? (
          filteredEvents.map((event: any) => {
            const eventImageUrl = extractImageUrl(event, ['image', 'imageUrl', 'thumbnail', 'eventImage']);
            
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
                    <View style={styles.titleRow}>
                      <Text style={styles.eventTitle}>{event.title}</Text>
                      <View style={styles.registeredBadge}>
                        <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                        <Text style={styles.registeredText}>Registered</Text>
                      </View>
                    </View>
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
            <Text style={styles.emptyText}>
              {searchQuery.trim() ? 'No registered events found matching your search' : !user?.id ? 'Please login to see your registered events' : 'No registered events yet'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery.trim() ? 'Try adjusting your search terms' : !user?.id ? 'Login to register for events' : 'Register for events to see them here'}
            </Text>
          </View>
        )}
      </ScrollView>
      
      <ReportModal
        visible={showReportModal}
        onClose={() => {
          setShowReportModal(false);
          setReportingEventId(null);
        }}
        onSubmit={handleReportSubmit}
        itemType="college-event"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  fixedHeader: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    zIndex: 10,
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing['2xl'],
  },
  searchContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  searchInput: {
    backgroundColor: colors.surface,
  },
  clearButton: {
    padding: spacing.xs,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs / 2,
    flexWrap: 'wrap',
  },
  eventTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    flex: 1,
  },
  registeredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.success + '20',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs / 2,
    borderRadius: 12,
    gap: spacing.xs / 2,
    marginLeft: spacing.xs,
  },
  registeredText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.success,
    fontWeight: typography.fontWeight.semiBold,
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
    textAlign: 'justify',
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
    paddingHorizontal: SCREEN_PADDING,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.base,
    textAlign: 'center',
  },
  emptySubtext: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
});
