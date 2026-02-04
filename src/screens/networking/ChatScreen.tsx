import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Button from '../../components/ui/Button';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';

export default function ChatScreen({ navigation, route }: any) {
  const { userId } = route.params;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const scrollViewRef = useRef<ScrollView>(null);

  const { data: chatUser } = useQuery({
    queryKey: ['user', userId],
    queryFn: async () => {
      const response = await globalApiClient.get(`/users/${userId}`);
      return response.data.data || response.data;
    },
  });

  const { data: messages, isLoading, error: chatError } = useQuery({
    queryKey: ['chat-messages', userId],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get(`/chat/${userId}/history`);
        const messagesData = response.data.data || response.data || [];
        // Reverse to show oldest first
        return Array.isArray(messagesData) ? messagesData.reverse() : [];
      } catch (error: any) {
        // If 403, users aren't connected
        if (error.response?.status === 403) {
          throw new Error('You must be connected to chat with this user');
        }
        throw error;
      }
    },
    refetchInterval: 5000, // Poll for new messages every 5 seconds for real-time updates
    retry: false, // Don't retry on connection errors
    onSuccess: () => {
      // Invalidate chat list when new messages are received to update the list
      queryClient.invalidateQueries({ queryKey: ['chat-list'] });
    },
  });

  // Mark all messages as read when chat opens
  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      await globalApiClient.post(`/chat/${userId}/mark-all-read`);
    },
    onSuccess: () => {
      // Invalidate chat list to update unread counts
      queryClient.invalidateQueries({ queryKey: ['chat-list'] });
      queryClient.invalidateQueries({ queryKey: ['chat-messages', userId] });
    },
  });

  useEffect(() => {
    // Mark all messages as read when component mounts or userId changes
    if (userId && user?.id) {
      markAllAsReadMutation.mutate();
    }
  }, [userId, user?.id]);

  const sendMessageMutation = useMutation({
    mutationFn: (content: string) =>
      globalApiClient.post('/chat/message', {
        receiverId: userId,
        message: content,
        messageType: 'text',
      }),
    onSuccess: () => {
      setMessage('');
      // Invalidate both messages and chat list to update immediately
      queryClient.invalidateQueries({ queryKey: ['chat-messages', userId] });
      queryClient.invalidateQueries({ queryKey: ['chat-list'] });
    },
  });

  const handleSend = () => {
    if (message.trim()) {
      sendMessageMutation.mutate(message.trim());
    }
  };

  useEffect(() => {
    if (messages && messages.length > 0) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  if (isLoading && !messages) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (chatError) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerName}>
            {chatUser?.email?.split('@')[0] || 'User'}
          </Text>
        </View>
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
          <Text style={styles.errorText}>
            {chatError instanceof Error ? chatError.message : 'Unable to load chat'}
          </Text>
          <Text style={styles.errorSubtext}>
            You must be connected to chat with this user
          </Text>
          <Button
            title="Go to Networking"
            onPress={() => navigation.navigate('Networking')}
            variant="primary"
            style={{ marginTop: spacing.xl }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
        keyboardVerticalOffset={90}
      >
        {/* Header - Tappable to view User Card */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerInfo}
            onPress={() => {
              // Navigate to User Card View when tapping the header
              const parentNav = navigation.getParent();
              if (parentNav && chatUser?.id) {
                parentNav.navigate('UserCardView', { userId: chatUser.id, userData: chatUser });
              }
            }}
            activeOpacity={0.7}
          >
            {chatUser?.profileImage || chatUser?.studentProfile?.profileImage ? (
              <Image
                source={{ uri: chatUser.profileImage || chatUser.studentProfile?.profileImage }}
                style={styles.headerAvatar}
                resizeMode="cover"
              />
            ) : (
              <View style={[styles.headerAvatar, { backgroundColor: colors.primary }]}>
                <Text style={styles.headerAvatarText}>
                  {(chatUser?.email?.charAt(0) || chatUser?.mobile?.charAt(0) || 'U').toUpperCase()}
                </Text>
              </View>
            )}
            <Text style={styles.headerName}>
              {chatUser?.studentProfile?.firstName && chatUser?.studentProfile?.lastName
                ? `${chatUser.studentProfile.firstName} ${chatUser.studentProfile.lastName}`
                : chatUser?.email?.split('@')[0] || chatUser?.mobile || 'User'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Messages */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
        >
          {messages && messages.length > 0 ? (
            messages.map((msg: any) => {
              const isMyMessage = msg.senderId === user?.id;
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.messageBubble,
                    isMyMessage ? styles.myMessage : styles.theirMessage,
                  ]}
                >
                  {isMyMessage ? (
                    <View style={[styles.messageGradient, { backgroundColor: colors.primary }]}>
                      <Text style={styles.myMessageText}>
                        {msg.message}
                      </Text>
                      <Text style={styles.myMessageTime}>
                        {new Date(msg.createdAt).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.theirMessageBubble}>
                      <Text style={styles.theirMessageText}>
                        {msg.message}
                      </Text>
                      <Text style={styles.theirMessageTime}>
                        {new Date(msg.createdAt).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No messages yet. Start the conversation!</Text>
            </View>
          )}
        </ScrollView>

        {/* Input */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Type a message..."
            placeholderTextColor={colors.gray400}
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.sendButton, { backgroundColor: colors.primary }]}
            onPress={handleSend}
            disabled={!message.trim() || sendMessageMutation.isPending}
          >
            {sendMessageMutation.isPending ? (
              <ActivityIndicator color={colors.textInverse} size="small" />
            ) : (
              <Image
                source={require('../../../assets/icons/send-message_18994157.png')}
                style={{ width: 20, height: 20 }}
                resizeMode="contain"
              />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.base,
    paddingTop: spacing['2xl'],
    paddingBottom: spacing.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.xs,
    marginRight: spacing.sm,
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerAvatarText: {
    ...typography.bodyBold,
    fontSize: 18,
    color: colors.textInverse,
  },
  headerName: {
    ...typography.h4,
    color: colors.textPrimary,
    flex: 1,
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
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: layout.screenPadding,
  },
  messageBubble: {
    maxWidth: '75%',
    marginBottom: spacing.sm,
  },
  myMessage: {
    alignSelf: 'flex-end',
  },
  theirMessage: {
    alignSelf: 'flex-start',
  },
  messageGradient: {
    padding: spacing.md,
    borderRadius: 16,
    borderBottomRightRadius: 4,
  },
  theirMessageBubble: {
    padding: spacing.md,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    backgroundColor: colors.gray100,
  },
  myMessageText: {
    ...typography.body,
    color: colors.textOnAccent, // Black text on yellow background
    marginBottom: spacing.xs,
  },
  theirMessageText: {
    ...typography.body,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  myMessageTime: {
    ...typography.small,
    color: colors.textOnAccent, // Black text on yellow background
    opacity: 0.7,
  },
  theirMessageTime: {
    ...typography.small,
    color: colors.textSecondary,
  },
  inputContainer: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    backgroundColor: colors.gray100,
    borderRadius: 20,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    ...typography.body,
    color: colors.textPrimary,
    maxHeight: 100,
    marginRight: spacing.sm,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
    textAlign: 'center',
    marginTop: spacing.base,
  },
});

