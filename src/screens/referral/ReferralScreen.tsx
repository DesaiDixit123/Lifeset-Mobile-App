import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
  Clipboard,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';

const { width, height } = Dimensions.get('window');

export default function ReferralScreen({ navigation }: any) {
  const [selectedContacts, setSelectedContacts] = useState<any[]>([]);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: referralData } = useQuery({
    queryKey: ['my-referral-code'],
    queryFn: async () => {
      const response = await globalApiClient.get('/referral/my-code');
      return response.data.data || response.data;
    },
  });

  const { data: myReferrals } = useQuery({
    queryKey: ['my-referrals'],
    queryFn: async () => {
      const response = await globalApiClient.get('/referral/my-referrals');
      return response.data.data || response.data;
    },
  });

  const { data: leaderboard } = useQuery({
    queryKey: ['referral-leaderboard'],
    queryFn: async () => {
      const response = await globalApiClient.get('/referral/leaderboard');
      return response.data.data || response.data;
    },
  });

  const handleContactPicker = () => {
    navigation.navigate('ContactPicker', {
      onSelect: (contacts: any[]) => {
        setSelectedContacts(contacts);
      },
    });
  };

  const sendWhatsAppInvite = async () => {
    if (selectedContacts.length === 0) {
      Alert.alert('Error', 'Please select at least one contact');
      return;
    }

    const referralCode = referralData?.referralCode || 'LIFESET2024';
    const message = `Join me on LifeSet! Use my referral code: ${referralCode}\n\nDownload the app and start your journey!`;

    const selectedContactNumbers = selectedContacts
      .map((c) => c.phoneNumbers?.[0]?.number?.replace(/\D/g, '') || '')
      .filter(Boolean);

    for (const phoneNumber of selectedContactNumbers) {
      const whatsappUrl = `whatsapp://send?phone=${phoneNumber}&text=${encodeURIComponent(message)}`;
      try {
        const canOpen = await Linking.canOpenURL(whatsappUrl);
        if (canOpen) {
          await Linking.openURL(whatsappUrl);
        } else {
          Alert.alert('Error', 'WhatsApp is not installed');
        }
      } catch (error) {
        console.error('Error opening WhatsApp:', error);
      }
    }

    setSelectedContacts([]);
    Alert.alert('Success', 'Invites sent via WhatsApp!');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <LinearGradient
        colors={['#f093fb', '#f5576c']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientBackground}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Refer & Earn</Text>
          <View style={styles.headerRight} />
        </View>
      </LinearGradient>

      <View style={styles.container}>
        {/* My Referral Code */}
        <Card style={styles.codeSection} variant="default">
          <View style={styles.codeHeader}>
            <Ionicons name="gift-outline" size={24} color={colors.primary} />
          <Text style={styles.sectionTitle}>My Referral Code</Text>
          </View>
          <LinearGradient
            colors={['#f093fb', '#f5576c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.codeCard}
          >
            <Text style={styles.codeText}>{referralData?.referralCode || 'Loading...'}</Text>
            <TouchableOpacity
              onPress={async () => {
                const code = referralData?.referralCode;
                if (code) {
                  try {
                    if (Platform.OS === 'web') {
                      await navigator.clipboard.writeText(code);
                    } else {
                      Clipboard.setString(code);
                    }
                    Alert.alert('Copied!', 'Referral code copied to clipboard');
                  } catch (error) {
                    Alert.alert('Error', 'Failed to copy to clipboard');
                  }
                }
              }}
              style={styles.copyButton}
            >
              <Ionicons name="copy-outline" size={20} color={colors.white} />
              <Text style={styles.copyButtonText}>Copy</Text>
            </TouchableOpacity>
          </LinearGradient>
          <Text style={styles.codeDescription}>
            Share this code with friends to earn rewards!
          </Text>
        </Card>

        {/* Invite Contacts Button */}
                    <TouchableOpacity
          onPress={handleContactPicker}
          style={styles.inviteButton}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={['#4facfe', '#00f2fe']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.inviteButtonGradient}
          >
            <Ionicons name="people" size={24} color={colors.white} />
            <Text style={styles.inviteButtonText}>
              {selectedContacts.length > 0
                ? `${selectedContacts.length} Contact${selectedContacts.length > 1 ? 's' : ''} Selected`
                : 'Select Contacts'}
                        </Text>
            <Ionicons name="chevron-forward" size={20} color={colors.white} />
          </LinearGradient>
                    </TouchableOpacity>

        {selectedContacts.length > 0 && (
          <TouchableOpacity
                onPress={sendWhatsAppInvite}
            style={styles.sendButton}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#11998e', '#38ef7d']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.sendButtonGradient}
            >
              <Ionicons name="logo-whatsapp" size={24} color={colors.white} />
              <Text style={styles.sendButtonText}>Send via WhatsApp</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <Card style={styles.statCard} variant="default">
            <Ionicons name="people-outline" size={28} color={colors.primary} />
            <Text style={styles.statValue}>{myReferrals?.length || 0}</Text>
            <Text style={styles.statLabel}>My Referrals</Text>
          </Card>
          <Card style={styles.statCard} variant="default">
            <Ionicons name="trophy-outline" size={28} color={colors.primary} />
            <Text style={styles.statValue}>
              {leaderboard && leaderboard.length > 0 ? leaderboard[0]?.referralCount || 0 : 0}
            </Text>
            <Text style={styles.statLabel}>Top Referrer</Text>
          </Card>
        </View>

        {/* Top Referrers (Compact) */}
        {leaderboard && leaderboard.length > 0 && (
          <Card style={styles.leaderboardCard} variant="default">
            <View style={styles.leaderboardHeader}>
              <Ionicons name="trophy" size={20} color={colors.warning} />
              <Text style={styles.leaderboardTitle}>Top Referrers</Text>
            </View>
            {leaderboard.slice(0, 3).map((item: any, index: number) => (
              <View key={item.user?.id || index} style={styles.leaderboardItem}>
                <View style={[
                  styles.leaderboardRankBadge,
                  index === 0 && styles.leaderboardRankBadgeGold,
                  index === 1 && styles.leaderboardRankBadgeSilver,
                  index === 2 && styles.leaderboardRankBadgeBronze,
                ]}>
                  <Text style={styles.leaderboardRank}>#{index + 1}</Text>
                </View>
                <View style={styles.leaderboardInfo}>
                  <Text style={styles.leaderboardName}>
                    {item.user?.email?.split('@')[0] || 'User'}
                  </Text>
                  <Text style={styles.leaderboardCount}>
                    {item.referralCount} referrals
                  </Text>
                </View>
              </View>
            ))}
              </Card>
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
  gradientBackground: {
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  container: {
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: spacing.md,
  },
  backButton: {
    padding: spacing.xs,
    marginLeft: -spacing.xs,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 24,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  codeSection: {
    marginTop: -spacing.xl,
    marginBottom: spacing.md,
    borderRadius: 20,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  codeCard: {
    borderRadius: 16,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  codeText: {
    ...typography.h1,
    fontSize: 36,
    color: colors.white,
    letterSpacing: 6,
    marginBottom: spacing.md,
    fontWeight: typography.fontWeight.bold,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
  },
  copyButtonText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 14,
  },
  codeDescription: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 13,
  },
  inviteButton: {
    marginBottom: spacing.md,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  inviteButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  inviteButtonText: {
    ...typography.h4,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    flex: 1,
    textAlign: 'center',
  },
  sendButton: {
    marginBottom: spacing.md,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  sendButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  sendButtonText: {
    ...typography.h4,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statValue: {
    ...typography.h2,
    fontSize: 24,
    color: colors.textPrimary,
    marginTop: spacing.xs,
    fontWeight: typography.fontWeight.bold,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs / 2,
    fontSize: 11,
  },
  leaderboardCard: {
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  leaderboardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  leaderboardTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  leaderboardRankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
    backgroundColor: colors.gray200,
  },
  leaderboardRankBadgeGold: {
    backgroundColor: '#FFD700',
  },
  leaderboardRankBadgeSilver: {
    backgroundColor: '#C0C0C0',
  },
  leaderboardRankBadgeBronze: {
    backgroundColor: '#CD7F32',
  },
  leaderboardRank: {
    ...typography.small,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    fontSize: 12,
  },
  leaderboardInfo: {
    flex: 1,
  },
  leaderboardName: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    marginBottom: spacing.xs / 2,
  },
  leaderboardCount: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
});

