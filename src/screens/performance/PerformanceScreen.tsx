import React from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Circle } from 'react-native-progress';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Text from '../../components/ui/Text';
import PerformanceMeter from '../../components/ui/PerformanceMeter';
import UserBadge, { BADGE_TIERS, BadgeTier } from '../../components/ui/UserBadge';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';

const { width } = Dimensions.get('window');
const CARD_SPACING = spacing.md;

export default function PerformanceScreen(props: any) {
  const { user } = useAuthStore();
  const navHook = useNavigation<any>();
  const navigation = props.navigation || navHook;

  const { data: score, isLoading: scoreLoading, error: scoreError } = useQuery({
    queryKey: ['user-score'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/performance/score');
        return response.data.data || response.data;
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching score:', error);
        }
        return { totalScore: 0, weeklyScore: 0, monthlyScore: 0, rank: 'N/A' };
      }
    },
    retry: 1,
  });

  const { data: badges, isLoading: badgesLoading, error: badgesError } = useQuery({
    queryKey: ['user-badges'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/performance/badges/my-badges');
        return response.data.data || response.data || [];
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching badges:', error);
        }
        return [];
      }
    },
    retry: 1,
  });

  // Fetch weekly performance meter data (last 7 days engagement)
  const { data: weeklyPerformance, isLoading: isLoadingWeekly } = useQuery({
    queryKey: ['weekly-performance-meter', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/performance/weekly-meter', {
          params: { userId: user?.id },
        });
        return response.data.data || response.data || { daysCompleted: 0, days: [] };
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching weekly performance:', error);
        }
        return { daysCompleted: 0, days: [] };
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  // Fetch user badge and days active
  const { data: userBadgeData, isLoading: isLoadingBadge } = useQuery({
    queryKey: ['user-badge-status', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/performance/badge-status', {
          params: { userId: user?.id },
        });
        return response.data.data || response.data || { currentBadge: null, daysActive: 0 };
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching badge status:', error);
        }
        return { currentBadge: null, daysActive: 0 };
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  // Don't block the entire screen if queries are loading - show content with loading indicators
  // Only show full-screen loading on initial mount
  const [hasInitiallyLoaded, setHasInitiallyLoaded] = React.useState(false);
  
  React.useEffect(() => {
    if (!scoreLoading && !badgesLoading && !isLoadingWeekly && !isLoadingBadge) {
      setHasInitiallyLoaded(true);
    }
  }, [scoreLoading, badgesLoading, isLoadingWeekly, isLoadingBadge]);
  
  // Show full-screen loading only on initial load
  if (!hasInitiallyLoaded && (scoreLoading || badgesLoading || isLoadingWeekly || isLoadingBadge)) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const daysCompleted = weeklyPerformance?.daysCompleted || 0;
  const currentBadgeId = userBadgeData?.currentBadge;
  const currentBadge: BadgeTier | null = currentBadgeId
    ? BADGE_TIERS.find(tier => tier.id === currentBadgeId) || null
    : null;
  const daysActive = userBadgeData?.daysActive || 0;

  // Safely extract score data with defaults
  const totalScore = score?.totalScore ?? 0;
  const weeklyScore = score?.weeklyScore ?? 0;
  const monthlyScore = score?.monthlyScore ?? 0;
  const rank = score?.rank ?? 'N/A';
  const progress = Math.min(100, Math.max(0, (totalScore / 2000) * 100));
  
  // Safely extract badges
  const badgesList = Array.isArray(badges) ? badges : [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header with Gradient */}
      <LinearGradient
        colors={['#FFD700', '#FFA500']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.headerGradient}
      >
        <View style={styles.headerContainer}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (navigation?.canGoBack?.()) {
                navigation.goBack();
              } else {
                navigation?.navigate?.('Home');
              }
            }}
          >
            <Ionicons name="arrow-back" size={24} color={colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Performance</Text>
          <View style={styles.headerRightPlaceholder} />
        </View>
      </LinearGradient>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Score Card */}
        <View style={styles.heroContainer}>
          <Card style={styles.heroCard} variant="default">
            <LinearGradient
              colors={['#FFD700', '#FFA500']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroGradient}
            >
              <View style={styles.dialWrapper}>
                <Circle
                  size={140}
                  progress={progress / 100}
                  showsText={false}
                  color={colors.white}
                  unfilledColor="rgba(255,255,255,0.25)"
                  thickness={10}
                />
                <View style={styles.dialCenterContent}>
                  <Text style={styles.dialScore}>{totalScore.toLocaleString()}</Text>
                  <Text style={styles.dialLabel}>Total Score</Text>
                </View>
              </View>
            </LinearGradient>
          </Card>
        </View>

        {/* Score Stats Row */}
        <View style={styles.statsRow}>
          <Card style={styles.statCard} variant="default">
            <View style={styles.statIconContainer}>
              <Ionicons name="calendar-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.statValue}>{weeklyScore.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Weekly</Text>
          </Card>
          
          <Card style={styles.statCard} variant="default">
            <View style={styles.statIconContainer}>
              <Ionicons name="calendar" size={28} color={colors.primary} />
            </View>
            <Text style={styles.statValue}>{monthlyScore.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Monthly</Text>
          </Card>
          
          <Card style={styles.statCard} variant="default">
            <View style={styles.statIconContainer}>
              <Ionicons name="trophy-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.statValue}>{rank}</Text>
            <Text style={styles.statLabel}>Rank</Text>
          </Card>
        </View>

        {/* Weekly Performance Meter Section */}
        <View style={styles.sectionContainer}>
          <Card style={styles.sectionCard} variant="default">
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionIconContainer}>
                <Ionicons name="speedometer-outline" size={24} color={colors.primary} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>Weekly Performance</Text>
                <Text style={styles.sectionSubtitle}>
                  Track your daily engagement
                </Text>
              </View>
            </View>
            
            <View style={styles.performanceMeterWrapper}>
              <PerformanceMeter daysCompleted={daysCompleted} maxDays={7} />
            </View>
            
            {/* Days Breakdown */}
            {weeklyPerformance?.days && weeklyPerformance.days.length > 0 && (
              <View style={styles.daysBreakdown}>
                <Text style={styles.breakdownTitle}>Last 7 Days</Text>
                <View style={styles.daysGrid}>
                  {weeklyPerformance.days.map((day: any, index: number) => {
                    const isPresent = day.isPresent || day.completed;
                    return (
                      <View key={index} style={styles.dayItem}>
                        <View style={[
                          styles.dayDot,
                          isPresent ? styles.dayDotActive : styles.dayDotInactive
                        ]} />
                        <Text style={styles.dayText}>
                          {day.date 
                            ? new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })
                            : `Day ${index + 1}`
                          }
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </Card>
        </View>

        {/* User Badge Section */}
        <View style={styles.sectionContainer}>
          <Card style={styles.sectionCard} variant="default">
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionIconContainer}>
                <Ionicons name="ribbon-outline" size={24} color={colors.primary} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>Your Badge</Text>
                <Text style={styles.sectionSubtitle}>
                  Your current achievement tier
                </Text>
              </View>
            </View>
            
            <View style={styles.badgeWrapper}>
              <UserBadge 
                currentBadge={currentBadge} 
                daysActive={daysActive}
                showProgress={true}
              />
            </View>
          </Card>
        </View>

        {/* Badge Tiers Section */}
        <View style={styles.sectionContainer}>
          <Card style={styles.sectionCard} variant="default">
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionIconContainer}>
                <Ionicons name="medal-outline" size={24} color={colors.primary} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>Badge Tiers</Text>
                <Text style={styles.sectionSubtitle}>
                  Earn badges based on active days
                </Text>
              </View>
            </View>
            
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.badgeTiersScroll}
            >
              {BADGE_TIERS.map((tier, index) => {
                const isEarned = daysActive >= tier.daysRequired;
                const isCurrent = currentBadge?.id === tier.id;
                
                return (
                  <View 
                    key={tier.id} 
                    style={[
                      styles.badgeTierItem,
                      isCurrent && styles.badgeTierItemCurrent,
                      isEarned && !isCurrent && styles.badgeTierItemEarned,
                    ]}
                  >
                    <LinearGradient
                      colors={isEarned 
                        ? [tier.color + '30', tier.color + '15'] 
                        : [colors.gray100, colors.gray50]
                      }
                      style={styles.badgeTierIconWrapper}
                    >
                      <Ionicons
                        name={isEarned ? (tier.icon as any) : 'lock-closed-outline'}
                        size={36}
                        color={isEarned ? tier.color : colors.textTertiary}
                      />
                    </LinearGradient>
                    <Text style={[
                      styles.badgeTierName,
                      isCurrent && { color: tier.color, fontWeight: typography.fontWeight.bold }
                    ]}>
                      {tier.name}
                    </Text>
                    <Text style={styles.badgeTierDays}>{tier.daysRequired} days</Text>
                    {isCurrent && (
                      <View style={styles.currentBadgeBadge}>
                        <Text style={styles.currentBadgeText}>Current</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </Card>
        </View>

        {/* Additional Badges Section */}
        {badgesList.length > 0 && (
          <View style={styles.sectionContainer}>
            <Card style={styles.sectionCard} variant="default">
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionIconContainer}>
                  <Ionicons name="star-outline" size={24} color={colors.primary} />
                </View>
                <View style={styles.sectionHeaderText}>
                  <Text style={styles.sectionTitle}>Additional Badges</Text>
                  <Text style={styles.sectionSubtitle}>
                    {badgesList.length} achievements unlocked
                  </Text>
                </View>
              </View>
              
              <View style={styles.badgesGrid}>
                {badgesList.map((userBadge: any, index: number) => {
                  if (!userBadge) return null;
                  const badgeId = userBadge.id || userBadge.badge?.id || `badge-${index}`;
                  return (
                    <View key={badgeId} style={styles.additionalBadgeItem}>
                      <View style={styles.additionalBadgeIconContainer}>
                        <Ionicons
                          name={userBadge.badge?.icon || 'trophy-outline'}
                          size={32}
                          color={colors.primary}
                        />
                      </View>
                      <Text style={styles.additionalBadgeName} numberOfLines={2}>
                        {userBadge.badge?.name || 'Badge'}
                      </Text>
                      {userBadge.badge?.tier && (
                        <Text style={styles.additionalBadgeTier} numberOfLines={1}>
                          {userBadge.badge.tier}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            </Card>
          </View>
        )}
        
        {/* Bottom spacing */}
        <View style={styles.bottomSpacing} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerGradient: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
  },
  backButton: {
    padding: spacing.xs,
    marginLeft: -spacing.xs,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 22,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    flex: 1,
    textAlign: 'center',
  },
  headerRightPlaceholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  
  // Hero Section
  heroContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  heroCard: {
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 12,
  },
  heroGradient: {
    padding: spacing.xl,
    borderRadius: 24,
  },
  dialWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialCenterContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    paddingTop: spacing.xs, // Add padding to prevent cutoff
  },
  dialText: {
    ...typography.h4,
    fontWeight: typography.fontWeight.bold,
    color: colors.white,
    fontSize: 20,
  },
  dialScore: {
    ...typography.h1,
    fontSize: 36,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.xs / 2,
    includeFontPadding: false,
    textAlignVertical: 'center',
    minHeight: 44, // Ensure enough space for the number
    lineHeight: 44, // Match minHeight for proper centering
  },
  dialLabel: {
    ...typography.body,
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
  },
  
  // Stats Row
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: spacing.md,
    gap: CARD_SPACING,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: 20,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  statIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  statValue: {
    ...typography.h3,
    fontSize: 24,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    lineHeight: 32,
    minHeight: 40,
    textAlign: 'center',
    includeFontPadding: false,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: typography.fontWeight.medium,
  },
  
  // Section Container
  sectionContainer: {
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: spacing.md,
  },
  sectionCard: {
    borderRadius: 20,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
  },
  sectionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  sectionHeaderText: {
    flex: 1,
  },
  sectionTitle: {
    ...typography.h3,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.xs / 2,
  },
  sectionSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 13,
  },
  
  // Performance Meter
  performanceMeterWrapper: {
    marginVertical: spacing.md,
  },
  
  // Days Breakdown
  daysBreakdown: {
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  breakdownTitle: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    marginBottom: spacing.md,
    textAlign: 'center',
    fontSize: 15,
  },
  daysGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  dayItem: {
    alignItems: 'center',
    width: (width - SCREEN_PADDING * 2 - spacing.lg * 2 - spacing.sm * 6) / 7,
    minWidth: 40,
  },
  dayDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginBottom: spacing.xs,
    borderWidth: 2,
  },
  dayDotActive: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  dayDotInactive: {
    backgroundColor: colors.gray100,
    borderColor: colors.gray300,
  },
  dayText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 10,
    textAlign: 'center',
  },
  
  // Badge Wrapper
  badgeWrapper: {
    marginTop: spacing.sm,
  },
  
  // Badge Tiers
  badgeTiersScroll: {
    paddingVertical: spacing.xs,
    gap: spacing.md,
  },
  badgeTierItem: {
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.gray50,
    borderWidth: 2,
    borderColor: colors.border,
    minWidth: 110,
    marginRight: spacing.md,
  },
  badgeTierItemCurrent: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '10',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  badgeTierItemEarned: {
    borderColor: colors.success,
    backgroundColor: colors.success + '10',
  },
  badgeTierIconWrapper: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  badgeTierName: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    marginBottom: spacing.xs / 2,
    fontSize: 14,
  },
  badgeTierDays: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  currentBadgeBadge: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
    backgroundColor: colors.primary,
    borderRadius: 10,
  },
  currentBadgeText: {
    ...typography.caption,
    color: colors.white,
    fontSize: 9,
    fontWeight: typography.fontWeight.bold,
  },
  
  // Additional Badges
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  additionalBadgeItem: {
    width: (width - SCREEN_PADDING * 2 - spacing.lg * 2 - spacing.md * 2) / 3,
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.gray50,
  },
  additionalBadgeIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  additionalBadgeName: {
    ...typography.caption,
    fontWeight: typography.fontWeight.semiBold,
    textAlign: 'center',
    color: colors.textPrimary,
    fontSize: 12,
    marginBottom: spacing.xs / 2,
  },
  additionalBadgeTier: {
    ...typography.small,
    color: colors.textSecondary,
    fontSize: 10,
    textTransform: 'capitalize',
  },
  
  // Bottom spacing
  bottomSpacing: {
    height: spacing.xl,
  },
});