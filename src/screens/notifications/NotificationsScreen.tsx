import React, { useState, useMemo, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Text from '../../components/ui/Text';
import Badge from '../../components/ui/Badge';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';

export default function NotificationsScreen({ navigation }: any) {
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  // Fetch notifications from API with specific types
  // Backend expects uppercase enum values: ADMIN, CURRENT_AFFAIRS, GENERAL_KNOWLEDGE, MCQ, EXAM, JOB, GOVT_VACANCY, DAILY_DIGEST, KNOW_YOURSELF
  const allowedBackendTypes = [
    'ADMIN',
    'CURRENT_AFFAIRS',
    'GENERAL_KNOWLEDGE',
    'MCQ',
    'EXAM',
    'JOB',
    'GOVT_VACANCY',
    'DAILY_DIGEST',
    'KNOW_YOURSELF',
  ];
  
  // Client-side filtering also supports these variations (for compatibility)
  const allowedTypeVariations = [
    'ADMIN',
    'CURRENT_AFFAIRS', 'CURRENT_AFFAIR', 'CA',
    'GENERAL_KNOWLEDGE', 'GK',
    'MCQ',
    'EXAM',
    'JOB',
    'GOVT_VACANCY', 'GOVERNMENT_VACANCY',
    'DAILY_DIGEST',
    'KNOW_YOURSELF',
    'SYSTEM', 'ANNOUNCEMENT', 'UPDATE', 'NOTIFICATION',
  ];

  const { data: notificationsData, isLoading, refetch, error: fetchError } = useQuery({
    queryKey: ['notifications', user?.id, 'cms-types'],
    queryFn: async () => {
      try {
        console.log('[NotificationsScreen] 🔄 Fetching CMS notifications for user:', user?.id);
        
        const allNotifications: any[] = [];
        
        // Make parallel requests for each allowed backend type (using correct enum values)
        const requests = allowedBackendTypes.map(type => 
          globalApiClient.get('/notifications', { params: { type, limit: 50 } }).catch((err: any) => {
            console.warn(`[NotificationsScreen] ⚠️ Failed to fetch type "${type}":`, err.message);
            return { data: [] };
          })
        );
        
        const results = await Promise.allSettled(requests);
        results.forEach((result) => {
          if (result.status === 'fulfilled') {
            const response = result.value as any;
            let notifications = [];
            if (response.data?.data?.data && Array.isArray(response.data.data.data)) {
              notifications = response.data.data.data;
            } else if (response.data?.data && Array.isArray(response.data.data)) {
              notifications = response.data.data;
            } else if (Array.isArray(response.data)) {
              notifications = response.data;
            } else if (Array.isArray(response.data?.notifications)) {
              notifications = response.data.notifications;
            }
            if (notifications.length > 0) {
              allNotifications.push(...notifications);
            }
          }
        });
        
        // Deduplicate notifications by ID
        const uniqueNotifications = Array.from(
          new Map(allNotifications.map((n: any) => [n.id, n])).values()
        );
        
        // Filter client-side as backup to ensure we only have allowed types
        const filteredNotifications = uniqueNotifications.filter((n: any) => {
          const notificationType = String(n.type || n.notificationType || n.notification_type || '').toUpperCase().trim();
          const dataType = String(n.data?.type || n.dataType || '').toUpperCase().trim();
          
          // Check if type matches allowed types (both notification.type and data.type)
          const matchesType = allowedTypeVariations.some(allowedType => 
            notificationType === allowedType || notificationType.includes(allowedType)
          );
          const matchesDataType = allowedTypeVariations.some(allowedType => 
            dataType === allowedType || dataType.includes(allowedType)
          );
          
          // Exclude chat and networking
          const isChat = notificationType === 'CHAT' || notificationType === 'CHAT_MESSAGE' || notificationType.includes('MESSAGE');
          const isNetworking = notificationType === 'CONNECTION' || 
                               notificationType === 'CONNECTION_REQUEST' || 
                               notificationType === 'CONNECTION_ACCEPTED' || 
                               notificationType === 'INVITATION' || 
                               notificationType === 'FRIEND_REQUEST' ||
                               notificationType.includes('CONNECTION') || 
                               notificationType.includes('INVITATION') || 
                               notificationType.includes('FRIEND');
          
          return (matchesType || matchesDataType) && !isChat && !isNetworking;
        });
        
        console.log('[NotificationsScreen] ✅ Fetched CMS notifications:', filteredNotifications.length, 'out of', allNotifications.length, 'total');
        return filteredNotifications;
      } catch (err: any) {
        console.error('[NotificationsScreen] ❌ Error fetching notifications:', {
          message: err.message,
          status: err.response?.status,
          data: err.response?.data,
        });
        return [];
      }
    },
    enabled: !!user?.id,
    retry: 2, // Retry twice on failure
    initialData: [],
    placeholderData: [],
    refetchInterval: 30000, // Auto-refresh every 30 seconds to catch new notifications
    refetchOnWindowFocus: true, // Refetch when app comes to foreground
    staleTime: 0, // Always consider data stale to ensure fresh notifications
  });

  // Notifications are already filtered by backend to only include allowed CMS types
  // Just apply read/unread filter client-side
  const notifications = useMemo(() => {
    const allNotifications = Array.isArray(notificationsData) ? notificationsData : [];
    
    // Apply read/unread filter
    if (filter === 'unread') {
      return allNotifications.filter((n: any) => !n.isRead);
    }
    return allNotifications;
  }, [notificationsData, filter]);

  // Count unread notifications (already filtered by backend)
  const unreadCount = useMemo(() => {
    const allNotifications = Array.isArray(notificationsData) ? notificationsData : [];
    return allNotifications.filter((n: any) => !n.isRead).length;
  }, [notificationsData]);

  const onRefresh = async () => {
    setRefreshing(true);
    console.log('[NotificationsScreen] 🔄 Manual refresh triggered');
    try {
      const result = await refetch();
      console.log('[NotificationsScreen] ✅ Manual refresh completed:', result.data?.length || 0, 'notifications');
    } catch (error) {
      console.error('[NotificationsScreen] ❌ Manual refresh failed:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const markAsReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      await globalApiClient.post(`/notifications/${notificationId}/read`);
    },
    onSuccess: () => {
      refetch();
    },
  });

  // Refresh notifications when screen is focused
  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        console.log('[NotificationsScreen] 🔄 Screen focused, refetching notifications');
        // Force a fresh fetch by invalidating and refetching
        refetch().then((result) => {
          console.log('[NotificationsScreen] ✅ Focus refetch completed:', result.data?.length || 0, 'notifications');
          // Log the actual notifications for debugging
          if (result.data && Array.isArray(result.data)) {
            console.log('[NotificationsScreen] 📋 Notifications list:', result.data.map((n: any) => ({
              id: n.id,
              title: n.title,
              message: n.message?.substring(0, 50),
              type: n.type,
              isRead: n.isRead,
              createdAt: n.createdAt,
            })));
          }
        }).catch((error) => {
          console.error('[NotificationsScreen] ❌ Focus refetch failed:', error);
        });
      } else {
        console.warn('[NotificationsScreen] ⚠️ No user ID, skipping refetch');
      }
    }, [user?.id, refetch])
  );

  const handleNotificationPress = async (notification: any) => {
    if (!notification.isRead) {
      markAsReadMutation.mutate(notification.id);
    }
    
    // Handle navigation based on notification type or redirectUrl
    const redirectUrl = notification.redirectUrl || notification.data?.redirectUrl;
    
    if (redirectUrl) {
      // Handle redirectUrl - could be a deep link or external URL
      try {
        console.log('[NotificationsScreen] 🔗 Handling redirectUrl:', redirectUrl);
        
        // Check if it's an external URL (http/https)
        if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://')) {
          // Check if it's an internal deep link (lifeset.app domain)
          if (redirectUrl.includes('lifeset.app') || redirectUrl.includes('localhost')) {
            // Internal deep link - parse and navigate
            try {
              const urlObj = new URL(redirectUrl);
              const path = urlObj.pathname;
              const params = Object.fromEntries(urlObj.searchParams.entries());

              console.log('[NotificationsScreen] 🔗 Navigating to internal deep link:', path, params);

              // Map URL paths to navigation routes
              if (path.includes('/articles/') || path.includes('/article/')) {
                const articleId = path.split('/').pop() || params.articleId;
                navigation.navigate('CurrentAffairsDetail', { articleId });
              } else if (path.includes('/gk/') || path.includes('/general-knowledge/')) {
                const articleId = path.split('/').pop() || params.articleId;
                navigation.navigate('GeneralKnowledgeDetail', { articleId });
              } else if (path.includes('/mcq')) {
                navigation.navigate('MCQScreen');
              } else if (path.includes('/profile')) {
                navigation.navigate('Profile');
              } else if (path.includes('/networking')) {
                navigation.navigate('Networking');
              } else if (path.includes('/dashboard') || path === '/') {
                navigation.navigate('Dashboard');
              } else if (path.includes('/jobs') || path.includes('/job/')) {
                const jobId = path.split('/').pop() || params.jobId;
                if (jobId) {
                  navigation.navigate('JobDetail', { jobId });
                } else {
                  navigation.navigate('Jobs');
                }
              } else if (path.includes('/events') || path.includes('/event/')) {
                const eventId = path.split('/').pop() || params.eventId;
                if (eventId) {
                  navigation.navigate('EventDetail', { eventId });
                } else {
                  navigation.navigate('CollegeEvents');
                }
              } else {
                // Default to dashboard
                navigation.navigate('Dashboard');
              }
            } catch (parseError) {
              console.warn('[NotificationsScreen] ⚠️ Failed to parse deep link, opening in browser:', parseError);
              // If parsing fails, open in browser as fallback
              Linking.openURL(redirectUrl).catch((err) => {
                console.error('[NotificationsScreen] ❌ Failed to open URL:', err);
              });
            }
          } else {
            // External URL - open in browser
            console.log('[NotificationsScreen] 🌐 Opening external URL:', redirectUrl);
            Linking.openURL(redirectUrl).catch((err) => {
              console.error('[NotificationsScreen] ❌ Failed to open URL:', err);
            });
          }
        } else {
          // Internal deep link (without http/https, e.g., lifeset://)
          console.log('[NotificationsScreen] 🔗 Handling internal deep link:', redirectUrl);
          if (redirectUrl.startsWith('lifeset://')) {
            // Parse lifeset:// URLs
            const path = redirectUrl.replace('lifeset://', '');
            if (path.includes('articles') || path.includes('article')) {
              const parts = path.split('/');
              const articleId = parts[parts.length - 1];
              if (articleId) {
                navigation.navigate('CurrentAffairsDetail', { articleId });
              }
            } else if (path.includes('gk') || path.includes('general-knowledge')) {
              const parts = path.split('/');
              const articleId = parts[parts.length - 1];
              if (articleId) {
                navigation.navigate('GeneralKnowledgeDetail', { articleId });
              }
            } else if (path.includes('mcq')) {
              navigation.navigate('MCQScreen');
            } else if (path.includes('profile')) {
              navigation.navigate('Profile');
            } else if (path.includes('networking')) {
              navigation.navigate('Networking');
            } else if (path.includes('dashboard') || path === '') {
              navigation.navigate('Dashboard');
            } else {
              navigation.navigate('Dashboard');
            }
          } else {
            // Unknown format - default to dashboard
            console.warn('[NotificationsScreen] ⚠️ Unknown redirectUrl format, navigating to dashboard');
            navigation.navigate('Dashboard');
          }
        }
      } catch (error: any) {
        console.error('[NotificationsScreen] ❌ Error handling redirectUrl:', error);
        // Fallback: try to open as URL, or navigate to dashboard
        try {
          if (redirectUrl.startsWith('http://') || redirectUrl.startsWith('https://') || redirectUrl.startsWith('lifeset://')) {
            await Linking.openURL(redirectUrl);
          } else {
            navigation.navigate('Dashboard');
          }
        } catch (fallbackError) {
          console.error('[NotificationsScreen] ❌ Fallback navigation also failed:', fallbackError);
          navigation.navigate('Dashboard');
        }
      }
      return; // Exit early if redirectUrl was handled
    }
    
    // Handle navigation based on notification type (if no redirectUrl)
    if (!redirectUrl) {
      const type = notification.type?.toUpperCase() || notification.type;
      
      switch (type) {
        case 'EVENT':
        case 'COLLEGE_EVENT':
          if (notification.eventId || notification.data?.eventId) {
            navigation.navigate('EventDetail', { 
              eventId: notification.eventId || notification.data?.eventId 
            });
          } else {
            navigation.navigate('CollegeEvents');
          }
          break;
        case 'CHAT':
        case 'CHAT_MESSAGE':
          if (notification.userId || notification.data?.userId || notification.data?.senderId) {
            navigation.navigate('Chat', { 
              userId: notification.userId || notification.data?.userId || notification.data?.senderId 
            });
          } else {
            navigation.navigate('Networking');
          }
          break;
        case 'CONNECTION_REQUEST':
          // Navigate to networking invites tab
          navigation.navigate('Networking');
          break;
        case 'CONNECTION_ACCEPTED':
          if (notification.userId || notification.data?.userId) {
            navigation.navigate('Chat', { 
              userId: notification.userId || notification.data?.userId 
            });
          } else {
            navigation.navigate('Networking');
          }
          break;
        case 'INVITATION':
          navigation.navigate('Networking');
          break;
        default:
          // Navigate to dashboard or stay on notifications
          break;
      }
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'JOB':
        return 'briefcase';
      case 'CHAT':
      case 'chat':
      case 'chat_message':
        return 'chatbubble';
      case 'EXAM':
        return 'school';
      case 'EVENT':
      case 'COLLEGE_EVENT':
      case 'event':
        return 'calendar';
      case 'CONNECTION_REQUEST':
      case 'connection_request':
        return 'person-add';
      case 'CONNECTION_ACCEPTED':
      case 'connection_accepted':
        return 'checkmark-circle';
      case 'INVITATION':
      case 'invitation':
        return 'mail';
      case 'SYSTEM':
        return 'notifications';
      default:
        return 'notifications';
    }
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'JOB':
        return colors.primary;
      case 'CHAT':
      case 'chat':
      case 'chat_message':
        return '#34C759';
      case 'EXAM':
        return '#AF52DE';
      case 'EVENT':
      case 'COLLEGE_EVENT':
      case 'event':
        return '#FF9500';
      case 'CONNECTION_REQUEST':
      case 'connection_request':
        return '#007AFF';
      case 'CONNECTION_ACCEPTED':
      case 'connection_accepted':
        return '#34C759';
      case 'INVITATION':
      case 'invitation':
        return '#FF9500';
      case 'SYSTEM':
        return '#FF9500';
      default:
        return colors.primary;
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} ${diffMins === 1 ? 'minute' : 'minutes'} ago`;
    if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
    if (diffDays < 7) return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
    return date.toLocaleDateString();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Notifications</Text>
          <View style={styles.headerRight}>
            {unreadCount > 0 && (
              <Badge count={unreadCount} variant="small" />
            )}
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterContainer}>
          <TouchableOpacity
            style={[styles.filterTab, filter === 'all' && styles.activeFilterTab]}
            onPress={() => setFilter('all')}
          >
            <Text style={[styles.filterText, filter === 'all' && styles.activeFilterText]}>
              All
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterTab, filter === 'unread' && styles.activeFilterTab]}
            onPress={() => setFilter('unread')}
          >
            <Text style={[styles.filterText, filter === 'unread' && styles.activeFilterText]}>
              Unread
            </Text>
            {unreadCount > 0 && (
              <Badge count={unreadCount} variant="small" style={styles.filterBadge} />
            )}
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading notifications...</Text>
          </View>
        ) : fetchError ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
            <Text style={styles.emptyText}>Failed to load notifications</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => refetch()}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            style={styles.content}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
            showsVerticalScrollIndicator={false}
          >
            {notifications.length > 0 ? (
              notifications.map((notification: any) => {
                const icon = getNotificationIcon(notification.type);
                const color = getNotificationColor(notification.type);
                return (
                  <TouchableOpacity
                    key={notification.id}
                    onPress={() => handleNotificationPress(notification)}
                    activeOpacity={0.7}
                  >
                    <Card
                      style={[
                        styles.notificationCard,
                        !notification.isRead && styles.unreadCard,
                      ]}
                      variant="default"
                      padding={spacing.lg}
                    >
                      <View style={styles.notificationContent}>
                        <View
                          style={[
                            styles.iconContainer,
                            { backgroundColor: `${color}15` },
                          ]}
                        >
                          <Ionicons
                            name={icon as any}
                            size={24}
                            color={color}
                          />
                        </View>
                        <View style={styles.notificationTextContainer}>
                          <View style={styles.notificationHeader}>
                            <Text style={styles.notificationTitle}>{notification.title}</Text>
                            {!notification.isRead && (
                              <View style={styles.unreadDot} />
                            )}
                          </View>
                          <Text style={styles.notificationMessage} numberOfLines={2}>
                            {notification.message}
                          </Text>
                          <Text style={styles.notificationTime}>
                            {formatTime(notification.createdAt)}
                          </Text>
                        </View>
                        <TouchableOpacity style={styles.moreButton}>
                          <Ionicons name="ellipsis-vertical" size={20} color={colors.textTertiary} />
                        </TouchableOpacity>
                      </View>
                    </Card>
                  </TouchableOpacity>
                );
              })
            ) : (
              <View style={styles.emptyContainer}>
                <Ionicons name="notifications-off-outline" size={64} color={colors.textTertiary} />
                <Text style={styles.emptyText}>
                  {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                </Text>
              </View>
            )}
          </ScrollView>
        )}
      </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    padding: spacing.xs,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 28,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
    alignItems: 'flex-end',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap: spacing.md,
  },
  filterTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.base,
    borderRadius: 8,
    backgroundColor: colors.background,
    gap: spacing.xs,
  },
  activeFilterTab: {
    backgroundColor: colors.primary,
  },
  filterText: {
    ...typography.bodyBold,
    color: colors.textSecondary,
  },
  activeFilterText: {
    color: colors.white,
  },
  filterBadge: {
    marginLeft: spacing.xs,
  },
  content: {
    flex: 1,
  },
  notificationCard: {
    marginHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  unreadCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationTextContainer: {
    flex: 1,
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  notificationTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  notificationMessage: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  notificationTime: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  moreButton: {
    padding: spacing.xs,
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  retryButton: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  retryButtonText: {
    ...typography.bodyBold,
    color: colors.white,
  },
});



