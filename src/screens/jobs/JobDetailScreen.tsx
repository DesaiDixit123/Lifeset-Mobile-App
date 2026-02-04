import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  useWindowDimensions,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import RenderHTML from 'react-native-render-html';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';
import { stripHtml } from '../../utils/htmlUtils';
import ProfileCompletionModal from '../../components/ui/ProfileCompletionModal';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';

export default function JobDetailScreen({ navigation, route }: any) {
  const { jobId } = route.params;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const [isApplying, setIsApplying] = useState(false);
  const { checkAndProceed, showModal: showProfileModal, onClose: onCloseProfileModal, onCompleteProfile, completionCheck } = useProfileCompletion();

  const { data: job, isLoading } = useQuery({
    queryKey: ['job-detail', jobId],
    queryFn: async () => {
      // Try to fetch from govt-vacancies endpoint first
      try {
        const govtResponse = await globalApiClient.get(`/cms/govt-vacancies/${jobId}`);
        if (govtResponse.data?.data || govtResponse.data) {
          return { ...(govtResponse.data.data || govtResponse.data), isGovtVacancy: true };
        }
      } catch (err) {
        // If not found in govt-vacancies, try regular jobs endpoint
      }
      
      // Fallback to regular jobs endpoint
      const response = await globalApiClient.get(`/jobs/${jobId}`);
      return response.data.data || response.data;
    },
  });

  // Check if this is a government vacancy
  const isGovtVacancy = job?.isGovtVacancy || 
                        job?.examLevel || 
                        job?.examName || 
                        job?.vacanciesSeat || 
                        job?.announcementDate ||
                        false;

  // Fetch applied jobs to check which vacancies user has applied to (for government vacancies)
  const { data: appliedJobsData } = useQuery({
    queryKey: ['applied-jobs'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/jobs/applied');
        const responseData = response.data;
        if (responseData.success && responseData.data?.data) {
          return responseData.data.data;
        }
        return responseData.data || responseData || [];
      } catch (err) {
        console.error('Error fetching applied jobs:', err);
        return [];
      }
    },
    enabled: !!user?.id && isGovtVacancy,
    retry: 1,
  });

  const appliedJobs = appliedJobsData || [];

  // Create a set of applied job IDs for quick lookup (for government vacancies)
  const appliedJobIds = useMemo(() => {
    return new Set(
      appliedJobs
        .map((appliedJob: any) => appliedJob.jobId || appliedJob.id || appliedJob.job?.id)
        .filter(Boolean)
    );
  }, [appliedJobs]);

  // Check if a government vacancy has been applied to
  const hasAppliedToGovtVacancy = (vacancyId: string) => {
    return appliedJobIds.has(vacancyId);
  };

  const applyMutation = useMutation({
    mutationFn: () => globalApiClient.post(`/jobs/${jobId}/apply`, {}, { timeout: 60000 }), // 60 second timeout
    onSuccess: () => {
      Alert.alert('Success', 'Application submitted successfully!');
      queryClient.invalidateQueries({ queryKey: ['job-detail', jobId] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['applied-jobs'] }); // Refresh applied jobs list
    },
    onError: (error: any) => {
      // Check if it's a timeout error but application might have succeeded
      const isTimeout = error.code === 'ECONNABORTED' || error.message?.includes('timeout');
      
      if (isTimeout) {
        // For timeout, check if application was actually created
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
        // Refresh queries to check if application exists
        queryClient.invalidateQueries({ queryKey: ['applied-jobs'] });
        queryClient.invalidateQueries({ queryKey: ['job-detail', jobId] });
      } else {
        // Extract error message from different possible response formats
        // Backend returns: { success: false, error: { message: "...", code: 400 } }
        const errorMessage = 
          error.response?.data?.error?.message || // Backend error format
          error.response?.data?.message?.[0] || // Array format
          error.response?.data?.message || // String format
          error.message || // Direct error message
          'Failed to submit application. Please try again.';
        
        Alert.alert('Error', errorMessage);
      }
    },
  });

  const handleApply = () => {
    checkAndProceed(() => {
      Alert.alert(
        'Confirm Application',
        'Are you sure you want to apply for this position?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Apply',
            onPress: () => {
              setIsApplying(true);
              applyMutation.mutate();
            },
          },
        ]
      );
    });
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!job) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="briefcase-outline" size={64} color={colors.textTertiary} />
        <Text style={styles.emptyText}>Job not found</Text>
      </View>
    );
  }

  const hasApplied = isGovtVacancy 
    ? hasAppliedToGovtVacancy(jobId)
    : job.jobApplications?.some((app: any) => app.userId === user?.id);

  // If it's a government vacancy, render the card layout
  if (isGovtVacancy) {
    // Log the job data to debug field mapping issues
    console.log('[JobDetail] Government vacancy data:', {
      examLevel: job.examLevel,
      qualification: job.qualification,
      examName: job.examName,
      boardName: job.boardName,
      applicationUrl: job.applicationUrl,
      application_link: job.application_link,
      applicationLink: job.applicationLink,
      allKeys: Object.keys(job),
    });

    const examLevel = 
      job.examLevel || 
      job.exam_level ||
      job.qualification || 
      job.educationalQualification ||
      job.educational_qualification ||
      'Not specified';
    
    const examName = 
      job.examName || 
      job.exam_name ||
      job.boardName || 
      job.board_name ||
      'Not specified';
    
    const vacanciesSeat = 
      job.vacanciesSeat || 
      job.vacancies_seat ||
      job.vacancies || 
      job.seats || 
      'Not specified';
    
    const announcementDate = 
      job.announcementDate || 
      job.announcement_date ||
      job.firstAnnouncementDate || 
      job.first_announcement_date ||
      job.createdAt;
    
    const applicationDeadline = 
      job.applicationDeadline || 
      job.application_deadline ||
      job.lastDate || 
      job.last_date ||
      job.submissionLastDate ||
      job.submission_last_date ||
      job.applicationSubmissionLastDate ||
      job.application_submission_last_date;
    
    const examFees = 
      job.examFees || 
      job.exam_fees ||
      job.fees || 
      'Nil';
    
    const description = 
      job.jobDescription || 
      job.job_description ||
      job.description || 
      job.aboutCommission || 
      job.about_commission ||
      '';
    
    // Get application URL from various possible field names (check all variations)
    const applicationUrl = 
      job.applicationUrl || 
      job.application_url || 
      job.applicationLink ||
      job.application_link ||
      job.applyUrl || 
      job.apply_url ||
      job.externalUrl ||
      job.external_url ||
      job.redirectUrl ||
      job.redirect_url ||
      job.applyLink ||
      job.apply_link ||
      job.url ||
      job.link ||
      job.metadata?.applicationUrl ||
      job.metadata?.application_url ||
      job.metadata?.applicationLink ||
      job.metadata?.application_link ||
      job.metadata?.applyUrl ||
      job.metadata?.apply_url ||
      job.metadata?.url ||
      job.metadata?.link ||
      null;

    // Log the extracted values for debugging
    console.log('[JobDetail] Extracted values:', {
      examLevel,
      examName,
      applicationUrl,
      hasApplicationUrl: !!applicationUrl,
    });

    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
          <View style={styles.govtCardContainer}>
            <Card
              style={styles.govtJobCard}
              variant="default"
              padding={0}
            >
              {/* Job Title */}
              <Text style={styles.govtJobTitle}>{job.jobTitle || job.nameOfPost || 'Government Job'}</Text>
              
              {/* Key Information - 2 Columns with boxes */}
              <View style={styles.keyInfoGrid}>
                <View style={styles.keyInfoBox}>
                  <Text style={styles.keyInfoLabel}>Exam Level:</Text>
                  <Text style={styles.keyInfoValue}>{examLevel}</Text>
                </View>
                <View style={styles.keyInfoBox}>
                  <Text style={styles.keyInfoLabel}>Exam Name:</Text>
                  <Text style={styles.keyInfoValue}>{examName}</Text>
                </View>
                <View style={styles.keyInfoBox}>
                  <Text style={styles.keyInfoLabel}>Vacancies / Seats:</Text>
                  <Text style={styles.keyInfoValue}>{vacanciesSeat}</Text>
                </View>
              </View>

              {/* Important Dates */}
              <View style={styles.govtSection}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="calendar-outline" size={18} color={colors.textPrimary} />
                  <Text style={styles.sectionTitle}>Important Dates</Text>
                </View>
                {announcementDate && (
                  <View style={styles.dateBox}>
                    <Text style={styles.dateLabel}>1st Announcement Date:</Text>
                    <Text style={styles.dateValue}>
                      {new Date(announcementDate).toLocaleDateString('en-US', { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric' 
                      })}
                    </Text>
                  </View>
                )}
                {applicationDeadline && (
                  <View style={styles.deadlineBox}>
                    <Text style={styles.dateLabel}>Application Submission Last Date:</Text>
                    <Text style={styles.deadlineValue}>
                      {new Date(applicationDeadline).toLocaleDateString('en-US', { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric' 
                      })}
                    </Text>
                  </View>
                )}
              </View>

              {/* Exam Details */}
              <View style={styles.govtSection}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="business-outline" size={18} color={colors.textPrimary} />
                  <Text style={styles.sectionTitle}>Exam Details</Text>
                </View>
                <View style={styles.detailBox}>
                  <Text style={styles.detailLabel}>Exam Fees:</Text>
                  <Text style={styles.detailValue}>{examFees}</Text>
                </View>
              </View>

              {/* Description - Full description without truncation */}
              {description && (
                <View style={styles.govtSection}>
                  <Text style={styles.sectionTitle}>Description</Text>
                  {description.includes('<') || description.includes('&lt;') ? (
                    <RenderHTML
                      contentWidth={width - SCREEN_PADDING * 4}
                      source={{ html: description }}
                    baseStyle={styles.govtDescriptionText}
                    tagsStyles={{
                      p: { margin: 0, padding: 0, marginBottom: spacing.sm, textAlign: 'justify' },
                      strong: { fontWeight: 'bold', color: colors.textPrimary },
                      b: { fontWeight: 'bold', color: colors.textPrimary },
                      em: { fontStyle: 'italic' },
                      i: { fontStyle: 'italic' },
                      ul: { margin: 0, paddingLeft: spacing.md },
                      ol: { margin: 0, paddingLeft: spacing.md },
                      li: { marginBottom: spacing.xs },
                      br: { height: spacing.xs },
                    }}
                    />
                  ) : (
                    <Text style={styles.govtDescriptionText}>
                      {stripHtml(description)}
                    </Text>
                  )}
                </View>
              )}

              {/* Apply Button */}
              <View style={styles.govtButtonContainer}>
                {hasApplied ? (
                  <View style={styles.appliedButtonContainer}>
                    <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                    <Text style={styles.appliedButtonText}>Applied</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.govtApplyButton}
                    onPress={async () => {
                      // Log the application URL for debugging
                      console.log('[JobDetail] Apply button clicked. Application URL:', applicationUrl);
                      console.log('[JobDetail] Full job object keys:', Object.keys(job));
                      
                      // For government jobs, always use the application URL from CMS
                      if (applicationUrl && applicationUrl.trim()) {
                        try {
                          // Validate URL format
                          let urlToOpen = applicationUrl.trim();
                          
                          // Add https:// if no protocol specified
                          if (!urlToOpen.startsWith('http://') && !urlToOpen.startsWith('https://')) {
                            urlToOpen = `https://${urlToOpen}`;
                          }
                          
                          console.log('[JobDetail] Opening URL:', urlToOpen);
                          
                          const canOpen = await Linking.canOpenURL(urlToOpen);
                          if (canOpen) {
                            await Linking.openURL(urlToOpen);
                            console.log('[JobDetail] URL opened successfully');
                          } else {
                            // Still try to open even if canOpenURL returns false
                            await Linking.openURL(urlToOpen);
                            console.log('[JobDetail] URL opened (canOpenURL returned false)');
                          }
                        } catch (error: any) {
                          console.error('[JobDetail] Error opening application URL:', error);
                          console.error('[JobDetail] Error details:', {
                            message: error.message,
                            code: error.code,
                            url: applicationUrl,
                          });
                          Alert.alert(
                            'Error',
                            `Unable to open the application link: ${error.message || 'Unknown error'}. Please check your internet connection and try again.`,
                            [{ text: 'OK' }]
                          );
                        }
                      } else {
                        // For government jobs, application URL is required from CMS
                        console.warn('[JobDetail] Application URL not found. Available fields:', Object.keys(job));
                        console.warn('[JobDetail] Job data:', JSON.stringify(job, null, 2).substring(0, 500));
                        Alert.alert(
                          'Application URL Not Available',
                          'The application link for this job is not available. Please contact support or check back later.',
                          [{ text: 'OK' }]
                        );
                      }
                    }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="paper-plane" size={18} color={colors.white} />
                    <Text style={styles.govtApplyButtonText}>Apply Now</Text>
                  </TouchableOpacity>
                )}
              </View>
            </Card>
          </View>
        </ScrollView>
        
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

  // Regular job layout - matching job card design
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
  
  // Log jobType for debugging
  if (job?.id) {
    console.log('[JobDetail] JobType extraction:', {
      jobId: job.id,
      jobTitle: job.jobTitle,
      jobType: job.jobType,
      job_type: job.job_type,
      type: job.type,
      postJobType: job.post?.jobType,
      postType: job.postType,
      post_type: job.post_type,
      postPostType: job.post?.postType,
      finalJobType: jobType,
      fullJobObject: JSON.stringify(job, null, 2).substring(0, 500),
    });
  }
  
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
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.jobCardContainer}>
          <Card
            style={styles.regularJobCard}
            variant="default"
            padding={0}
          >
            {/* Job Title */}
            <View style={styles.jobTitleContainer}>
              <Text style={styles.regularJobTitle}>{job.jobTitle}</Text>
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

            {/* Description - Full description without truncation */}
            {job.jobDescription && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Description</Text>
                {job.jobDescription.includes('<') || job.jobDescription.includes('&lt;') ? (
                  <RenderHTML
                    contentWidth={width - SCREEN_PADDING * 4}
                    source={{ html: job.jobDescription }}
                    baseStyle={styles.descriptionText}
                    tagsStyles={{
                      p: { margin: 0, padding: 0, marginBottom: spacing.sm, textAlign: 'justify' },
                      strong: { fontWeight: 'bold', color: colors.textPrimary },
                      b: { fontWeight: 'bold', color: colors.textPrimary },
                      em: { fontStyle: 'italic' },
                      i: { fontStyle: 'italic' },
                      ul: { margin: 0, paddingLeft: spacing.md },
                      ol: { margin: 0, paddingLeft: spacing.md },
                      li: { marginBottom: spacing.xs },
                      br: { height: spacing.xs },
                    }}
                  />
                ) : (
                  <Text style={styles.descriptionText}>
                    {stripHtml(job.jobDescription)}
                  </Text>
                )}
              </View>
            )}

            {/* Requirements */}
            {job.requirements && job.requirements.length > 0 && (
              <>
                <View style={styles.divider} />
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Requirements</Text>
                  {job.requirements.map((req: string, index: number) => (
                    <View key={index} style={styles.requirementItem}>
                      <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                      <Text style={styles.requirementText}>{req}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}

            {/* Skills */}
            {job.skills && job.skills.length > 0 && (
              <>
                <View style={styles.divider} />
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Required Skills</Text>
                  <View style={styles.skillsContainer}>
                    {job.skills.map((skill: string, index: number) => (
                      <View
                        key={index}
                        style={[styles.skillTag, { backgroundColor: colors.primary }]}
                      >
                        <Text style={styles.skillText}>{skill}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </>
            )}

            {/* Apply Button */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={styles.applyNowButton}
                onPress={handleApply}
                activeOpacity={0.7}
                disabled={hasApplied || applyMutation.isPending}
              >
                {applyMutation.isPending ? (
                  <ActivityIndicator color={colors.black} size="small" />
                ) : (
                  <Text style={styles.applyNowButtonText}>
                    {hasApplied ? 'Already Applied' : 'Apply Now'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </Card>
        </View>
      </ScrollView>
      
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: spacing.xl,
    paddingTop: spacing['2xl'],
    paddingBottom: spacing.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  jobTitle: {
    ...typography.h1,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  companyName: {
    ...typography.h4,
    color: colors.textSecondary,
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
  detailsGrid: {
    gap: spacing.md,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  detailText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
  },
  requirementItem: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  requirementText: {
    ...typography.body,
    color: colors.textSecondary,
    flex: 1,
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
    backgroundColor: colors.primary,
  },
  skillText: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.black,
    fontSize: 12,
  },
  footer: {
    padding: layout.screenPadding,
    marginTop: spacing.base,
    marginBottom: spacing.xl,
  },
  applyButton: {
    marginTop: spacing.sm,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.base,
  },
  // Regular job card styles (matching JobsScreen)
  jobCardContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  regularJobCard: {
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
  regularJobTitle: {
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
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  applyNowButton: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: BUTTON_BORDER_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyNowButtonText: {
    ...typography.body,
    color: colors.black,
    fontWeight: typography.fontWeight.semiBold,
    fontSize: 14,
  },
  // Government vacancy card styles (matching GovtVacanciesScreen)
  govtCardContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  govtJobCard: {
    borderRadius: CARD_BORDER_RADIUS,
    padding: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    backgroundColor: colors.surface,
  },
  govtJobTitle: {
    ...typography.h3,
    fontSize: 24,
    color: colors.textPrimary,
    marginBottom: spacing.xl,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 32,
  },
  keyInfoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.xl,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  keyInfoBox: {
    width: '48%',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  keyInfoLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    fontSize: 13,
  },
  keyInfoValue: {
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: typography.fontWeight.bold,
  },
  govtSection: {
    marginBottom: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  dateBox: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  deadlineBox: {
    backgroundColor: '#FFE5E5',
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  dateLabel: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
    marginBottom: spacing.xs,
  },
  dateValue: {
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
  },
  deadlineValue: {
    ...typography.body,
    color: '#D32F2F',
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
  },
  detailBox: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  detailLabel: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
  },
  detailValue: {
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: typography.fontWeight.semiBold,
  },
  descriptionSubtitle: {
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.xs,
    marginTop: spacing.xs,
  },
  govtDescriptionText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'justify', // Justify alignment
  },
  govtButtonContainer: {
    marginTop: spacing.lg,
  },
  govtApplyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 10,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  govtApplyButtonText: {
    ...typography.body,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    fontSize: 16,
  },
  appliedButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.success + '20',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    gap: spacing.xs,
  },
  appliedButtonText: {
    ...typography.caption,
    color: colors.success,
    fontWeight: typography.fontWeight.semiBold,
    fontSize: 13,
  },
});

