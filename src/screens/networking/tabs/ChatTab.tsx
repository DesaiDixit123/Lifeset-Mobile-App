import React, { useState, useCallback } from 'react';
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
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { globalApiClient } from '../../../services/api/client';
import { useAuthStore } from '../../../store/authStore';
import Card from '../../../components/ui/Card';
import Input from '../../../components/ui/Input';
import { colors } from '../../../theme/colors';
import { typography } from '../../../theme/typography';
import { spacing } from '../../../theme/spacing';

export default function ChatTab({ navigation }: any) {
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch chat list (connected users)
  const { data: chatList, isLoading, refetch, error } = useQuery({
    queryKey: ['chat-list', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/chat');
        const data = response.data?.data || response.data;
        return Array.isArray(data) ? data : [];
      } catch (err) {
        console.error('Error fetching chat list:', err);
        return [];
      }
    },
    enabled: !!user?.id,
    retry: 1,
    initialData: [], // Ensure initial data is always an array
    placeholderData: [], // Ensure placeholder data is always an array
    refetchInterval: 5000, // Automatically refetch every 5 seconds for real-time updates
    refetchOnWindowFocus: true, // Refetch when app comes to foreground
  });

  // Refetch chat list when tab becomes active
  useFocusEffect(
    useCallback(() => {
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

  const renderChatItem = ({ item }: any) => {
    // Determine the other user in the chat
    // Backend returns: { senderId, receiverId, sender, receiver, lastMessage, lastMessageTime, unreadCount }
    const otherUser = item.receiver || item.sender;
    const otherUserId = otherUser?.id || (item.senderId === user?.id ? item.receiverId : item.senderId);
    
    // Safety check - skip if no valid user
    if (!otherUser || !otherUserId) {
      return null;
    }
    
    const profileImage = otherUser?.profileImage || otherUser?.studentProfile?.profileImage;
    const lastMessage = item.lastMessage || item.message || '';
    const unreadCount = item.unreadCount || 0;
    
    return (
      <Card
        style={styles.chatCard}
        onPress={() => {
          // Navigate to Chat screen using parent navigator
          const parentNav = navigation.getParent();
          if (parentNav && otherUserId) {
            parentNav.navigate('Chat', { userId: otherUserId });
          }
        }}
      >
        <View style={styles.chatContent}>
          <View style={styles.avatarContainer}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.avatar} resizeMode="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Text style={styles.avatarText}>{getUserInitials(otherUser)}</Text>
              </View>
            )}
            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            )}
          </View>
          <View style={styles.chatInfo}>
            <View style={styles.chatHeader}>
              <Text style={styles.userName}>{getUserDisplayName(otherUser)}</Text>
              {item.lastMessageTime && (
                <Text style={styles.timeText}>
                  {new Date(item.lastMessageTime).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              )}
            </View>
            <Text style={styles.lastMessage} numberOfLines={1}>
              {lastMessage}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </View>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const filteredChatList = Array.isArray(chatList) 
    ? chatList.filter((item: any) => {
        const otherUser = item?.receiver || item?.sender;
        if (!otherUser || (!otherUser.id && !item?.receiverId && !item?.senderId)) {
          return false;
        }
        // Filter by search query if provided
        if (searchQuery.trim()) {
          const displayName = getUserDisplayName(otherUser);
          const searchLower = searchQuery.toLowerCase();
          return displayName.toLowerCase().includes(searchLower) ||
                 otherUser?.email?.toLowerCase().includes(searchLower);
        }
        return true;
      })
    : [];

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Input
          placeholder="Search chats..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          leftIcon={<Ionicons name="search" size={20} color={colors.textSecondary} />}
          style={styles.searchInput}
        />
      </View>

      {/* Chat List */}
      {filteredChatList.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.emptyListContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.emptyContainer}>
            <Ionicons name="chatbubbles-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No chats yet</Text>
            <Text style={styles.emptySubtext}>Connect with users to start chatting</Text>
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={styles.scrollContent}
          removeClippedSubviews={true}
          initialNumToRender={10}
          maxToRenderPerBatch={5}
          windowSize={10}
        >
          {filteredChatList.map((item: any, index: number) => {
            const chatItem = renderChatItem({ item, index });
            return chatItem ? (
              <View key={item?.id || item?.receiverId || item?.senderId || `chat-${index}`}>
                {chatItem}
              </View>
            ) : null;
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchContainer: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchInput: {
    marginBottom: 0,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyListContainer: {
    flexGrow: 1,
  },
  scrollContent: {
    paddingBottom: spacing.md,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing.xl * 3,
  },
  emptyText: {
    ...typography.heading,
    fontSize: 18,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptySubtext: {
    ...typography.body,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  chatCard: {
    margin: spacing.md,
    marginBottom: spacing.sm,
  },
  chatContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    marginRight: spacing.md,
    position: 'relative',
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
  unreadBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: colors.error,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  unreadText: {
    ...typography.caption,
    color: colors.white,
    fontSize: 10,
    fontWeight: typography.fontWeight.bold,
  },
  chatInfo: {
    flex: 1,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs / 2,
  },
  userName: {
    ...typography.heading,
    fontSize: 16,
    flex: 1,
  },
  timeText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textTertiary,
  },
  lastMessage: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
  },
});
