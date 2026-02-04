import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Input from '../../components/ui/Input';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';
import { stripHtml } from '../../utils/htmlUtils';

export default function AppliedJobsScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuthStore();

  // Fetch applied regular jobs
  const { data: jobsData, isLoading: jobsLoading, refetch: refetchJobs } = useQuery({
    queryKey: ['applied-jobs', searchQuery],
    queryFn: async () => {
      const response = await globalApiClient.get('/jobs/applied', {
        params: { search: searchQuery || undefined },
      });
      // Handle nested response structure
      const responseData = response.data;
      if (responseData.success && responseData.data?.data) {
        return responseData.data.data;
      }
      return responseData.data || responseData;
    },
  });

  // Fetch all government vacancies
  const { data: vacanciesData, isLoading: vacanciesLoading } = useQuery({
    queryKey: ['govt-vacancies'],
    queryFn: async () => {
      const response = await globalApiClient.get('/cms/govt-vacancies', {
        params: {
          page: 1,
          limit: 100,
        },
      });
      const data = response.data.data?.data || response.data.data || response.data;
      return Array.isArray(data) ? data : [];
    },
    enabled: !!user?.id,
  });

  // Get applied job IDs to check which vacancies have been applied to
  const appliedJobs = jobsData || [];
  const appliedJobIds = useMemo(() => {
    return new Set(
      appliedJobs
        .map((job: any) => job.jobId || job.id || job.job?.id)
        .filter(Boolean)
    );
  }, [appliedJobs]);

  // Filter government vacancies to only show applied ones
  const appliedVacancies = useMemo(() => {
    const allVacancies = vacanciesData || [];
    return allVacancies.filter((vacancy: any) => appliedJobIds.has(vacancy.id));
  }, [vacanciesData, appliedJobIds]);

  // Combine regular jobs and applied government vacancies
  const allAppliedJobs = useMemo(() => {
    const regularJobs = (appliedJobs || []).map((job: any) => ({
      ...job,
      isGovtVacancy: false,
    }));
    
    const govtJobs = (appliedVacancies || []).map((vacancy: any) => ({
      id: vacancy.id,
      jobTitle: vacancy.jobTitle || vacancy.nameOfPost || 'Government Job',
      jobDescription: vacancy.jobDescription || vacancy.description || vacancy.aboutCommission || '',
      location: vacancy.location || 'Government',
      applicationStatus: 'PENDING', // Default status for govt vacancies
      appliedAt: vacancy.appliedAt || vacancy.createdAt,
      isGovtVacancy: true,
      vacancy: vacancy, // Store full vacancy data for details
    }));

    // Combine and optionally filter by search query
    const combined = [...regularJobs, ...govtJobs];
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      return combined.filter((job: any) => {
        const title = (job.jobTitle || '').toLowerCase();
        const description = (job.jobDescription || '').toLowerCase();
        return title.includes(query) || description.includes(query);
      });
    }
    
    return combined;
  }, [appliedJobs, appliedVacancies, searchQuery]);

  const isLoading = jobsLoading || vacanciesLoading;

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchJobs()]);
    setRefreshing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'accepted':
        return colors.success;
      case 'shortlisted':
        return colors.primary;
      case 'rejected':
        return colors.error;
      default:
        return colors.textSecondary;
    }
  };

  const getStatusText = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'accepted':
        return 'Accepted';
      case 'shortlisted':
        return 'Shortlisted';
      case 'rejected':
        return 'Rejected';
      default:
        return 'Pending';
    }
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
      <View style={styles.container}>
        <View style={styles.header}>
          <Input
            placeholder="Search applied jobs..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            leftIcon={<Ionicons name="search" size={20} color={colors.textTertiary} />}
            style={styles.searchInput}
          />
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {allAppliedJobs && allAppliedJobs.length > 0 ? (
            allAppliedJobs.map((job: any) => (
              <Card
                key={job.id}
                style={styles.jobCard}
                onPress={() => {
                  if (job.isGovtVacancy) {
                    // Navigate to govt vacancy detail or job detail
                    navigation.navigate('JobDetail', { jobId: job.id });
                  } else {
                    navigation.navigate('JobDetail', { jobId: job.id });
                  }
                }}
                variant="default"
              >
                <View style={styles.jobHeader}>
                  <View style={styles.jobTitleContainer}>
                    <Text style={styles.jobTitle}>{job.jobTitle}</Text>
                    {job.isGovtVacancy && (
                      <View style={styles.govtBadge}>
                        <Ionicons name="shield-checkmark" size={12} color={colors.primary} />
                        <Text style={styles.govtBadgeText}>Govt</Text>
                      </View>
                    )}
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(job.applicationStatus) }]}>
                    <Text style={styles.statusText}>{getStatusText(job.applicationStatus)}</Text>
                  </View>
                </View>
                
                <Text style={styles.companyName}>
                  {job.isGovtVacancy ? 'Government' : (job.post?.user?.email || 'Company')}
                </Text>
                
                <View style={styles.jobDetails}>
                  {job.location && (
                    <View style={styles.detailItem}>
                      <Ionicons name="location" size={16} color={colors.textSecondary} />
                      <Text style={styles.detailText}>{job.location}</Text>
                    </View>
                  )}
                  {(job.salaryMin || job.salaryMax) && (
                    <View style={styles.detailItem}>
                      <Ionicons name="cash" size={16} color={colors.textSecondary} />
                      <Text style={styles.detailText}>
                        {job.salaryMin && job.salaryMax
                          ? `₹${job.salaryMin}L - ₹${job.salaryMax}L`
                          : job.salaryMin
                          ? `₹${job.salaryMin}L+`
                          : `Up to ₹${job.salaryMax}L`}
                      </Text>
                    </View>
                  )}
                  {job.appliedAt && (
                    <View style={styles.detailItem}>
                      <Ionicons name="time" size={16} color={colors.textSecondary} />
                      <Text style={styles.detailText}>
                        Applied {new Date(job.appliedAt).toLocaleDateString()}
                      </Text>
                    </View>
                  )}
                </View>

                <Text style={styles.jobDescription} numberOfLines={2}>
                  {stripHtml(job.jobDescription)}
                </Text>

                {job.skills && job.skills.length > 0 && (
                  <View style={styles.skillsContainer}>
                    {job.skills.slice(0, 3).map((skill: string, index: number) => (
                      <View
                        key={index}
                        style={[styles.skillTag, { backgroundColor: colors.primary }]}
                      >
                        <Text style={styles.skillText}>{skill}</Text>
                      </View>
                    ))}
                    {job.skills.length > 3 && (
                      <Text style={styles.moreSkills}>+{job.skills.length - 3} more</Text>
                    )}
                  </View>
                )}

                <Button
                  title="View Details"
                  onPress={() => navigation.navigate('JobDetail', { jobId: job.id })}
                  variant="primary"
                  size="small"
                  style={styles.viewButton}
                />
              </Card>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="briefcase-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No applied jobs yet</Text>
              <Text style={styles.emptySubtext}>Start applying to jobs to see them here</Text>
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
  searchInput: {
    backgroundColor: colors.surface,
  },
  content: {
    flex: 1,
  },
  jobCard: {
    marginHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  jobHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  jobTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginRight: spacing.sm,
  },
  jobTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    flex: 1,
  },
  govtBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  govtBadgeText: {
    ...typography.small,
    fontSize: 10,
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
  },
  statusBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: BUTTON_BORDER_RADIUS,
  },
  statusText: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textInverse,
  },
  companyName: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  jobDetails: {
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  detailText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  jobDescription: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  skillTag: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: BUTTON_BORDER_RADIUS,
  },
  skillText: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textInverse,
  },
  moreSkills: {
    ...typography.small,
    color: colors.textSecondary,
    alignSelf: 'center',
  },
  viewButton: {
    marginTop: spacing.md,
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
  emptySubtext: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
});
