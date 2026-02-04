import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  Alert,
  Share,
  TextInput,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import ReportModal from '../../components/ui/ReportModal';
import Input from '../../components/ui/Input';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';
import { stripHtml } from '../../utils/htmlUtils';

export default function GovtVacanciesScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [reportingVacancyId, setReportingVacancyId] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
      queryClient.invalidateQueries({ queryKey: ['govt-vacancies'] });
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
      setReportingVacancyId(null);
      Alert.alert('Success', 'Your report has been submitted. Thank you for your feedback.');
    },
    onError: () => {
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    },
  });

  // Share handler
  const handleShare = async (vacancy: any) => {
    try {
      const webUrl = `https://lifeset.app/jobs/${vacancy.id}`;
      const appStoreUrl = 'https://apps.apple.com/app/lifeset';
      const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.lifeset.app';
      const description = vacancy.jobDescription || vacancy.description || '';
      const cleanDescription = stripHtml(description).substring(0, 200);
      const shareText = `💼 *${vacancy.jobTitle || vacancy.nameOfPost || 'Government Job'}*\n\n${cleanDescription}\n\n━━━━━━━━━━━━━━━━\n\n🔗 View vacancy:\n${webUrl}\n\n📱 *Download LifeSet App:*\n• iOS: ${appStoreUrl}\n• Android: ${playStoreUrl}`;
      
      await Share.share({
        message: shareText,
        title: vacancy.jobTitle || vacancy.nameOfPost || 'Government Job',
      });
    } catch (error: any) {
      if (error.message !== 'User did not share') {
        Alert.alert('Error', 'Failed to share vacancy.');
      }
    }
  };

  // Bookmark handler
  const handleBookmark = (vacancy: any) => {
    if (!vacancy?.id) {
      Alert.alert('Error', 'Vacancy ID is missing. Cannot bookmark.');
      return;
    }
    bookmarkMutation.mutate({ jobId: vacancy.id, isBookmarked: vacancy.isBookmarked || false });
  };

  // Report handler
  const handleReport = (vacancy: any) => {
    setReportingVacancyId(vacancy.id);
    setShowReportModal(true);
  };

  // Report submit handler
  const handleReportSubmit = async (feedback: string) => {
    if (!reportingVacancyId) return;
    await reportMutation.mutateAsync({ jobId: reportingVacancyId, feedback });
  };

  const { data: vacanciesData, isLoading, refetch } = useQuery({
    queryKey: ['govt-vacancies'],
    queryFn: async () => {
      const response = await globalApiClient.get('/cms/govt-vacancies', {
        params: {
          page: 1,
          limit: 50,
        },
      });
      // Handle TransformInterceptor wrapping
      const data = response.data.data?.data || response.data.data || response.data;
      const pagination = response.data.data?.pagination || response.data.pagination;
      return { vacancies: Array.isArray(data) ? data : [], pagination };
    },
  });

  const vacancies = vacanciesData?.vacancies || [];

  // Debounce search query
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);
    
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  // Filter vacancies based on search query
  const filteredVacancies = useMemo(() => {
    if (!debouncedSearchQuery.trim()) {
      return vacancies;
    }
    
    const query = debouncedSearchQuery.toLowerCase().trim();
    return vacancies.filter((vacancy: any) => {
      const jobTitle = (vacancy.jobTitle || vacancy.nameOfPost || '').toLowerCase();
      const examName = (vacancy.examName || vacancy.boardName || '').toLowerCase();
      const examLevel = (vacancy.examLevel || vacancy.qualification || '').toLowerCase();
      const description = (vacancy.jobDescription || vacancy.description || vacancy.aboutCommission || '').toLowerCase();
      
      return (
        jobTitle.includes(query) ||
        examName.includes(query) ||
        examLevel.includes(query) ||
        description.includes(query)
      );
    });
  }, [vacancies, debouncedSearchQuery]);

  // Fetch applied jobs to check which vacancies user has applied to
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
    enabled: !!user?.id,
    retry: 1,
  });

  const appliedJobs = appliedJobsData || [];

  // Create a set of applied job IDs for quick lookup
  const appliedJobIds = useMemo(() => {
    return new Set(
      appliedJobs
        .map((job: any) => job.jobId || job.id || job.job?.id)
        .filter(Boolean)
    );
  }, [appliedJobs]);

  // Check if a vacancy has been applied to
  const hasApplied = (vacancyId: string) => {
    return appliedJobIds.has(vacancyId);
  };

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
      {/* Fixed Header */}
      <View style={styles.fixedHeader}>
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>Government Vacancies</Text>
            <Text style={styles.headerSubtitle}>Explore government job opportunities</Text>
          </View>
          <DemoVideoButton feature="govt-vacancies" featureName="Govt Vacancies" />
        </View>
      </View>

      {/* Scrollable Content with Search Bar */}
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Search Bar - Scrolls with content */}
        <View style={styles.searchContainer}>
          <Input
            placeholder="Search vacancies..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            leftIcon={<Ionicons name="search" size={20} color={colors.textTertiary} />}
            rightIcon={
              searchQuery.length > 0 ? (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  style={styles.clearButton}
                >
                  <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : undefined
            }
            style={styles.searchInput}
          />
        </View>
        
        {filteredVacancies && filteredVacancies.length > 0 ? (
          filteredVacancies.map((vacancy: any) => {
            const examLevel = 
              vacancy.examLevel || 
              vacancy.exam_level ||
              vacancy.qualification || 
              vacancy.educationalQualification ||
              vacancy.educational_qualification ||
              'Not specified';
            
            const examName = 
              vacancy.examName || 
              vacancy.exam_name ||
              vacancy.boardName || 
              vacancy.board_name ||
              'Not specified';
            
            const vacanciesSeat = 
              vacancy.vacanciesSeat || 
              vacancy.vacancies_seat ||
              vacancy.vacancies || 
              vacancy.seats || 
              'Not specified';
            
            const announcementDate = 
              vacancy.announcementDate || 
              vacancy.announcement_date ||
              vacancy.firstAnnouncementDate || 
              vacancy.first_announcement_date ||
              vacancy.createdAt;
            
            const applicationDeadline = 
              vacancy.applicationDeadline || 
              vacancy.application_deadline ||
              vacancy.lastDate || 
              vacancy.last_date ||
              vacancy.submissionLastDate ||
              vacancy.submission_last_date ||
              vacancy.applicationSubmissionLastDate ||
              vacancy.application_submission_last_date;
            
            const examFees = 
              vacancy.examFees || 
              vacancy.exam_fees ||
              vacancy.fees || 
              'Nil';
            
            const description = 
              vacancy.jobDescription || 
              vacancy.job_description ||
              vacancy.description || 
              vacancy.aboutCommission || 
              vacancy.about_commission ||
              '';
            
            // Get application URL from various possible field names (check all variations)
            const applicationUrl = 
              vacancy.applicationUrl || 
              vacancy.application_url || 
              vacancy.applicationLink ||
              vacancy.application_link ||
              vacancy.applyUrl || 
              vacancy.apply_url ||
              vacancy.externalUrl ||
              vacancy.external_url ||
              vacancy.redirectUrl ||
              vacancy.redirect_url ||
              vacancy.applyLink ||
              vacancy.apply_link ||
              vacancy.url ||
              vacancy.link ||
              vacancy.metadata?.applicationUrl ||
              vacancy.metadata?.application_url ||
              vacancy.metadata?.applicationLink ||
              vacancy.metadata?.application_link ||
              vacancy.metadata?.applyUrl ||
              vacancy.metadata?.apply_url ||
              vacancy.metadata?.url ||
              vacancy.metadata?.link ||
              null;

            return (
              <Card
                key={vacancy.id}
                style={styles.jobCard}
                variant="default"
                padding={0}
              >
                {/* Job Title */}
                <Text style={styles.jobTitle}>{vacancy.jobTitle || vacancy.nameOfPost || 'Government Job'}</Text>
                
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
                <View style={styles.section}>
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
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Ionicons name="business-outline" size={18} color={colors.textPrimary} />
                    <Text style={styles.sectionTitle}>Exam Details</Text>
                  </View>
                  <View style={styles.detailBox}>
                    <Text style={styles.detailLabel}>Exam Fees:</Text>
                    <Text style={styles.detailValue}>{examFees}</Text>
                  </View>
                </View>

                {/* Description */}
                {description && (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Description</Text>
                    <Text style={styles.descriptionText} numberOfLines={3}>
                      {stripHtml(description)}
                    </Text>
                  </View>
                )}

                {/* Action Icons: Share | Bookmark | Report */}
                <View style={styles.cardActionsContainer}>
                  <View style={styles.actionsContainer}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleShare(vacancy)}
                    >
                        <Image
                          source={require('../../../assets/icons/share_9318892.png')}
                          style={{ width: 20, height: 20 }}
                          resizeMode="contain"
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleBookmark(vacancy)}
                      disabled={bookmarkMutation.isPending}
                      activeOpacity={0.7}
                    >
                      {bookmarkMutation.isPending ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                      ) : (
                        <Ionicons
                          name={vacancy.isBookmarked ? 'bookmark' : 'bookmark-outline'}
                          size={20}
                          color={vacancy.isBookmarked ? colors.primary : colors.textSecondary}
                        />
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleReport(vacancy)}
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
                    {hasApplied(vacancy.id) ? (
                      <View style={styles.appliedButtonContainer}>
                        <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                        <Text style={styles.appliedButtonText}>Applied</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.viewAndApplyButton}
                        onPress={async () => {
                          // Navigate to job detail first
                          navigation.navigate('JobDetail', { jobId: vacancy.id });
                        }}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="eye-outline" size={16} color={colors.white} />
                        <Text style={styles.viewAndApplyButtonText}>View & Apply</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </Card>
            );
          })
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="briefcase-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>
              {searchQuery.trim() ? 'No vacancies found matching your search' : 'No government vacancies available'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery.trim() ? 'Try adjusting your search terms' : 'Check back later for new opportunities'}
            </Text>
          </View>
        )}
      </ScrollView>
      
      {/* Report Modal */}
      <ReportModal
        visible={showReportModal}
        onClose={() => {
          setShowReportModal(false);
          setReportingVacancyId(null);
        }}
        onSubmit={handleReportSubmit}
        itemType="govt-vacancy"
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
  scrollContent: {
    paddingBottom: spacing['2xl'],
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fixedHeader: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    zIndex: 10,
  },
  searchContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  searchInput: {
    backgroundColor: colors.surface,
  },
  clearButton: {
    padding: spacing.xs,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flex: 1,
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
  jobCard: {
    marginHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: CARD_BORDER_RADIUS,
    padding: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    backgroundColor: colors.surface,
  },
  jobTitle: {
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
    backgroundColor: '#F5F5F5', // Light gray background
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
  section: {
    marginBottom: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
  },
  dateBox: {
    backgroundColor: '#F5F5F5', // Light gray background
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  deadlineBox: {
    backgroundColor: '#FFE5E5', // Light pink/red background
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
    color: '#D32F2F', // Darker red for deadline
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
  },
  detailBox: {
    backgroundColor: '#F5F5F5', // Light gray background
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
  descriptionText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 22,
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
    backgroundColor: '#4CAF50', // Green color (matching image)
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 10,
    gap: spacing.xs,
    minWidth: 120,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  viewAndApplyButtonText: {
    ...typography.body,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    fontSize: 13,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing['5xl'],
    paddingHorizontal: SCREEN_PADDING,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.base,
    textAlign: 'center',
  },
  emptySubtext: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.xs,
    textAlign: 'center',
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
