import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Input from '../../components/ui/Input';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import UserProfileCard from '../../components/ui/UserProfileCard';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';
import ProfileCompletionModal from '../../components/ui/ProfileCompletionModal';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';

export default function NetworkingScreen({ navigation }: any) {
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null); // Track which user is being connected
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { checkAndProceed, showModal: showProfileModal, onClose: onCloseProfileModal, onCompleteProfile, completionCheck } = useProfileCompletion();

  // Get current user's card
  const { data: myCard } = useQuery({
    queryKey: ['my-card', user?.id],
    queryFn: async () => {
      const response = await globalApiClient.get('/network/my-card');
      const cardData = response.data.data || response.data;
      
      // Also fetch full profile to get skills, experience, interests
      const profileResponse = await globalApiClient.get('/profiles/me');
      const profileData = profileResponse.data.data || profileResponse.data;
      
      return {
        ...cardData,
        skills: [
          ...(profileData?.studentProfile?.technicalSkills || []),
          ...(profileData?.studentProfile?.softSkills || []),
        ],
        experiences: profileData?.studentProfile?.experiences || [],
        interests: profileData?.studentProfile?.interestHobbies || [],
      };
    },
    enabled: !!user?.id,
  });

  // Get all users (excluding current user)
  const { data: allUsersData, isLoading: usersLoading, error: usersError, refetch: refetchUsers } = useQuery({
    queryKey: ['all-users', searchQuery, user?.id],
    queryFn: async () => {
      try {
        // Always log in production too
        console.log('[Networking] Fetching users, user?.id:', user?.id);
        
        const params: any = { limit: 100 };
        if (searchQuery.trim()) {
          params.search = searchQuery;
        }
        const response = await globalApiClient.get('/network/users', { params });
        
        // Always log (works in production)
        console.log('[Networking] Response status:', response.status);
        console.log('[Networking] Response data keys:', Object.keys(response.data || {}));
        console.log('[Networking] Full response structure:', JSON.stringify({
          hasSuccess: !!response.data?.success,
          hasData: !!response.data?.data,
          dataIsArray: Array.isArray(response.data?.data),
          dataDataIsArray: Array.isArray(response.data?.data?.data),
        }));
        
        // Handle response structure:
        // Backend returns: { data: [...users], pagination: {...} }
        // TransformInterceptor wraps: { success: true, data: { data: [...users], pagination: {...} }, timestamp: "..." }
        // So we need: response.data.data.data to get the users array
        const responseData = response.data?.data || response.data;
        let users: any[] = [];
        
        if (responseData?.data && Array.isArray(responseData.data)) {
          // Structure: { success: true, data: { data: [...], pagination: {...} } }
          users = responseData.data;
          console.log('[Networking] Using nested structure, users count:', users.length);
        } else if (Array.isArray(responseData)) {
          // Structure: { success: true, data: [...] }
          users = responseData;
          console.log('[Networking] Using direct data array, users count:', users.length);
        } else if (Array.isArray(response.data)) {
          // Structure: [...] (direct array)
          users = response.data;
          console.log('[Networking] Using direct array, users count:', users.length);
        } else {
          // Fallback
          users = responseData?.data || responseData || [];
          console.log('[Networking] Using fallback, users count:', Array.isArray(users) ? users.length : 0);
        }
        
        const finalUsers = Array.isArray(users) ? users : [];
        console.log('[Networking] Final users array length:', finalUsers.length);
        
        if (finalUsers.length === 0) {
          console.warn('[Networking] No users found in response. Response structure:', JSON.stringify(responseData, null, 2).substring(0, 500));
        }
        
        return finalUsers;
      } catch (error: any) {
        // Always log errors (works in production)
        console.error('[Networking] Error fetching users:', error.message);
        console.error('[Networking] Error status:', error.response?.status);
        console.error('[Networking] Error URL:', error.config?.url);
        console.error('[Networking] Error response data:', JSON.stringify(error.response?.data || {}, null, 2).substring(0, 500));
        // Return empty array instead of throwing to prevent UI crash
        return [];
      }
    },
    enabled: true, // Always enabled - try to fetch even if user?.id is not set yet
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: 2, // Retry twice on failure
    refetchOnMount: true, // Always refetch when component mounts
  });

  // Get connections
  const { data: connections, isLoading: connectionsLoading } = useQuery({
    queryKey: ['connections'],
    queryFn: async () => {
      const response = await globalApiClient.get('/network/connections');
      return response.data.data || response.data;
    },
  });

  // Get connection requests
  const { data: requests, isLoading: requestsLoading } = useQuery({
    queryKey: ['connection-requests'],
    queryFn: async () => {
      const response = await globalApiClient.get('/network/requests');
      return response.data.data || response.data;
    },
  });

  // Mutations
  const sendRequestMutation = useMutation({
    mutationFn: (receiverId: string) => {
      setConnectingUserId(receiverId); // Track which user is being connected
      return globalApiClient.post('/network/request', { receiverId });
    },
    onSuccess: () => {
      setConnectingUserId(null); // Clear connecting state
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
    },
    onError: () => {
      setConnectingUserId(null); // Clear connecting state on error
    },
  });

  const acceptRequestMutation = useMutation({
    mutationFn: (connectionId: string) =>
      globalApiClient.post(`/network/connections/${connectionId}/accept`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
      queryClient.invalidateQueries({ queryKey: ['connections'] });
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
    },
  });

  const declineRequestMutation = useMutation({
    mutationFn: (connectionId: string) =>
      globalApiClient.post(`/network/connections/${connectionId}/decline`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] });
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['my-card'] }),
      queryClient.invalidateQueries({ queryKey: ['all-users'] }),
      queryClient.invalidateQueries({ queryKey: ['connections'] }),
      queryClient.invalidateQueries({ queryKey: ['connection-requests'] }),
    ]);
    setRefreshing(false);
  };

  // Create a map of connected user IDs for quick lookup
  const connectedUserIds = new Set(
    (connections || []).map((conn: any) => {
      return conn.partner?.id || (conn.requesterId === user?.id ? conn.receiver?.id : conn.requester?.id);
    }).filter(Boolean)
  );

  const getUserDisplayName = (userData: any) => {
    if (userData?.studentProfile?.firstName && userData?.studentProfile?.lastName) {
      return `${userData.studentProfile.firstName} ${userData.studentProfile.lastName}`;
    }
    return userData?.email?.split('@')[0] || userData?.mobile || 'User';
  };

  const getUserInitials = (userData: any) => {
    if (userData?.studentProfile?.firstName && userData?.studentProfile?.lastName) {
      return `${userData.studentProfile.firstName.charAt(0)}${userData.studentProfile.lastName.charAt(0)}`.toUpperCase();
    }
    return (userData?.email?.charAt(0) || userData?.mobile?.charAt(0) || 'U').toUpperCase();
  };

  const getConnectionStatus = (userData: any) => {
    if (connectedUserIds.has(userData.id)) {
      return 'connected';
    }
    const connection = userData.connection;
    if (connection) {
      if (connection.status === 'PENDING') {
        return connection.isRequester ? 'pending_sent' : 'pending_received';
      }
      if (connection.status === 'DECLINED') {
        return 'declined';
      }
    }
    return 'none';
  };

  const handleUserAction = (userData: any) => {
    const status = getConnectionStatus(userData);
    
    if (status === 'connected') {
      // Navigate to chat
      navigation.navigate('Chat', { userId: userData.id });
    } else if (status === 'pending_sent') {
      // Already sent request, do nothing or show message
      return;
    } else if (status === 'pending_received') {
      // Show accept/decline options - no profile check needed for accepting
      const connectionId = userData.connection?.id;
      if (connectionId) {
        // This will be handled in the UI
        return;
      }
    } else {
      // Send connection request - check profile completion first
      // TEMPORARY: Allow connection even if profile not complete (for testing)
      // TODO: Remove this bypass once profile completion is working correctly
      if (__DEV__) {
        console.log('🔍 Profile completion check before connecting:', {
          isComplete: completionCheck.isComplete,
          missingFields: completionCheck.missingFields,
        });
      }
      
      // For now, allow connection even if profile not complete
      // Uncomment the checkAndProceed line below once profile completion is fixed
      // checkAndProceed(() => {
      //   sendRequestMutation.mutate(userData.id);
      // });
      
      // TEMPORARY BYPASS - Allow connection
        sendRequestMutation.mutate(userData.id);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Header with Search */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Networking</Text>
          <Input
            placeholder="Search users..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            leftIcon={<Ionicons name="search" size={20} color={colors.gray400} />}
            style={styles.searchInput}
          />
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {/* My Card Section */}
          {myCard && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>My Card</Text>
              <Card
                style={styles.myCard}
                variant="default"
                onPress={() => navigation.navigate('MyCard')}
              >
                <View style={styles.myCardContent}>
                  {myCard.profileImage ? (
                    <Image
                      source={{ uri: myCard.profileImage }}
                      style={styles.myCardAvatar}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={[styles.myCardAvatar, { backgroundColor: colors.primary }]}>
                      <Text style={styles.myCardAvatarText}>
                        {getUserInitials({ studentProfile: { firstName: myCard.name?.split(' ')[0], lastName: myCard.name?.split(' ')[1] || '' } })}
                      </Text>
                    </View>
                  )}
                  <View style={styles.myCardInfo}>
                    <Text style={styles.myCardName}>{myCard.name}</Text>
                    {myCard.college && (
                      <Text style={styles.myCardCollege}>{myCard.college}</Text>
                    )}
                    {myCard.course && (
                      <Text style={styles.myCardCourse}>{myCard.course}</Text>
                    )}
                    {/* Skills preview */}
                    {myCard.skills && myCard.skills.length > 0 && (
                      <View style={styles.myCardSkills}>
                        {myCard.skills.slice(0, 3).map((skill: string, idx: number) => (
                          <View key={idx} style={styles.myCardSkillTag}>
                            <Text style={styles.myCardSkillTagText}>{skill}</Text>
                          </View>
                        ))}
                        {myCard.skills.length > 3 && (
                          <Text style={styles.myCardMoreSkills}>+{myCard.skills.length - 3}</Text>
                        )}
                      </View>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={24} color={colors.textTertiary} />
                </View>
              </Card>
            </View>
          )}

          {/* Connection Requests */}
          {requests && requests.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Connection Requests ({requests.length})</Text>
              {requests.map((request: any) => {
                const requester = request.requester;
                const displayName = getUserDisplayName(requester);
                const initials = getUserInitials(requester);
                return (
                  <Card key={request.id} style={styles.userCard} variant="default">
                    <View style={styles.userInfo}>
                      {requester?.profileImage || requester?.studentProfile?.profileImage ? (
                        <Image
                          source={{ uri: requester.profileImage || requester.studentProfile?.profileImage }}
                          style={styles.avatar}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                          <Text style={styles.avatarText}>{initials}</Text>
                        </View>
                      )}
                      <View style={styles.userDetails}>
                        <Text style={styles.userName}>{displayName}</Text>
                        {requester?.email && (
                          <Text style={styles.userEmail}>{requester.email}</Text>
                        )}
                        {requester?.studentProfile?.college?.name && (
                          <Text style={styles.userCollege}>{requester.studentProfile.college.name}</Text>
                        )}
                      </View>
                    </View>
                    <View style={styles.actionButtons}>
                      <Button
                        title="Accept"
                        onPress={() => acceptRequestMutation.mutate(request.id)}
                        variant="success"
                        size="small"
                        style={styles.acceptButton}
                      />
                      <Button
                        title="Decline"
                        onPress={() => declineRequestMutation.mutate(request.id)}
                        variant="outline"
                        size="small"
                        style={styles.declineButton}
                      />
                    </View>
                  </Card>
                );
              })}
            </View>
          )}

          {/* All Users */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {searchQuery.trim() ? 'Search Results' : 'All Users'} ({allUsersData?.length || 0})
            </Text>
            {usersError ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
                <Text style={styles.errorText}>
                  {usersError.response?.status === 404
                    ? 'Endpoint not available. Backend deployment in progress...'
                    : 'Failed to load users'}
                </Text>
                {usersError.response?.status === 404 && (
                  <Text style={styles.errorSubtext}>
                    Please wait a few minutes for the backend to deploy, then refresh.
                  </Text>
                )}
              </View>
            ) : usersLoading ? (
              <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : allUsersData && allUsersData.length > 0 ? (
              // Filter out ADMIN users on frontend as well (double-check)
              allUsersData
                .filter((userData: any) => userData.userType !== 'ADMIN')
                .map((userData: any) => {
                const status = getConnectionStatus(userData);
                
                return (
                  <UserProfileCard
                    key={userData.id}
                    userData={userData}
                    connectionStatus={status}
                    onConnect={() => {
                      // TEMPORARY: Allow connection without profile completion check
                      // TODO: Re-enable checkAndProceed once profile completion is fixed
                      if (__DEV__) {
                        console.log('🔍 Connecting to user - bypassing profile check temporarily');
                      }
                      sendRequestMutation.mutate(userData.id);
                      // checkAndProceed(() => {
                      //   sendRequestMutation.mutate(userData.id);
                      // });
                    }}
                    onAccept={() => {
                      const connectionId = userData.connection?.id;
                      if (connectionId) {
                        acceptRequestMutation.mutate(connectionId);
                      }
                    }}
                    onDecline={() => {
                      const connectionId = userData.connection?.id;
                      if (connectionId) {
                        declineRequestMutation.mutate(connectionId);
                      }
                    }}
                    onChat={() => navigation.navigate('Chat', { userId: userData.id })}
                    isConnecting={connectingUserId === userData.id}
                  />
                );
              })
            ) : (
              <View style={styles.emptyContainer}>
                <Ionicons name="people-outline" size={64} color={colors.textTertiary} />
                <Text style={styles.emptyText}>
                  {searchQuery.trim() ? 'No users found' : 'No users available'}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
      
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
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 28,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    fontWeight: typography.fontWeight.bold,
  },
  searchInput: {
    backgroundColor: colors.white,
  },
  content: {
    flex: 1,
  },
  section: {
    marginTop: spacing.xl,
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.h4,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    fontWeight: typography.fontWeight.bold,
  },
  myCard: {
    marginBottom: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
  },
  myCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  myCardAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  myCardAvatarText: {
    ...typography.h3,
    color: colors.textInverse,
    fontWeight: typography.fontWeight.bold,
  },
  myCardInfo: {
    flex: 1,
  },
  myCardName: {
    ...typography.h4,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
    fontWeight: typography.fontWeight.bold,
  },
  myCardCourse: {
    ...typography.body,
    color: colors.primary,
    marginBottom: spacing.xs / 2,
  },
  myCardCollege: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  myCardSkills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs / 2,
    marginTop: spacing.xs / 2,
  },
  myCardSkillTag: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 8,
  },
  myCardSkillTagText: {
    ...typography.small,
    fontSize: 11,
    color: colors.primary,
    fontWeight: typography.fontWeight.medium,
  },
  myCardMoreSkills: {
    ...typography.small,
    fontSize: 11,
    color: colors.textTertiary,
  },
  userCard: {
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    padding: spacing.md,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: spacing.md,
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
    marginBottom: spacing.xs / 2,
  },
  userEmail: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  userCollege: {
    ...typography.small,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  userCourse: {
    ...typography.small,
    color: colors.primary,
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs / 2,
    marginTop: spacing.xs / 2,
  },
  skillTag: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
  },
  skillTagText: {
    ...typography.small,
    fontSize: 11,
    color: colors.textPrimary, // Changed from colors.primary to black for readability
    fontWeight: typography.fontWeight.medium,
  },
  moreSkillsText: {
    ...typography.small,
    fontSize: 11,
    color: colors.textTertiary,
  },
  interestsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs / 2,
    marginTop: spacing.xs / 2,
  },
  interestsText: {
    ...typography.small,
    fontSize: 12,
    color: colors.textSecondary,
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
  },
  connectButton: {
    minWidth: 100,
  },
  chatButton: {
    minWidth: 100,
  },
  acceptButton: {
    minWidth: 80,
  },
  declineButton: {
    minWidth: 80,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 15,
    backgroundColor: colors.warning + '20',
  },
  statusText: {
    ...typography.small,
    color: colors.warning,
    fontWeight: typography.fontWeight.semiBold,
  },
  centerContainer: {
    paddingVertical: spacing['2xl'],
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing['5xl'],
    paddingBottom: spacing['2xl'],
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  errorText: {
    ...typography.h4,
    color: colors.textPrimary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  errorSubtext: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
});
