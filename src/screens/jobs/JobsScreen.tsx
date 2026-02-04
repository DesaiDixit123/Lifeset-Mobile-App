import React, { useState } from 'react';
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
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import Input from '../../components/ui/Input';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import ReportModal from '../../components/ui/ReportModal';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';
import { stripHtml } from '../../utils/htmlUtils';
import ProfileCompletionModal from '../../components/ui/ProfileCompletionModal';

export default function JobsScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [reportingJobId, setReportingJobId] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { checkAndProceed, showModal: showProfileModal, onClose: onCloseProfileModal, onCompleteProfile, completionCheck } = useProfileCompletion();

  // Bookmark mutation
  const bookmarkMutation = useMutation({
    mutationFn: async ({ jobId, isBookmarked }: { jobId: string; isBookmarked: boolean }) => {
      const endpoint = `/jobs/${jobId}/bookmark`;
      const response = await globalApiClient.post(endpoint, { bookmarked: !isBookmarked });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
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
      const shareText = `💼 *${job.jobTitle}*\n\n${cleanDescription}\n\n━━━━━━━━━━━━━━━━\n\n🔗 View job:\n${webUrl}\n\n📱 *Download LifeSet App:*\n• iOS: ${appStoreUrl}\n• Android: ${playStoreUrl}`;
      
      await Share.share({
        message: shareText,
        title: job.jobTitle,
      });
    } catch (error: any) {
      if (error.message !== 'User did not share') {
        Alert.alert('Error', 'Failed to share job.');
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

  const { data: jobs, isLoading, refetch, error: jobsError } = useQuery({
    queryKey: ['jobs', searchQuery],
    queryFn: async () => {
      try {
        // Always log in production too (works in release builds)
        console.log('[Jobs] Fetching jobs...');
        
        // Fetch only regular job listings (not government vacancies, internships, freelance, or contract)
        // Government vacancies are available in the GovtVacancies screen
        // Internships are in InternshipsScreen (uses /internships endpoint)
        // Freelance/Contract jobs are in FreelancingScreen (uses /freelancer endpoint)
        const response = await globalApiClient.get('/jobs', {
          params: { 
            search: searchQuery || undefined,
            excludeType: 'INTERNSHIP', // Exclude internships from jobs page
            // Note: Backend should exclude FREELANCE and CONTRACT types as well
          },
        });
        
        // Always log (works in production)
        console.log('[Jobs] Response status:', response.status);
        console.log('[Jobs] Response data keys:', Object.keys(response.data || {}));
        console.log('[Jobs] Has data.data:', !!response.data?.data);
        console.log('[Jobs] Full response structure:', JSON.stringify({
          hasSuccess: !!response.data?.success,
          hasData: !!response.data?.data,
          dataIsArray: Array.isArray(response.data?.data),
          dataDataIsArray: Array.isArray(response.data?.data?.data),
          dataLength: Array.isArray(response.data?.data) ? response.data.data.length : 'not array',
          dataDataLength: Array.isArray(response.data?.data?.data) ? response.data.data.data.length : 'not array',
        }));
        
        // Handle nested response structure: { success: true, data: { data: [...], pagination: {...} } }
        const responseData = response.data;
        let jobsArray: any[] = [];
        
        if (responseData.success && responseData.data?.data) {
          // Structure: { success: true, data: { data: [...], pagination: {...} } }
          jobsArray = responseData.data.data;
          console.log('[Jobs] Using nested structure, jobs count:', jobsArray.length);
        } else if (responseData.data && Array.isArray(responseData.data)) {
          // Structure: { success: true, data: [...] }
          jobsArray = responseData.data;
          console.log('[Jobs] Using direct data array, jobs count:', jobsArray.length);
        } else if (Array.isArray(responseData)) {
          // Structure: [...] (direct array)
          jobsArray = responseData;
          console.log('[Jobs] Using direct array, jobs count:', jobsArray.length);
        } else {
          // Try to find array anywhere in response
          jobsArray = responseData?.data?.data || responseData?.data || responseData || [];
          console.log('[Jobs] Using fallback, jobs count:', Array.isArray(jobsArray) ? jobsArray.length : 0);
        }
        
        let finalJobs = Array.isArray(jobsArray) ? jobsArray : [];
        
        // Filter out government vacancies, internships, freelance, and contract jobs
        // They should appear in their respective screens
        finalJobs = finalJobs.filter((job: any) => {
          // Check for government vacancy indicators - be more strict
          const hasGovtVacancyFlag = job.isGovtVacancy === true;
          const hasExamFields = !!(job.examLevel || job.examName || job.boardName);
          const hasVacancyFields = !!(job.vacanciesSeat || job.announcementDate || job.firstAnnouncementDate);
          const hasExamLanguage = !!job.examLanguage;
          
          // Also check if job title suggests government job
          const jobTitleLower = (job.jobTitle || '').toLowerCase();
          const isGovtTitle = jobTitleLower.includes('police') || 
                             jobTitleLower.includes('constable') ||
                             jobTitleLower.includes('government') ||
                             jobTitleLower.includes('govt') ||
                             jobTitleLower.includes('assam state');
          
          // Check job type for government jobs (including postType as fallback)
          const rawJobType = (job.jobType || job.job_type || job.type || job.post?.jobType || job.post?.job_type || job.post?.type || '').toLowerCase();
          const rawPostType = (job.postType || job.post_type || job.post?.postType || job.post?.post_type || '').toUpperCase();
          const jobTypeLower = rawJobType;
          const postTypeUpper = rawPostType;
          const jobTypeUpper = rawJobType ? rawJobType.toUpperCase() : '';
          
          const isGovtJobType = jobTypeLower.includes('govt') || 
                               jobTypeLower.includes('government') ||
                               jobTypeLower === 'govt_job' ||
                               jobTypeLower === 'government_job';
          
          const isGovtVacancy = hasGovtVacancyFlag || 
                                (hasExamFields && hasVacancyFields) ||
                                (hasExamFields && hasExamLanguage) ||
                                isGovtTitle ||
                                isGovtJobType;
          
          // Check job type for internships, freelance, and contract (case-insensitive)
          const isInternship = 
            jobTypeLower === 'internship' || 
            jobTypeUpper === 'INTERNSHIP' ||
            postTypeUpper === 'INTERNSHIP';
          const isFreelance = 
            jobTypeLower === 'freelance' || 
            jobTypeLower === 'freelancing' ||
            jobTypeUpper === 'FREELANCE' ||
            jobTypeUpper === 'FREELANCING' ||
            postTypeUpper === 'FREELANCE' ||
            postTypeUpper === 'FREELANCING';
          const isContract = 
            jobTypeLower === 'contract' ||
            jobTypeUpper === 'CONTRACT' ||
            postTypeUpper === 'CONTRACT';
          
          // Exclude if it's a government vacancy, internship, freelance, or contract
          if (isGovtVacancy) {
            console.log('[Jobs] Filtering out government vacancy:', job.jobTitle || job.id, 'jobType:', rawJobType, 'postType:', rawPostType);
            return false;
          }
          if (isInternship) {
            console.log('[Jobs] Filtering out internship:', job.jobTitle || job.id);
            return false;
          }
          if (isFreelance) {
            console.log('[Jobs] Filtering out freelance job:', job.jobTitle || job.id);
            return false;
          }
          if (isContract) {
            console.log('[Jobs] Filtering out contract job:', job.jobTitle || job.id);
            return false;
          }
          
          return true;
        });
        
        console.log('[Jobs] Final jobs array length (after filtering govt vacancies):', finalJobs.length);
        
        if (finalJobs.length === 0) {
          console.warn('[Jobs] No jobs found in response. Response structure:', JSON.stringify(responseData, null, 2).substring(0, 500));
        }
        
        return finalJobs;
      } catch (error: any) {
        // Always log errors (works in production)
        console.error('[Jobs] Error fetching jobs:', error.message);
        console.error('[Jobs] Error status:', error.response?.status);
        console.error('[Jobs] Error URL:', error.config?.url);
        console.error('[Jobs] Error response data:', JSON.stringify(error.response?.data || {}, null, 2).substring(0, 500));
        // Return empty array instead of throwing to prevent UI crash
        return [];
      }
    },
    refetchOnMount: true, // Always refetch when component mounts
    retry: 2, // Retry twice on failure
    enabled: true, // Always enabled - jobs should be visible even without auth
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const applyMutation = useMutation({
    mutationFn: async (jobId: string) => {
      return await globalApiClient.post(`/jobs/${jobId}/apply`, {}, { timeout: 60000 });
    },
    onSuccess: () => {
      Alert.alert('Success', 'Application submitted successfully!');
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['applied-jobs'] });
    },
    onError: (error: any) => {
      const isTimeout = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      
      if (isTimeout) {
        Alert.alert(
          'Processing',
          'Your application is being processed. Please check your Applied Jobs to confirm.',
          [
            {
              text: 'Check Applied Jobs',
              onPress: () => {
                navigation.navigate('AppliedJobs');
              },
            },
            { text: 'OK' },
          ]
        );
        queryClient.invalidateQueries({ queryKey: ['applied-jobs'] });
        queryClient.invalidateQueries({ queryKey: ['jobs'] });
      } else {
        const errorMessage = 
          error.response?.data?.error?.message ||
          error.response?.data?.message?.[0] ||
          error.response?.data?.message ||
          error.message ||
          'Failed to submit application. Please try again.';
        
        Alert.alert('Error', errorMessage);
      }
    },
  });

  const handleApply = (jobId: string) => {
    checkAndProceed(() => {
      Alert.alert(
        'Confirm Application',
        'Are you sure you want to apply for this position?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Apply',
            onPress: () => {
              applyMutation.mutate(jobId);
            },
          },
        ]
      );
    });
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
          <View style={styles.headerTop}>
            <Text style={styles.headerTitle}>Fresher Jobs</Text>
            <DemoVideoButton feature="fresher-jobs" featureName="Fresher Jobs" />
          </View>
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {/* Search Bar - Inside ScrollView so it scrolls with content */}
          <View style={styles.searchContainer}>
            <Input
              placeholder="Search jobs..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              leftIcon={<Ionicons name="search" size={20} color={colors.textTertiary} />}
              style={styles.searchInput}
            />
          </View>
          {jobsError ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
              <Text style={styles.emptyText}>
                {jobsError.response?.status === 404
                  ? 'Jobs endpoint not available'
                  : 'Failed to load jobs. Please try again.'}
              </Text>
              <Button
                title="Retry"
                onPress={() => refetch()}
                variant="primary"
                size="small"
                style={{ marginTop: spacing.md }}
              />
            </View>
          ) : jobs && Array.isArray(jobs) && jobs.length > 0 ? (
            jobs.map((job: any) => {
              // Use new API fields directly (from backend summary)
              const companyName = job.companyName || 
                                  job.company?.companyName || 
                                  job.post?.company?.companyName ||
                                  'Company';
              const location = job.location || 'Location not specified';
              // Use new API field directly
              const industry = job.industry || job.company?.industry || 'Not specified';
              // Use new API field directly
              const jobFunction = job.jobFunction || job.function || 'Not specified';
              
              // Get jobType from multiple possible locations, including postType as fallback
              const getJobTypeDisplay = (job: any) => {
                // Check all possible jobType fields
                const rawJobType = 
                  job.jobType ||
                  job.job_type ||
                  job.type ||
                  job.post?.jobType ||
                  job.post?.job_type ||
                  job.post?.type ||
                  null;
                
                // If no jobType found, check postType as fallback
                const rawPostType = 
                  job.postType ||
                  job.post_type ||
                  job.post?.postType ||
                  job.post?.post_type ||
                  null;
                
                // Use postType if jobType is not available
                const finalRawType = rawJobType || rawPostType;
                
                // If still no type found, return 'Not specified' instead of defaulting to 'Full-time'
                if (!finalRawType || finalRawType === null || finalRawType === undefined || String(finalRawType).trim() === '') {
                  return 'Not specified';
                }
                
                const normalizedType = String(finalRawType).toLowerCase().trim();
                
                // Map common values to display format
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
                    // Capitalize first letter, lowercase the rest
                    return finalRawType.charAt(0).toUpperCase() + String(finalRawType).slice(1).toLowerCase();
                }
              };
              
              const jobType = getJobTypeDisplay(job);
              
              const experience = job.experience || job.experienceRequired || (job.experienceRequired ? `${job.experienceRequired} years` : 'Not specified');
              const salary = job.salaryMin && job.salaryMax
                ? `₹${job.salaryMin}${job.salaryMin < 1000000 ? 'L' : ''} - ₹${job.salaryMax}${job.salaryMax < 1000000 ? 'L' : ''}`
                : job.salaryMin
                  ? `₹${job.salaryMin}${job.salaryMin < 1000000 ? 'L' : ''}+`
                  : job.salaryMax
                    ? `Up to ₹${job.salaryMax}${job.salaryMax < 1000000 ? 'L' : ''}`
                    : 'Not specified';
              const capacity = job.capacity || 'Individual';
              const workingDays = job.workingDays || job.workDays || 'Monday - Friday';
              // Use new API field directly
              const workTime = job.workTime || job.workingHours || job.workHours || 'Not specified';
              const clientToManage = job.clientToManage || job.clientType || 'Internal';
              const perks = job.perks || job.benefits || [];

              return (
                <Card
                  key={job.id}
                  style={styles.jobCard}
                  variant="default"
                  padding={0}
                >
                  {/* Job Title */}
                  <View style={styles.jobTitleContainer}>
                    <Text style={styles.jobTitle}>{job.jobTitle}</Text>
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
                  {job.jobDescription && (
                    <View style={styles.section}>
                      <Text style={styles.sectionTitle}>Description</Text>
                      <Text style={styles.descriptionText} numberOfLines={3}>
                        {stripHtml(job.jobDescription)}
                      </Text>
                    </View>
                  )}

                  {/* Action Icons: Share | Bookmark | Report */}
                  <View style={styles.cardActionsContainer}>
                    <View style={styles.actionsContainer}>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleShare(job)}
                      >
                        <Image
                          source={require('../../../assets/icons/share_9318892.png')}
                          style={{ width: 20, height: 20 }}
                          resizeMode="contain"
                        />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleBookmark(job)}
                        disabled={bookmarkMutation.isPending}
                        activeOpacity={0.7}
                      >
                        {bookmarkMutation.isPending ? (
                          <ActivityIndicator size="small" color={colors.primary} />
                        ) : (
                          <Image
                            source={require('../../../assets/icons/bookmark.png')}
                            style={{ 
                              width: 20, 
                              height: 20, 
                              tintColor: job.isBookmarked ? colors.primary : colors.textSecondary,
                              opacity: job.isBookmarked ? 1 : 0.5
                            }}
                            resizeMode="contain"
                          />
                        )}
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleReport(job)}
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
                          // Navigate to job detail first, then user can apply from there
                          navigation.navigate('JobDetail', { jobId: job.id });
                        }}
                        activeOpacity={0.7}
                        disabled={applyMutation.isPending}
                      >
                        {applyMutation.isPending ? (
                          <ActivityIndicator color={colors.black} size="small" />
                        ) : (
                          <>
                            <Ionicons name="eye-outline" size={16} color={colors.black} />
                            <Text style={styles.viewAndApplyButtonText}>View & Apply</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              );
            })
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="briefcase-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No jobs available</Text>
            </View>
          )}
        </ScrollView>
      </View>
      <ProfileCompletionModal
        visible={showProfileModal}
        onClose={onCloseProfileModal}
        onCompleteProfile={onCompleteProfile}
        completionCheck={completionCheck}
      />
      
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
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 28,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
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
  content: {
    flex: 1,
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
    backgroundColor: colors.surface, // White background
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
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  skillTag: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: colors.primary, // Yellow color for skills
  },
  skillText: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.black, // Black text on yellow background
    fontSize: 12,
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
    textAlign: 'justify', // Justify alignment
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
    backgroundColor: colors.primary, // Yellow background
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: BUTTON_BORDER_RADIUS,
    gap: spacing.xs,
    minWidth: 120,
  },
  viewAndApplyButtonText: {
    ...typography.body,
    color: colors.black, // Black text on yellow background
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

