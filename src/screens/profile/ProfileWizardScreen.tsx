import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';

// Section definitions
const SECTIONS = [
  { id: 'personal', title: 'Personal Details', icon: 'person-outline', key: 'personalDetails' },
  { id: 'address', title: 'Address', icon: 'location-outline', key: 'address' },
  { id: 'education', title: 'Education', icon: 'school-outline', key: 'education' },
  { id: 'skills', title: 'Skills', icon: 'construct-outline', key: 'skills' },
  { id: 'competitive', title: 'Competitive Exams', icon: 'trophy-outline', key: 'competitiveExams' },
  { id: 'projects', title: 'Projects', icon: 'folder-outline', key: 'projects' },
  { id: 'experience', title: 'Experience', icon: 'briefcase-outline', key: 'experience' },
  { id: 'intro', title: 'Intro Video', icon: 'videocam-outline', key: 'introVideo' },
];

// Calculate completion percentage for each section
const calculateSectionCompletion = (sectionId: string, profileData: any): number => {
  if (!profileData?.studentProfile) return 0;
  
  const sp = profileData.studentProfile;
  
  switch (sectionId) {
    case 'personal':
      const personalFields = [
        sp.firstName,
        sp.lastName,
        sp.dateOfBirth,
        sp.gender,
        sp.languageKnown,
        sp.category,
        sp.religion,
        sp.fatherName,
        sp.fatherHighestDegree,
        sp.fatherOccupation,
        sp.motherName,
        sp.motherHighestDegree,
        sp.motherOccupation,
        sp.profilePicture || sp.resume,
      ];
      const filledPersonal = personalFields.filter(f => f && f.toString().trim() !== '').length;
      return Math.round((filledPersonal / personalFields.length) * 100);
    
    case 'address':
      const nativeAddress = sp.nativeAddress || {};
      const currentAddress = sp.currentAddress || {};
      const addressFields = [
        nativeAddress.state,
        nativeAddress.district,
        nativeAddress.cityVillage,
        nativeAddress.address,
        currentAddress.state,
        currentAddress.district,
        currentAddress.cityVillage,
        currentAddress.address,
      ];
      const filledAddress = addressFields.filter(f => f && f.toString().trim() !== '').length;
      return Math.round((filledAddress / addressFields.length) * 100);
    
    case 'education':
      const educationEntries = sp.education || [];
      if (educationEntries.length === 0) return 0;
      // Calculate average completion across all education entries
      const entryCompletions = educationEntries.map((edu: any) => {
        const fields = [
          edu.level,
          edu.schoolInstituteCollege,
          edu.boardUniversity,
          edu.country,
          edu.stateCity,
          edu.startMonthYear,
          edu.endMonthYear,
          edu.courseSubjects,
          edu.mainSubjects,
        ];
        const filled = fields.filter(f => f && f.toString().trim() !== '').length;
        return Math.round((filled / fields.length) * 100);
      });
      const avgCompletion = entryCompletions.reduce((sum: number, val: number) => sum + val, 0) / entryCompletions.length;
      return Math.round(avgCompletion);
    
    case 'skills':
      const interestHobbies = sp.interestHobbies || [];
      const technicalSkills = sp.technicalSkills || [];
      const softSkills = sp.softSkills || [];
      const professionalSkills = sp.professionalSkills || [];
      const internSwitch = sp.internSwitch || '';
      const mentorFor = sp.mentorFor || '';
      const hasInterestHobbies = interestHobbies.length > 0;
      const hasSkills = technicalSkills.length > 0 || softSkills.length > 0 || professionalSkills.length > 0;
      const hasDescriptions = internSwitch.trim() !== '' || mentorFor.trim() !== '';
      // Interest/Hobbies is required, others are optional
      if (!hasInterestHobbies) return 0;
      const filledFields = [
        hasInterestHobbies,
        hasSkills,
        hasDescriptions,
      ].filter(Boolean).length;
      return Math.round((filledFields / 3) * 100);
    
    case 'competitive':
      const competitiveExams = sp.competitiveExams || [];
      if (competitiveExams.length === 0) return 0;
      // Calculate average completion across all exam entries
      const examCompletions = competitiveExams.map((exam: any) => {
        const fields = [
          exam.examName,
          exam.year,
          exam.unit,
          exam.score,
        ];
        const filled = fields.filter(f => f && f.toString().trim() !== '').length;
        return Math.round((filled / fields.length) * 100);
      });
      const avgExamCompletion = examCompletions.reduce((sum: number, val: number) => sum + val, 0) / examCompletions.length;
      return Math.round(avgExamCompletion);
    
    case 'projects':
      const projects = sp.projects || [];
      if (projects.length === 0) return 0;
      // Calculate average completion across all project entries
      const projectCompletions = projects.map((project: any) => {
        const fields = [
          project.projectName,
          project.location,
          project.department,
          project.designation,
          project.startMonthYear,
          project.endMonthYear,
          project.aboutProject,
        ];
        const filled = fields.filter(f => f && f.toString().trim() !== '').length;
        return Math.round((filled / fields.length) * 100);
      });
      const avgProjectCompletion = projectCompletions.reduce((sum: number, val: number) => sum + val, 0) / projectCompletions.length;
      return Math.round(avgProjectCompletion);
    
    case 'experience':
      const experience = sp.experience || [];
      if (experience.length === 0) return 0;
      // Calculate average completion across all experience entries
      const experienceCompletions = experience.map((exp: any) => {
        // Required fields: companyName, location, department, designation, startMonthYear, aboutRole
        // endMonthYear is only required if currentlyWorking is false
        const requiredFields = [
          exp.companyName,
          exp.location,
          exp.department,
          exp.designation,
          exp.startMonthYear,
          exp.aboutRole,
        ];
        const filledRequired = requiredFields.filter(f => f && f.toString().trim() !== '').length;
        
        // If currentlyWorking is false, endMonthYear is also required
        const isEndDateRequired = !exp.currentlyWorking;
        const hasEndDate = exp.endMonthYear && exp.endMonthYear.toString().trim() !== '';
        const endDateFilled = isEndDateRequired ? (hasEndDate ? 1 : 0) : 1; // Count as filled if not required
        
        // Total fields: 6 required + 1 conditional (endMonthYear if not currentlyWorking)
        const totalFields = isEndDateRequired ? 7 : 6;
        const filledFields = filledRequired + endDateFilled;
        
        // Cap at 100% - never exceed 100
        const completion = Math.round((filledFields / totalFields) * 100);
        return Math.min(100, completion);
      });
      const avgExperienceCompletion = experienceCompletions.reduce((sum: number, val: number) => sum + val, 0) / experienceCompletions.length;
      // Cap the average at 100% - never exceed 100
      return Math.min(100, Math.round(avgExperienceCompletion));
    
    case 'intro':
      return sp.introVideo ? 100 : 0;
    
    default:
      return 0;
  }
};

