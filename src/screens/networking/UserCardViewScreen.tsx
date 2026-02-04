import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Button from '../../components/ui/Button';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

export default function UserCardViewScreen({ route, navigation }: any) {
  const { userId, userData: initialUserData } = route.params || {};
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [connectingUserId, setConnectingUserId] = useState<string | null>(null);

  // Fetch user profile data
  const { data: userData, isLoading, refetch } = useQuery({
    queryKey: ['user-profile', userId],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get(`/network/users/${userId}`);
        return response.data?.data || response.data || initialUserData;
      } catch (err) {
        console.error('Error fetching user profile:', err);
        return initialUserData || null;
      }
    },
    enabled: !!userId,
    retry: 1,
    initialData: initialUserData,
  });

  // Fetch connection status
  const { data: myConnections } = useQuery({
    queryKey: ['my-network', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/network/connections');
        const data = response.data?.data || response.data;
        return Array.isArray(data) ? data : [];
      } catch (err) {
        return [];
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  const { data: connectionRequests } = useQuery({
    queryKey: ['connection-requests', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/network/sent-requests');
        const data = response.data?.data || response.data;
        return Array.isArray(data) ? data : [];
      } catch (err) {
        return [];
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  const getConnectionStatus = () => {
    if (!userData || !user?.id) return 'none';
    
    // Check if already connected
    const isConnected = Array.isArray(myConnections) && myConnections.some((conn: any) => {
      const partner = conn.partner || (conn.requesterId === user?.id ? conn.receiver : conn.requester);
      return partner?.id === userData.id;
    });
    if (isConnected) return 'connected';

    // Check if request sent
    const sentRequest = Array.isArray(connectionRequests) && connectionRequests.some((req: any) => {
      return req.receiverId === userData.id && req.status === 'PENDING';
    });
    if (sentRequest) return 'pending_sent';

    return 'none';
  };

  const sendRequestMutation = useMutation({
    mutationFn: async (targetUserId: string) => {
      const response = await globalApiClient.post('/network/request', {
        receiverId: targetUserId,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connection-requests', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['user-profile', userId] });
    },
  });

  const handleConnect = () => {
    const status = getConnectionStatus();
    if (status === 'none' && userData?.id) {
      setConnectingUserId(userData.id);
      sendRequestMutation.mutate(userData.id, {
        onSettled: () => {
          setConnectingUserId(null);
        },
      });
    } else if (status === 'connected') {
      const parentNav = navigation.getParent();
      if (parentNav) {
        parentNav.navigate('Chat', { userId: userData.id });
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  if (isLoading && !userData) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.black} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>User Card</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.emptyText, { marginTop: spacing.md }]}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!userData) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.black} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>User Card</Text>
          <View style={styles.headerRight} />
        </View>
        <View style={styles.centerContainer}>
          <Text style={styles.emptyText}>User not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const studentProfile = userData?.studentProfile || {};
  const firstName = (studentProfile?.firstName && typeof studentProfile.firstName === 'string') ? studentProfile.firstName : '';
  const lastName = (studentProfile?.lastName && typeof studentProfile.lastName === 'string') ? studentProfile.lastName : '';
  const fullName = firstName && lastName
    ? `${firstName} ${lastName}`
    : (userData?.email && typeof userData.email === 'string' ? userData.email.split('@')[0] : 'User');
  
  // Get profile picture
  const profilePicture = userData?.profileImage || studentProfile?.profileImage || studentProfile?.profilePicture;
  const initials = firstName && lastName
    ? `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
    : (userData?.email && typeof userData.email === 'string' && userData.email.length > 0 ? userData.email.charAt(0).toUpperCase() : 'A');

  // Get native address
  const nativeAddress = studentProfile?.nativeAddress as any;
  const nativePlace = nativeAddress && typeof nativeAddress === 'object'
    ? `${nativeAddress.city || nativeAddress.cityVillage || ''}, ${nativeAddress.district || ''}, ${nativeAddress.state || ''}`.replace(/^,\s*|,\s*$/g, '').replace(/,\s*,/g, ',')
    : '';
  
  // Get current address (prefer current over native)
  const currentAddress = studentProfile?.currentAddress as any;
  const displayAddress = currentAddress && typeof currentAddress === 'object'
    ? `${currentAddress.city || currentAddress.cityVillage || ''}, ${currentAddress.district || ''}, ${currentAddress.state || ''}`.replace(/^,\s*|,\s*$/g, '').replace(/,\s*,/g, ',')
    : nativePlace;

  // Get experience details - for working professionals
  const experienceArray = Array.isArray(studentProfile?.experience) ? studentProfile.experience : [];
  const currentExperience = experienceArray.length > 0
    ? (experienceArray.find((exp: any) => exp?.currentlyWorking) || experienceArray[experienceArray.length - 1] || {})
    : {};
  
  const designation = currentExperience?.designation || '';
  const companyName = currentExperience?.companyName || '';
  const hasWorkExperience = experienceArray.length > 0 && (designation || companyName);
  
  // Get education details
  const educationArray = Array.isArray(studentProfile?.education) ? studentProfile.education : [];
  const currentEducation = educationArray.length > 0
    ? (educationArray.find((edu: any) => edu?.currentlyStudying) || educationArray[educationArray.length - 1] || {})
    : {};
  
  const collegeName = currentEducation?.college || 
                     currentEducation?.schoolInstituteCollege || 
                     '';
  const courseName = currentEducation?.course || 
                    currentEducation?.courseSubjects || 
                    '';
  
  // Check if course has ended (alumni status)
  const endMonthYear = currentEducation?.endMonthYear || '';
  let isAlumni = false;
  if (endMonthYear && typeof endMonthYear === 'string' && !currentEducation?.currentlyStudying) {
    try {
      const parts = endMonthYear.split('/');
      if (parts.length === 2) {
        const month = parseInt(parts[0], 10);
        const year = parseInt(parts[1], 10);
        if (!isNaN(month) && !isNaN(year) && month > 0 && month <= 12 && year > 0) {
          const endDate = new Date(year, month - 1);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          isAlumni = endDate < today;
        }
      }
    } catch (error) {
      console.warn('[UserCardViewScreen] Error parsing endMonthYear:', endMonthYear, error);
    }
  }
  
  const getEducationLevels = () => {
    if (!Array.isArray(educationArray) || educationArray.length === 0) return [];
    return educationArray
      .map((edu: any) => {
        if (!edu || typeof edu !== 'object') return null;
        const level = edu?.level || '';
        if (typeof level === 'string') {
          const lowerLevel = level.toLowerCase().trim();
          if (lowerLevel === '10th' || lowerLevel === '10' || lowerLevel.includes('10th standard') || lowerLevel.includes('tenth')) {
            return '10th';
          }
          if (lowerLevel === '12th' || lowerLevel === '12' || lowerLevel.includes('12th standard') || lowerLevel.includes('twelfth')) {
            return '12th';
          }
        }
        return null;
      })
      .filter(Boolean);
  };
  
  const educationLevels = getEducationLevels();
  const hasOnly10th = educationLevels.length === 1 && educationLevels[0] === '10th' && educationArray.length === 1;
  const hasOnly12th = educationLevels.length === 1 && educationLevels[0] === '12th' && educationArray.length === 1;
  const hasNoEducation = educationArray.length === 0 || 
    (educationArray.length > 0 && !collegeName && !courseName && !currentEducation?.level && !currentEducation?.schoolInstituteCollege);
  
  const semesterValue = currentEducation?.semester || currentEducation?.year || '';
  const getDurationDisplay = (): string => {
    if (hasWorkExperience) return '';
    
    if (hasNoEducation) {
      return 'NA';
    }
    
    if (hasOnly10th) {
      return '10th Pass';
    }
    
    if (hasOnly12th) {
      return '12th Pass';
    }
    
    if (isAlumni) return 'Alumni';
    
    if (semesterValue && (typeof semesterValue === 'string' || typeof semesterValue === 'number')) {
      try {
        const semesterStr = String(semesterValue);
        const numMatch = semesterStr.match(/(\d+)/);
        if (numMatch) {
          const semesterNum = parseInt(numMatch[1], 10);
          if (!isNaN(semesterNum) && semesterNum > 0) {
            const yearNum = Math.ceil(semesterNum / 2);
            const suffix = yearNum === 1 ? 'st' : yearNum === 2 ? 'nd' : yearNum === 3 ? 'rd' : 'th';
            return `${yearNum}${suffix} year`;
          }
        }
      } catch (error) {
        console.warn('[UserCardViewScreen] Error parsing semester value:', semesterValue, error);
      }
    }
    
    return '';
  };
  const displayDuration = getDurationDisplay();
  
  // Build education text
  const hasEducation = courseName || collegeName;
  let educationDisplayText = '';
  if (!hasWorkExperience && hasEducation) {
    if (courseName && collegeName) {
      educationDisplayText = `${courseName} from ${collegeName}`;
    } else {
      educationDisplayText = courseName || collegeName || '';
    }
  }
  
  // Build work experience text
  let workExperienceText = '';
  if (hasWorkExperience) {
    if (designation && companyName) {
      workExperienceText = `${designation} at ${companyName}`;
    } else {
      workExperienceText = designation || companyName || '';
    }
  }

  // Determine if freelancer
  const isFreelancer = studentProfile?.userStatus === 'WORKING_PROFESSIONAL' || 
                       (Array.isArray(studentProfile?.professionalSkills) && studentProfile.professionalSkills.length > 0) ||
                       false;

  // Get freelancing skills
  const freelancingSkills = Array.isArray(studentProfile?.professionalSkills) && studentProfile.professionalSkills.length > 0
    ? studentProfile.professionalSkills
    : (Array.isArray(studentProfile?.technicalSkills) ? studentProfile.technicalSkills : []);

  // Get interests
  const interests = Array.isArray(studentProfile?.interestHobbies) ? studentProfile.interestHobbies : [];

  // Get general skills
  const technicalSkills = Array.isArray(studentProfile?.technicalSkills) ? studentProfile.technicalSkills : [];
  const softSkills = Array.isArray(studentProfile?.softSkills) ? studentProfile.softSkills : [];
  const generalSkills = [...technicalSkills, ...softSkills];

  const status = getConnectionStatus();
  const isConnecting = connectingUserId === userData.id;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Yellow Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.black} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>User Card</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Light Yellow Card */}
        <View style={styles.card}>
          {/* Profile Picture - Centered */}
          <View style={styles.profileRow}>
            <View style={styles.avatarContainer}>
              {profilePicture ? (
                <Image 
                  source={{ uri: profilePicture }} 
                  style={styles.avatar} 
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
              )}
            </View>
          </View>

          {/* Freelancer Tag - Below Avatar */}
          {isFreelancer && (
            <View style={styles.freelancerTagContainer}>
              <View style={styles.freelancerTag}>
                <Text style={styles.freelancerTagText}>Freelancer</Text>
              </View>
            </View>
          )}

          {/* Personal Details - Center Aligned */}
          <View style={styles.detailsSection}>
            {/* Name with duration in brackets */}
            <Text style={styles.nameText}>
              {firstName && lastName 
                ? `${firstName}\u200A${lastName}` 
                : fullName}{displayDuration ? ` (${displayDuration})` : ''}
            </Text>
            
            {/* Address below name */}
            {displayAddress ? (
              <Text style={styles.addressText}>Native of {displayAddress}</Text>
            ) : null}
            
            {/* Education or Experience below address */}
            {hasWorkExperience && workExperienceText ? (
              <Text style={styles.educationText}>
                {workExperienceText}
              </Text>
            ) : hasEducation && educationDisplayText ? (
              <Text style={styles.educationText}>
                {educationDisplayText}
              </Text>
            ) : null}
            
            {/* Self Intro below Education/Experience */}
            {studentProfile?.selfIntro && typeof studentProfile.selfIntro === 'string' && studentProfile.selfIntro.trim() ? (
              <Text style={styles.selfIntroText}>
                {studentProfile.selfIntro.trim()}
              </Text>
            ) : null}
          </View>

          {/* Sections Container with White Background */}
          <View style={styles.sectionsContainer}>
            {/* For Freelancing Section */}
            {Array.isArray(freelancingSkills) && freelancingSkills.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>For Freelancing</Text>
                <Text style={styles.sectionContent}>
                  {freelancingSkills.filter(skill => skill != null && String(skill).trim() !== '').join(', ')}
                </Text>
              </View>
            )}

            {/* Interest Section */}
            {Array.isArray(interests) && interests.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Interest:</Text>
                <Text style={styles.sectionContent}>
                  {interests.filter(interest => interest != null && String(interest).trim() !== '').join(', ')}
                </Text>
              </View>
            )}

            {/* Skills Section - Always show */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Skills:</Text>
              {Array.isArray(generalSkills) && generalSkills.length > 0 ? (
                <Text style={styles.sectionContent}>
                  {generalSkills.filter(skill => skill != null && String(skill).trim() !== '').join(', ')}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Action Button */}
          {status === 'connected' ? (
            <Button
              title="Chat"
              onPress={() => {
                const parentNav = navigation.getParent();
                if (parentNav) {
                  parentNav.navigate('Chat', { userId: userData.id });
                }
              }}
              variant="primary"
              style={styles.actionButton}
            />
          ) : status === 'pending_sent' ? (
            <View style={styles.pendingButton}>
              <Ionicons name="checkmark-circle-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.pendingButtonText}>Invitation Sent</Text>
            </View>
          ) : (
            <Button
              title={isConnecting ? 'Connecting...' : 'Connect'}
              onPress={handleConnect}
              disabled={isConnecting || sendRequestMutation.isPending}
              loading={isConnecting || sendRequestMutation.isPending}
              variant="primary"
              style={styles.actionButton}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.primary, // Yellow header
  },
  backButton: {
    padding: spacing.xs,
  },
  headerTitle: {
    ...typography.h3,
    fontSize: 18,
    color: colors.black,
    fontWeight: typography.fontWeight.bold,
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textTertiary,
    fontStyle: 'italic',
  },
  card: {
    backgroundColor: '#FFF8E1', // Light yellow/cream
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  avatarContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  freelancerTagContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: colors.white,
  },
  avatarPlaceholder: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.white,
  },
  avatarText: {
    ...typography.h1,
    fontSize: 32,
    color: colors.textInverse,
    fontWeight: typography.fontWeight.bold,
  },
  freelancerTag: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'center',
  },
  freelancerTagText: {
    ...typography.body,
    fontSize: 12,
    color: colors.black,
    fontWeight: typography.fontWeight.semiBold,
  },
  detailsSection: {
    marginBottom: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameText: {
    ...typography.h3,
    fontSize: 18,
    color: colors.black,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  addressText: {
    ...typography.body,
    fontSize: 14,
    color: colors.black,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  educationText: {
    ...typography.body,
    fontSize: 14,
    color: colors.black,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
    lineHeight: 20,
    textAlign: 'center',
  },
  selfIntroText: {
    ...typography.body,
    fontSize: 14,
    color: colors.black,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    lineHeight: 20,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  section: {
    marginTop: spacing.md,
    marginBottom: 0,
  },
  sectionLabel: {
    ...typography.body,
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: 4,
  },
  sectionsContainer: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.md,
    marginTop: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionContent: {
    ...typography.body,
    fontSize: 14,
    color: colors.black,
    lineHeight: 20,
  },
  actionButton: {
    marginTop: spacing.lg,
    borderRadius: 8,
    backgroundColor: 'transparent',
  },
  pendingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 8,
    backgroundColor: colors.gray200,
    gap: spacing.xs / 2,
  },
  pendingButtonText: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 16,
    fontWeight: typography.fontWeight.semiBold,
  },
});
