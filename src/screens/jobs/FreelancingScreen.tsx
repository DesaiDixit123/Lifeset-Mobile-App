import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import ReportModal from '../../components/ui/ReportModal';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';
import { stripHtml } from '../../utils/htmlUtils';

export default function FreelancingScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [reportingJobId, setReportingJobId] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Bookmark mutation
  const bookmarkMutation = useMutation({
    mutationFn: async ({ jobId, isBookmarked }: { jobId: string; isBookmarked: boolean }) => {
      const endpoint = `/jobs/${jobId}/bookmark`;
      const response = await globalApiClient.post(endpoint, { bookmarked: !isBookmarked });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['freelancing'] });
    },
    onError: (error: any) => {
      Alert.alert('Error', 'Failed to update bookmark. Please try again.');
    },
  });

  // Report mutation
  const reportMutation = useMutation({
    mutationFn: async ({ jobId, feedback }: { jobId: string; feedback: string }) => {
      return globalApiClient.post(`/jobs/${jobId}/report`, { feedback });
    },
    onSuccess: () => {
      setShowReportModal(false);
      setReportingJobId(null);
      Alert.alert('Success', 'Your report has been submitted. Thank you for your feedback.');
    },
    onError: () => {
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    },
  });

  // Share handler
  const handleShare = async (job: any) => {
    try {
      const webUrl = `https://lifeset.app/jobs/${job.id}`;
      const appStoreUrl = 'https://apps.apple.com/app/lifeset';
      const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.lifeset.app';
      const description = job.jobDescription || '';
      const cleanDescription = stripHtml(description).substring(0, 200);
      const shareText = `💼 *${job.jobTitle}*\n\n${cleanDescription}\n\n━━━━━━━━━━━━━━━━\n\n🔗 View opportunity:\n${webUrl}\n\n📱 *Download LifeSet App:*\n• iOS: ${appStoreUrl}\n• Android: ${playStoreUrl}`;
      
      await Share.share({
        message: shareText,
        title: job.jobTitle,
      });
    } catch (error: any) {
      if (error.message !== 'User did not share') {
        Alert.alert('Error', 'Failed to share opportunity.');
      }
    }
  };

  // Bookmark handler
  const handleBookmark = (job: any) => {
    if (!job?.id) {
      Alert.alert('Error', 'Job ID is missing. Cannot bookmark.');
      return;
    }
    bookmarkMutation.mutate({ jobId: job.id, isBookmarked: job.isBookmarked || false });
  };

  // Report handler
  const handleReport = (job: any) => {
    setReportingJobId(job.id);
    setShowReportModal(true);
  };

  // Report submit handler
  const handleReportSubmit = async (feedback: string) => {
    if (!reportingJobId) return;
    await reportMutation.mutateAsync({ jobId: reportingJobId, feedback });
  };

  const { data: projects, isLoading, refetch } = useQuery({
    queryKey: ['freelancing', searchQuery],
    queryFn: async () => {
      // Fetch both FREELANCE and CONTRACT jobs since both are shown on freelancer page
      // Backend now supports server-side filtering by jobType
      const [freelanceResponse, contractResponse] = await Promise.allSettled([
        globalApiClient.get('/jobs', {
          params: { 
            jobType: 'FREELANCE',
            search: searchQuery || undefined, // Add search parameter
          },
        }),
        globalApiClient.get('/jobs', {
          params: { 
            jobType: 'CONTRACT',
            search: searchQuery || undefined, // Add search parameter
          },
        }),
      ]);
      
      // Helper function to extract jobs from response
      const extractJobs = (responseData: any): any[] => {
        if (responseData?.success && responseData?.data?.data && Array.isArray(responseData.data.data)) {
          return responseData.data.data;
        } else if (responseData?.data && Array.isArray(responseData.data)) {
          return responseData.data;
        } else if (Array.isArray(responseData)) {
          return responseData;
        } else {
          return responseData?.data?.data || responseData?.data || responseData || [];
        }
      };
      
      let allJobs: any[] = [];
      
      // Extract FREELANCE jobs
      if (freelanceResponse.status === 'fulfilled') {
        const freelanceJobs = extractJobs(freelanceResponse.value.data);
        if (Array.isArray(freelanceJobs)) {
          allJobs = [...allJobs, ...freelanceJobs];
          console.log('[Freelancing] ✅ Fetched', freelanceJobs.length, 'FREELANCE jobs');
        }
      } else {
        console.warn('[Freelancing] ⚠️ Failed to fetch FREELANCE jobs:', freelanceResponse.reason);
      }
      
      // Extract CONTRACT jobs
      if (contractResponse.status === 'fulfilled') {
        const contractJobs = extractJobs(contractResponse.value.data);
        if (Array.isArray(contractJobs)) {
          allJobs = [...allJobs, ...contractJobs];
          console.log('[Freelancing] ✅ Fetched', contractJobs.length, 'CONTRACT jobs');
        }
      } else {
        console.warn('[Freelancing] ⚠️ Failed to fetch CONTRACT jobs:', contractResponse.reason);
      }
      
      // Remove duplicates by ID
      const uniqueJobs = allJobs.filter((job, index, self) => 
        index === self.findIndex((j) => j.id === job.id)
      );
      
      console.log('[Freelancing] ✅ Total unique jobs:', uniqueJobs.length, '(FREELANCE + CONTRACT)');
      
      // Client-side filtering as fallback (in case backend filtering doesn't work)
      const filteredJobs = uniqueJobs.filter((job: any) => {
        const rawJobType = 
          job.jobType ||
          job.job_type ||
          job.type ||
          job.post?.jobType ||
          job.post?.job_type ||
          job.post?.type ||
          null;
        
        const rawPostType = 
          job.postType ||
          job.post_type ||
          job.post?.postType ||
          job.post?.post_type ||
          null;
        
        if (!rawJobType && !rawPostType) {
          // If no type info and backend filtered, assume it's correct
          return true;
        }
        
        const jobType = rawJobType ? String(rawJobType).toLowerCase().trim() : '';
        const jobTypeUpper = rawJobType ? String(rawJobType).toUpperCase().trim() : '';
        const postType = rawPostType ? String(rawPostType).toUpperCase().trim() : '';
        
        const isFreelance = 
          jobType === 'freelance' ||
          jobType === 'freelancing' ||
          jobTypeUpper === 'FREELANCE' ||
          jobTypeUpper === 'FREELANCING' ||
          postType === 'FREELANCE' ||
          postType === 'FREELANCING';
        
        const isContract = 
          jobType === 'contract' ||
          jobTypeUpper === 'CONTRACT' ||
          postType === 'CONTRACT';
        
        return isFreelance || isContract;
      });
      
      if (filteredJobs.length !== uniqueJobs.length) {
        console.log('[Freelancing] Client-side filtered:', {
          total: uniqueJobs.length,
          filtered: filteredJobs.length,
        });
      }
      
      return filteredJobs;
    },
  });

  // Client-side search filtering (in case backend search doesn't work or for additional filtering)
  const filteredProjects = useMemo(() => {
    if (!projects) return [];
    if (!searchQuery.trim()) return projects;
    
    const query = searchQuery.toLowerCase().trim();
    return projects.filter((project: any) => {
      const title = (project.jobTitle || '').toLowerCase();
      const description = stripHtml(project.jobDescription || '').toLowerCase();
      const location = (project.location || '').toLowerCase();
      const company = (project.companyName || project.company?.companyName || '').toLowerCase();
      const skills = (project.skills || []).join(' ').toLowerCase();
      
      return (
        title.includes(query) ||
        description.includes(query) ||
        location.includes(query) ||
        company.includes(query) ||
        skills.includes(query)
      );
    });
  }, [projects, searchQuery]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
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
          <Text style={styles.headerTitle}>Freelancing</Text>
          <Text style={styles.headerSubtitle}>Explore freelance projects and opportunities</Text>
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {/* Search Bar - Inside ScrollView so it scrolls with content */}
          <View style={styles.searchContainer}>
            <Input
              placeholder="Search freelance projects..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              leftIcon={<Ionicons name="search" size={20} color={colors.textTertiary} />}
              style={styles.searchInput}
            />
          </View>
        
        {filteredProjects && filteredProjects.length > 0 ? (
          filteredProjects.map((project: any) => {
            // Use same field extraction as JobsScreen
            const companyName = project.companyName || 
                                project.company?.companyName || 
                                project.post?.company?.companyName ||
                                'Company';
            const location = project.location || 'Location not specified';
            const industry = project.industry || project.company?.industry || 'Not specified';
            const jobFunction = project.jobFunction || project.function || 'Not specified';
            
            // Get jobType display
            const getJobTypeDisplay = (job: any) => {
              const rawJobType = 
                job.jobType ||
                job.job_type ||
                job.type ||
                job.post?.jobType ||
                job.post?.job_type ||
                job.post?.type ||
                null;
              
              const rawPostType = 
                job.postType ||
                job.post_type ||
                job.post?.postType ||
                job.post?.post_type ||
                null;
              
              const finalRawType = rawJobType || rawPostType;
              
              if (!finalRawType || finalRawType === null || finalRawType === undefined || String(finalRawType).trim() === '') {
                return 'Not specified';
              }
              
              const normalizedType = String(finalRawType).toLowerCase().trim();
              
              switch (normalizedType) {
                case 'internship':
                  return 'Internship';
                case 'freelance':
                case 'freelancing':
                  return 'Freelance';
                case 'contract':
                  return 'Contract';
                case 'full-time':
                case 'fulltime':
                  return 'Full-time';
                case 'part-time':
                case 'parttime':
                  return 'Part-time';
                default:
                  return finalRawType.charAt(0).toUpperCase() + String(finalRawType).slice(1).toLowerCase();
              }
            };
            
            const jobType = getJobTypeDisplay(project);
            const experience = project.experience || project.experienceRequired || (project.experienceRequired ? `${project.experienceRequired} years` : 'Not specified');
            const salary = project.salaryMin && project.salaryMax
              ? `₹${project.salaryMin}${project.salaryMin < 1000000 ? 'L' : ''} - ₹${project.salaryMax}${project.salaryMax < 1000000 ? 'L' : ''}`
              : project.salaryMin
                ? `₹${project.salaryMin}${project.salaryMin < 1000000 ? 'L' : ''}+`
                : project.salaryMax
                  ? `Up to ₹${project.salaryMax}${project.salaryMax < 1000000 ? 'L' : ''}`
                  : 'Not specified';
            const capacity = project.capacity || 'Individual';
            const workingDays = project.workingDays || project.workDays || 'Monday - Friday';
            const workTime = project.workTime || project.workingHours || project.workHours || 'Not specified';
            const clientToManage = project.clientToManage || project.clientType || 'Internal';
            const perks = project.perks || project.benefits || [];

            return (
              <Card
                key={project.id}
                style={styles.jobCard}
                variant="default"
                padding={0}
              >
                {/* Job Title */}
                <View style={styles.jobTitleContainer}>
                  <Text style={styles.jobTitle}>{project.jobTitle}</Text>
                </View>
                
                {/* Company & Location - Stacked vertically */}
                <View style={styles.companyLocationContainer}>
                  <View style={styles.companyLocationItem}>
                    <Ionicons name="business-outline" size={18} color={colors.textSecondary} />
                    <Text style={styles.companyLocationText}>{companyName}</Text>
                  </View>
                  <View style={styles.companyLocationItem}>
                    <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
                    <Text style={styles.companyLocationText}>{location}</Text>
                  </View>
                </View>

                {/* Divider */}
                <View style={styles.divider} />

                {/* Job Details Grid - 2 Columns with Labels */}
                <View style={styles.jobDetailsGrid}>
                  {/* Left Column */}
                  <View style={styles.detailsColumn}>
                    <View style={styles.detailItem}>
                      <Ionicons name="briefcase-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Industry</Text>
                        <Text style={styles.detailValue}>{industry}</Text>
                      </View>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="cash-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Salary</Text>
                        <Text style={styles.detailValue}>{salary}</Text>
                      </View>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="people-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Experience</Text>
                        <Text style={styles.detailValue}>{experience}</Text>
                      </View>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="person-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Capacity</Text>
                        <Text style={styles.detailValue}>{capacity}</Text>
                      </View>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="time-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Work Time</Text>
                        <Text style={styles.detailValue}>{workTime}</Text>
                      </View>
                    </View>
                  </View>
                  {/* Right Column */}
                  <View style={styles.detailsColumn}>
                    <View style={styles.detailItem}>
                      <Ionicons name="document-text-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Job Type</Text>
                        <Text style={styles.detailValue}>{jobType}</Text>
                      </View>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Working Days</Text>
                        <Text style={styles.detailValue}>{workingDays}</Text>
                      </View>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="briefcase-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Job Function</Text>
                        <Text style={styles.detailValue}>{jobFunction}</Text>
                      </View>
                    </View>
                    <View style={styles.detailItem}>
                      <Ionicons name="people-outline" size={18} color={colors.textSecondary} />
                      <View style={styles.detailContent}>
                        <Text style={styles.detailLabel}>Client Type</Text>
                        <Text style={styles.detailValue}>{clientToManage}</Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Divider */}
                <View style={styles.divider} />

                {/* Perks & Benefits */}
                {perks.length > 0 && (
                  <>
                    <View style={styles.section}>
                      <Text style={styles.sectionTitle}>Perks & Benefits</Text>
                      <Text style={styles.perksText}>{perks.join(', ')}</Text>
                    </View>
                    {/* Divider */}
                    <View style={styles.divider} />
                  </>
                )}

                {/* Description */}
                {project.jobDescription && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Description</Text>
                    <Text style={styles.descriptionText} numberOfLines={3}>
                      {stripHtml(project.jobDescription)}
                    </Text>
                  </View>
                )}

                {/* Action Icons: Share | Bookmark | Report */}
                <View style={styles.cardActionsContainer}>
                  <View style={styles.actionsContainer}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleShare(project)}
                    >
                      <Image
                        source={require('../../../assets/icons/share_9318892.png')}
                        style={{ width: 20, height: 20 }}
                        resizeMode="contain"
                      />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleBookmark(project)}
                      disabled={bookmarkMutation.isPending}
                      activeOpacity={0.7}
                    >
                      {bookmarkMutation.isPending ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <Ionicons
                          name={project.isBookmarked ? 'bookmark' : 'bookmark-outline'}
                          size={20}
                          color={project.isBookmarked ? colors.primary : colors.textSecondary}
                        />
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleReport(project)}
                    >
                      <Image
                        source={require('../../../assets/icons/Report.png')}
                        style={{ width: 20, height: 20 }}
                        resizeMode="contain"
                      />
                    </TouchableOpacity>
                  </View>
                  
                  {/* View and Apply Button */}
                  <View style={styles.actionButtons}>
                    <TouchableOpacity
                      style={styles.viewAndApplyButton}
                      onPress={() => {
                        navigation.navigate('JobDetail', { jobId: project.id });
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="eye-outline" size={16} color={colors.black} />
                      <Text style={styles.viewAndApplyButtonText}>View & Apply</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          })
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="laptop-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>
              {searchQuery.trim() ? 'No freelance projects found matching your search' : 'No freelance projects available'}
            </Text>
          </View>
        )}
        </ScrollView>
      </View>
      
      {/* Report Modal */}
      <ReportModal
        visible={showReportModal}
        onClose={() => {
          setShowReportModal(false);
          setReportingJobId(null);
        }}
        onSubmit={handleReportSubmit}
        itemType="job"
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
  content: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    marginBottom: spacing.sm,
    fontWeight: typography.fontWeight.bold,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  searchContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  searchInput: {
    backgroundColor: colors.surface,
  },
  jobCard: {
    marginHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: CARD_BORDER_RADIUS,
    padding: spacing.lg,
    paddingTop: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    backgroundColor: colors.surface,
  },
  jobTitleContainer: {
    marginBottom: spacing.md,
  },
  jobTitle: {
    ...typography.h3,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  companyLocationContainer: {
    marginBottom: spacing.md,
  },
  companyLocationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  companyLocationText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 12,
  },
  jobDetailsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  detailsColumn: {
    flex: 1,
    gap: spacing.md,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 11,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 15,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  detailValue: {
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 13,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.xl,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
  },
  perksText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  descriptionText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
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
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 0,
  },
  viewAndApplyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: BUTTON_BORDER_RADIUS,
    gap: spacing.xs,
    minWidth: 120,
  },
  viewAndApplyButtonText: {
    ...typography.body,
    color: colors.black,
    fontWeight: typography.fontWeight.semiBold,
    fontSize: 13,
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
});