// Calculate overall profile completion
const calculateOverallCompletion = (profileData: any): number => {
  if (!profileData?.studentProfile) return 0;
  
  const sectionCompletions = SECTIONS.map(section => 
    calculateSectionCompletion(section.id, profileData)
  );
  
  const totalCompletion = sectionCompletions.reduce((sum, completion) => sum + completion, 0);
  return Math.round(totalCompletion / SECTIONS.length);
};

export default function ProfileWizardScreen({ navigation, route }: any) {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [selectedSection, setSelectedSection] = useState<string | null>(
    route?.params?.section || null
  );

  // Fetch existing profile
  const { data: profile, isLoading, error: profileError } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/profiles/me');
        if (__DEV__) {
          console.log('Profile fetch response:', response.data);
        }
        // Handle response format: { success: true, data: {...} }
        const profileData = response.data.data || response.data;
        if (__DEV__) {
          console.log('Parsed profile data:', profileData);
        }
        return profileData;
      } catch (error: any) {
        const errorMessage = error.response?.data?.error?.message || 
                            error.response?.data?.message || 
                            error.message || '';
        
        // If profile doesn't exist, create an empty one
        if (errorMessage.toLowerCase().includes('profile not found') || 
            errorMessage.toLowerCase().includes('student profile not found')) {
          if (__DEV__) {
            console.log('Profile not found, creating empty profile');
          }
          
          try {
            // Try to create an empty profile with minimal data
            const createResponse = await globalApiClient.put('/profiles/student', {
              firstName: user?.firstName || '',
              lastName: user?.lastName || '',
            });
            
            if (__DEV__) {
              console.log('Empty profile created:', createResponse.data);
            }
            
            // Invalidate query to refetch the newly created profile
            queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
            queryClient.invalidateQueries({ queryKey: ['profile-completion'] });
            queryClient.invalidateQueries({ queryKey: ['profile-completion', user?.id] });
            
            // Return the created profile
            return createResponse.data.data || createResponse.data;
          } catch (createError: any) {
            if (__DEV__) {
              console.error('Failed to create profile:', createError.response?.data || createError.message);
            }
            // If creation fails, return empty object so the UI can still work
            return { studentProfile: {} };
          }
        }
        
        if (__DEV__) {
          console.error('Profile fetch error:', error.response?.data || error.message);
        }
        throw error;
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  // Calculate completion percentages
  const sectionCompletions = SECTIONS.reduce((acc, section) => {
    acc[section.id] = calculateSectionCompletion(section.id, profile);
    return acc;
  }, {} as Record<string, number>);

  const overallCompletion = calculateOverallCompletion(profile);

  const handleSectionPress = (sectionId: string) => {
    navigation.navigate('ProfileSectionForm', { sectionId, profileData: profile });
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingContainer}>
          <Text>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (profileError) {
    const error = profileError as any;
    let errorMessage = 'Failed to load profile';
    
    if (error.response) {
      errorMessage = 
        error.response.data?.error?.message || 
        error.response.data?.message || 
        `Server error: ${error.response.status}`;
    } else if (error.request) {
      errorMessage = 'Network error: Unable to connect to server. Please check your internet connection.';
    } else if (error.message) {
      if (error.message.includes('Cannot')) {
        errorMessage = 'Network error: Unable to reach server. Please check your internet connection and try again.';
      } else {
        errorMessage = error.message;
      }
    }
    
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingContainer}>
          <Text style={{ color: 'red', marginBottom: 10 }}>Error: {errorMessage}</Text>
          <Text style={{ color: colors.textSecondary }}>Please try again later</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Complete Your Profile</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Sections List */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {SECTIONS.map((section) => {
            const completion = sectionCompletions[section.id] || 0;
            return (
              <TouchableOpacity
                key={section.id}
                onPress={() => handleSectionPress(section.id)}
                activeOpacity={0.7}
              >
                <Card style={styles.sectionCard} variant="default">
                  <View style={styles.sectionContent}>
                    <View style={styles.sectionLeft}>
                      <View style={styles.iconContainer}>
                        <Ionicons
                          name={section.icon as any}
                          size={24}
                          color={completion === 100 ? colors.primary : colors.textTertiary}
                        />
                      </View>
                      <View style={styles.sectionInfo}>
                        <Text style={styles.sectionTitle}>{section.title}</Text>
                        <Text style={styles.sectionSubtext}>
                          {completion === 100 ? 'Completed' : `${completion}% Complete`}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.sectionRight}>
                      <View style={styles.completionCircle}>
                        <Text style={[
                          styles.completionText,
                          completion === 100 && styles.completionTextComplete
                        ]}>
                          {completion}%
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={colors.textTertiary}
                        style={styles.chevron}
                      />
                    </View>
                  </View>
                  <View style={styles.sectionProgressBar}>
                    <View
                      style={[
                        styles.sectionProgressFill,
                        {
                          width: `${completion}%`,
                          backgroundColor: completion === 100 ? colors.primary : colors.gray400,
                        },
                      ]}
                    />
                  </View>
                </Card>
              </TouchableOpacity>
            );
          })}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.base,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.sm,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_700Bold',
  },
  placeholder: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: layout.screenPadding,
    paddingTop: spacing.base,
  },
  sectionCard: {
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  sectionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  sectionInfo: {
    flex: 1,
  },
  sectionTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    fontFamily: 'Montserrat_600SemiBold',
    marginBottom: spacing.xs,
  },
  sectionSubtext: {
    ...typography.small,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_400Regular',
  },
  sectionRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  completionCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  completionText: {
    ...typography.captionBold,
    color: colors.textSecondary,
    fontFamily: 'Montserrat_600SemiBold',
  },
  completionTextComplete: {
    color: colors.textPrimary,
  },
  chevron: {
    marginLeft: spacing.xs,
  },
  sectionProgressBar: {
    height: 4,
    backgroundColor: colors.gray200,
    borderRadius: 2,
    overflow: 'hidden',
  },
  sectionProgressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
