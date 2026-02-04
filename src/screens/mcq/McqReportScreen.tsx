import React, { useState, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from '@react-navigation/native';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';

export default function McqReportScreen({ navigation }: any) {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  // Fetch MCQ submission history and stats
  const { data: reportData, isLoading, refetch } = useQuery({
    queryKey: ['mcq-report', user?.id],
    queryFn: async () => {
      try {
        // Backend uses @CurrentUser() decorator, so no userId param needed
        const response = await globalApiClient.get('/mcq/report');
        // Handle different response structures
        const data = response.data?.data || response.data || {};
        
        if (__DEV__) {
          console.log('[McqReport] Report data received:', {
            totalAttempts: data.totalAttempts,
            correctAnswers: data.correctAnswers,
            incorrectAnswers: data.incorrectAnswers,
            accuracy: data.accuracy,
            recentSubmissionsCount: data.recentSubmissions?.length || 0,
          });
        }
        
        return {
          totalAttempts: data.totalAttempts || 0,
          correctAnswers: data.correctAnswers || 0,
          incorrectAnswers: data.incorrectAnswers || 0,
          accuracy: data.accuracy || 0,
          recentSubmissions: data.recentSubmissions || [],
        };
      } catch (error: any) {
        if (error?.response?.status === 404) {
          if (__DEV__) {
            console.log('[McqReport] Report endpoint not available (404) - showing empty state');
          }
        } else if (__DEV__) {
          console.error('Error fetching MCQ report:', error);
        }
        return {
          totalAttempts: 0,
          correctAnswers: 0,
          incorrectAnswers: 0,
          accuracy: 0,
          recentSubmissions: [],
        };
      }
    },
    enabled: !!user?.id,
    retry: 1, // Retry once on failure (endpoint should be available now)
  });

  // Refresh when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        // Invalidate and refetch to get latest data
        queryClient.invalidateQueries({ queryKey: ['mcq-report', user.id] });
        refetch();
      }
    }, [user?.id, queryClient, refetch])
  );

  // Handle pull-to-refresh
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const totalAttempts = reportData?.totalAttempts || 0;
  const correctAnswers = reportData?.correctAnswers || 0;
  const incorrectAnswers = reportData?.incorrectAnswers || 0;
  const accuracy = reportData?.accuracy || 0;
  const recentSubmissions = reportData?.recentSubmissions || [];

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>MCQ Report</Text>
            <View style={styles.placeholder} />
          </View>
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>MCQ Report</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
            />
          }
        >
          {/* Stats Cards */}
          <View style={styles.statsContainer}>
            <Card style={styles.statCard} variant="default">
              <View style={styles.statIconContainer}>
                <Ionicons name="document-text-outline" size={32} color={colors.primary} />
              </View>
              <Text style={styles.statValue}>{totalAttempts}</Text>
              <Text style={styles.statLabel}>Total Attempts</Text>
            </Card>

            <Card style={styles.statCard} variant="default">
              <View style={[styles.statIconContainer, { backgroundColor: colors.success + '20' }]}>
                <Ionicons name="checkmark-circle" size={32} color={colors.success} />
              </View>
              <Text style={styles.statValue}>{correctAnswers}</Text>
              <Text style={styles.statLabel}>Correct</Text>
            </Card>

            <Card style={styles.statCard} variant="default">
              <View style={[styles.statIconContainer, { backgroundColor: colors.error + '20' }]}>
                <Ionicons name="close-circle" size={32} color={colors.error} />
              </View>
              <Text style={styles.statValue}>{incorrectAnswers}</Text>
              <Text style={styles.statLabel}>Incorrect</Text>
            </Card>
          </View>

          {/* Accuracy Card */}
          <Card style={styles.accuracyCard} variant="default">
            <View style={styles.accuracyHeader}>
              <Ionicons name="trophy-outline" size={28} color={colors.primary} />
              <Text style={styles.accuracyTitle}>Overall Accuracy</Text>
            </View>
            <Text style={styles.accuracyValue}>{accuracy.toFixed(1)}%</Text>
            <View style={styles.accuracyBar}>
              <View 
                style={[
                  styles.accuracyBarFill, 
                  { 
                    width: `${Math.min(100, accuracy)}%`,
                    backgroundColor: accuracy >= 70 ? colors.success : accuracy >= 50 ? colors.warning : colors.error,
                  }
                ]} 
              />
            </View>
          </Card>

          {/* Recent Submissions */}
          {recentSubmissions.length > 0 && (
            <View style={styles.recentSection}>
              <Text style={styles.sectionTitle}>Recent Submissions</Text>
              {recentSubmissions.map((submission: any, index: number) => (
                <Card key={submission.id || index} style={styles.submissionCard} variant="default">
                  <View style={styles.submissionHeader}>
                    <View style={styles.submissionLeft}>
                      <Ionicons
                        name={submission.isCorrect ? 'checkmark-circle' : 'close-circle'}
                        size={24}
                        color={submission.isCorrect ? colors.success : colors.error}
                      />
                      <View style={styles.submissionInfo}>
                        <Text style={styles.submissionQuestion} numberOfLines={2}>
                          {typeof submission.question === 'string' 
                            ? submission.question 
                            : (submission.question?.question || submission.questionText || 'MCQ Question')}
                        </Text>
                        {submission.submittedAt && (
                          <Text style={styles.submissionDate}>
                            {new Date(submission.submittedAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Text>
                        )}
                      </View>
                    </View>
                    <View style={[
                      styles.submissionBadge,
                      { backgroundColor: submission.isCorrect ? colors.success + '20' : colors.error + '20' }
                    ]}>
                      <Text style={[
                        styles.submissionBadgeText,
                        { color: submission.isCorrect ? colors.success : colors.error }
                      ]}>
                        {submission.isCorrect ? 'Correct' : 'Incorrect'}
                      </Text>
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          )}

          {recentSubmissions.length === 0 && totalAttempts === 0 && (
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No submissions yet</Text>
              <Text style={styles.emptySubtext}>
                Start attempting MCQs to see your performance report here
              </Text>
            </View>
          )}
        </ScrollView>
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
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.xs,
  },
  headerTitle: {
    ...typography.h3,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  placeholder: {
    width: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SCREEN_PADDING,
    paddingBottom: spacing.xl,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: CARD_BORDER_RADIUS,
  },
  statIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  statValue: {
    ...typography.h2,
    fontSize: 24,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.xs / 2,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 12,
  },
  accuracyCard: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderRadius: CARD_BORDER_RADIUS,
  },
  accuracyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  accuracyTitle: {
    ...typography.h4,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  accuracyValue: {
    ...typography.h1,
    fontSize: 48,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    textAlign: 'center',
    minHeight: 60,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  accuracyBar: {
    width: '100%',
    height: 12,
    backgroundColor: colors.gray200,
    borderRadius: 6,
    overflow: 'hidden',
  },
  accuracyBarFill: {
    height: '100%',
    borderRadius: 6,
  },
  recentSection: {
    marginTop: spacing.md,
  },
  sectionTitle: {
    ...typography.h4,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.md,
  },
  submissionCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
  },
  submissionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  submissionLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    gap: spacing.md,
  },
  submissionInfo: {
    flex: 1,
  },
  submissionQuestion: {
    ...typography.body,
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.medium,
    marginBottom: spacing.xs / 2,
  },
  submissionDate: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
  },
  submissionBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 12,
  },
  submissionBadgeText: {
    ...typography.small,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing['5xl'],
    paddingHorizontal: spacing.xl,
  },
  emptyText: {
    ...typography.h3,
    color: colors.textSecondary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  emptySubtext: {
    ...typography.body,
    color: colors.textTertiary,
    textAlign: 'center',
  },
});

