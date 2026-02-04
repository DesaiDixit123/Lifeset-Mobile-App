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
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { globalApiClient } from '../../../services/api/client';
import { useAuthStore } from '../../../store/authStore';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import { colors } from '../../../theme/colors';
import { typography } from '../../../theme/typography';
import { spacing } from '../../../theme/spacing';

export default function InvitesTab({ navigation }: any) {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'received' | 'sent'>('received');

  // Fetch connection requests
  const { data: requestsData, isLoading, refetch } = useQuery({
    queryKey: ['connection-requests', user?.id],
    queryFn: async () => {
      const response = await globalApiClient.get('/network/requests');
      const data = response.data.data || response.data;
      return {
        received: data.received || [],
        sent: data.sent || [],
      };
    },
    enabled: !!user?.id,
  });

  const receivedRequests = requestsData?.received || [];
  const sentRequests = requestsData?.sent || [];

  // Accept connection mutation
  const acceptMutation = useMutation({
    mutationFn: async (connectionId: string) => {
      const response = await globalApiClient.post(`/network/connections/${connectionId}/accept`);
      return response.data.data || response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
      queryClient.invalidateQueries({ queryKey: ['my-network'] });
      queryClient.invalidateQueries({ queryKey: ['chat-list'] });
    },
  });

  // Decline connection mutation
  const declineMutation = useMutation({
    mutationFn: async (connectionId: string) => {
      const response = await globalApiClient.post(`/network/connections/${connectionId}/decline`);
      return response.data.data || response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const getUserDisplayName = (userData: any) => {
    if (userData?.studentProfile?.firstName && userData?.studentProfile?.lastName) {
      return `${userData.studentProfile.firstName} ${userData.studentProfile.lastName}`;
    }
    return userData?.email?.split('@')[0] || 'User';
  };

  const getUserInitials = (userData: any) => {
    if (userData?.studentProfile?.firstName && userData?.studentProfile?.lastName) {
      return `${userData.studentProfile.firstName.charAt(0)}${userData.studentProfile.lastName.charAt(0)}`.toUpperCase();
    }
    return (userData?.email?.charAt(0) || 'U').toUpperCase();
  };

  const renderRequestCard = (request: any, type: 'received' | 'sent') => {
    const userData = type === 'received' ? request.requester : request.receiver;
    
    // Safety check - skip if no valid user data
    if (!userData || !userData.id) {
      return null;
    }
    
    const profileImage = userData?.profileImage || userData?.studentProfile?.profileImage;
    const college = userData?.studentProfile?.college?.name;
    const course = userData?.studentProfile?.course?.name;

    return (
      <Card key={request.id} style={styles.requestCard}>
        <View style={styles.requestContent}>
          <View style={styles.avatarContainer}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.avatar} resizeMode="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Text style={styles.avatarText}>{getUserInitials(userData)}</Text>
              </View>
            )}
          </View>
          <View style={styles.requestInfo}>
            <Text style={styles.userName}>{getUserDisplayName(userData)}</Text>
            {college && <Text style={styles.userDetails}>{college}</Text>}
            {course && <Text style={styles.userDetails}>{course}</Text>}
            {request.message && (
              <Text style={styles.messageText} numberOfLines={2}>
                "{request.message}"
              </Text>
            )}
            <Text style={styles.timeText}>
              {new Date(request.createdAt).toLocaleDateString()}
            </Text>
          </View>
          {type === 'received' && (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.actionButton, styles.acceptButton]}
                onPress={() => acceptMutation.mutate(request.id)}
                disabled={acceptMutation.isPending}
              >
                {acceptMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Ionicons name="checkmark" size={20} color={colors.white} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, styles.declineButton]}
                onPress={() => declineMutation.mutate(request.id)}
                disabled={declineMutation.isPending}
              >
                {declineMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Ionicons name="close" size={20} color={colors.white} />
                )}
              </TouchableOpacity>
            </View>
          )}
          {type === 'sent' && (
            <View style={styles.sentBadge}>
              <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.sentBadgeText}>Pending</Text>
            </View>
          )}
        </View>
      </Card>
    );
  };

  return (
    <View style={styles.container}>
      {/* Tab Switcher */}
      <View style={styles.tabSwitcher}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'received' && styles.activeTab]}
          onPress={() => setActiveTab('received')}
        >
          <Text style={[styles.tabText, activeTab === 'received' && styles.activeTabText]}>
            Received ({receivedRequests.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'sent' && styles.activeTab]}
          onPress={() => setActiveTab('sent')}
        >
          <Text style={[styles.tabText, activeTab === 'sent' && styles.activeTabText]}>
            Sent ({sentRequests.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : activeTab === 'received' ? (
          receivedRequests.length > 0 ? (
            receivedRequests
              .filter((request: any) => {
                const userData = request.requester;
                return userData && userData.id;
              })
              .map((request: any) => renderRequestCard(request, 'received'))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="mail-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No received invites</Text>
            </View>
          )
        ) : (
          sentRequests.length > 0 ? (
            sentRequests
              .filter((request: any) => {
                const userData = request.receiver;
                return userData && userData.id;
              })
              .map((request: any) => renderRequestCard(request, 'sent'))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="send-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No sent invites</Text>
            </View>
          )
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  activeTabText: {
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
  },
  scrollView: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing.xl * 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing.xl * 3,
  },
  emptyText: {
    ...typography.body,
    color: colors.textTertiary,
    marginTop: spacing.md,
  },
  requestCard: {
    margin: spacing.md,
    marginBottom: spacing.sm,
  },
  requestContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    marginRight: spacing.md,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  avatarPlaceholder: {
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    ...typography.heading,
    color: colors.white,
    fontSize: 20,
  },
  requestInfo: {
    flex: 1,
  },
  userName: {
    ...typography.heading,
    fontSize: 16,
    marginBottom: spacing.xs / 2,
  },
  userDetails: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  messageText: {
    ...typography.body,
    fontSize: 12,
    color: colors.textSecondary,
    fontStyle: 'italic',
    marginTop: spacing.xs,
  },
  timeText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  acceptButton: {
    backgroundColor: colors.success,
  },
  declineButton: {
    backgroundColor: colors.error,
  },
  sentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.background,
    borderRadius: 12,
    gap: spacing.xs / 2,
  },
  sentBadgeText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
  },
});
