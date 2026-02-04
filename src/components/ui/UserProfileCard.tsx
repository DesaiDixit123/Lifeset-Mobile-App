import React from 'react';
import {
  View,
  StyleSheet,
  Image,
} from 'react-native';
import Button from './Button';
import Text from './Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface UserProfileCardProps {
  userData: any;
  connectionStatus: 'none' | 'connected' | 'pending_sent' | 'pending_received';
  onConnect?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onChat?: () => void;
  isConnecting?: boolean;
}

export default function UserProfileCard({
  userData,
  connectionStatus,
  onConnect,
  onAccept,
  onDecline,
  onChat,
  isConnecting = false,
}: UserProfileCardProps) {
  // Extract studentProfile - check multiple possible locations
  const studentProfile = userData?.studentProfile || userData?.profile?.studentProfile || {};
  
  // Extract name - check multiple locations
  const firstName = studentProfile?.firstName || userData?.firstName || '';
  const lastName = studentProfile?.lastName || userData?.lastName || '';
  const fullName = firstName && lastName
    ? `${firstName} ${lastName}`
    : userData?.email?.split('@')[0] || userData?.name || 'User';
  
  // Get profile picture - check all possible locations (matching MyCardScreen)
  const profilePicture = userData?.profileImage || 
                        studentProfile?.profileImage || 
                        studentProfile?.profilePicture || 
                        userData?.user?.profileImage ||
                        userData?.profile?.profileImage;
  const initials = firstName && lastName
    ? `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
    : (userData?.email?.charAt(0).toUpperCase() || 'A');

  // Get native address - check multiple locations
  const nativeAddress = (studentProfile?.nativeAddress || 
                        userData?.nativeAddress || 
                        userData?.profile?.studentProfile?.nativeAddress) as any;
  const nativePlace = nativeAddress 
    ? `${nativeAddress.city || nativeAddress.cityVillage || ''}, ${nativeAddress.district || ''}, ${nativeAddress.state || ''}`.replace(/^,\s*|,\s*$/g, '').replace(/,\s*,/g, ',')
    : '';
  
  // Get current address (prefer current over native) - check multiple locations
  const currentAddress = (studentProfile?.currentAddress || 
                         userData?.currentAddress || 
                         userData?.profile?.studentProfile?.currentAddress) as any;
  const displayAddress = currentAddress 
    ? `${currentAddress.city || currentAddress.cityVillage || ''}, ${currentAddress.district || ''}, ${currentAddress.state || ''}`.replace(/^,\s*|,\s*$/g, '').replace(/,\s*,/g, ',')
    : nativePlace;

  // Get experience details - for working professionals (check multiple locations)
  const experienceArray = studentProfile?.experience || 
                          userData?.experience || 
                          userData?.profile?.studentProfile?.experience || 
                          [];
  // Get the current experience entry (preferably one where currentlyWorking is true, or most recent)
  const currentExperience = experienceArray.find((exp: any) => exp.currentlyWorking) || 
                           experienceArray[experienceArray.length - 1] || 
                           {};
  
  // Extract designation and company from experience entry
  const designation = currentExperience?.designation || '';
  const companyName = currentExperience?.companyName || '';
  
  // Check if user has work experience (working professional)
  const hasWorkExperience = experienceArray.length > 0 && (designation || companyName);
  
  // Get education details from education array - fetch college and course (check multiple locations)
  const educationArray = studentProfile?.education || 
                        userData?.education || 
                        userData?.profile?.studentProfile?.education || 
                        [];
  // Get the most recent education entry (or the one currently being studied)
  const currentEducation = educationArray.find((edu: any) => edu.currentlyStudying) || 
                          educationArray[educationArray.length - 1] || 
                          {};
  
  // Extract college and course from education entry
  const collegeName = currentEducation?.college || 
                     currentEducation?.schoolInstituteCollege || 
                     '';
  const courseName = currentEducation?.course || 
                    currentEducation?.courseSubjects || 
                    '';
  
  // Check if course has ended (alumni status)
  const endMonthYear = currentEducation?.endMonthYear || '';
  let isAlumni = false;
  if (endMonthYear && !currentEducation?.currentlyStudying) {
    try {
      // Parse MM/YYYY format
      const [month, year] = endMonthYear.split('/').map(Number);
      if (month && year) {
        const endDate = new Date(year, month - 1); // month is 0-indexed
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        isAlumni = endDate < today;
      }
    } catch (error) {
      // If parsing fails, don't show alumni status
    }
  }
  
  // Extract semester and convert to year (1-2 = 1st year, 3-4 = 2nd year, 5-6 = 3rd year, 7-8 = 4th year, etc.)
  // Show "Alumni" if course ended, otherwise show year (e.g., "1st year", "2nd year")
  // Only show if NOT a working professional
  // Check education levels to determine status
  const getEducationLevels = () => {
    if (!educationArray || educationArray.length === 0) return [];
    return educationArray
      .map((edu: any) => {
        const level = edu?.level || '';
        // Check for 10th, 12th patterns (case insensitive)
        if (typeof level === 'string') {
          const lowerLevel = level.toLowerCase().trim();
          // Check for 10th (but not 12th which also contains "10")
          if (lowerLevel === '10th' || lowerLevel === '10' || lowerLevel.includes('10th standard') || lowerLevel.includes('tenth')) {
            return '10th';
          }
          // Check for 12th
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
  // Check if no education data exists (no entries or all entries are empty)
  const hasNoEducation = educationArray.length === 0 || 
    (educationArray.length > 0 && !collegeName && !courseName && !currentEducation?.level && !currentEducation?.schoolInstituteCollege);
  
  const semesterValue = currentEducation?.semester || currentEducation?.year || '';
  const getDurationDisplay = (): string => {
    if (hasWorkExperience) return ''; // Don't show duration if working professional
    
    // Check for no education data - show "NA"
    if (hasNoEducation) {
      return 'NA';
    }
    
    // Check for only 10th (must be the only education entry)
    if (hasOnly10th) {
      return '10th Pass';
    }
    
    // Check for only 12th (must be the only education entry)
    if (hasOnly12th) {
      return '12th Pass';
    }
    
    // Show "Alumni" if course ended
    if (isAlumni) return 'Alumni';
    
    // Show year if semester info available
    if (semesterValue) {
      const numMatch = semesterValue.toString().match(/(\d+)/);
      if (numMatch) {
        const semesterNum = parseInt(numMatch[1]);
        const yearNum = Math.ceil(semesterNum / 2); // 2 semesters per year
        const suffix = yearNum === 1 ? 'st' : yearNum === 2 ? 'nd' : yearNum === 3 ? 'rd' : 'th';
        return `${yearNum}${suffix} year`; // Lowercase "year" as requested
      }
    }
    
    return '';
  };
  const displayDuration = getDurationDisplay();
  
  // Build education text (alumni status is now shown next to name, not here)
  const hasEducation = courseName || collegeName;
  let educationDisplayText = '';
  if (!hasWorkExperience && hasEducation) {
    // Only show education info if user is not a working professional
    if (courseName && collegeName) {
      educationDisplayText = `${courseName} from ${collegeName}`;
    } else {
      educationDisplayText = courseName || collegeName || '';
    }
  }
  
  // Build work experience text for working professionals
  let workExperienceText = '';
  if (hasWorkExperience) {
    if (designation && companyName) {
      workExperienceText = `${designation} at ${companyName}`;
    } else {
      workExperienceText = designation || companyName || '';
    }
  }

  // Determine if freelancer (check userStatus or professionalSkills) - check multiple locations
  const userStatus = studentProfile?.userStatus || 
                    userData?.userStatus || 
                    userData?.profile?.studentProfile?.userStatus;
  const isFreelancer = userStatus === 'WORKING_PROFESSIONAL' || 
                       (professionalSkills && professionalSkills.length > 0) ||
                       false;

  // Get freelancing skills (professionalSkills or technicalSkills) - check multiple locations
  const professionalSkills = studentProfile?.professionalSkills || 
                             userData?.professionalSkills || 
                             userData?.profile?.studentProfile?.professionalSkills || 
                             [];
  const technicalSkillsForFreelancing = studentProfile?.technicalSkills || 
                                       userData?.technicalSkills || 
                                       userData?.profile?.studentProfile?.technicalSkills || 
                                       [];
  const freelancingSkills = professionalSkills.length > 0
    ? professionalSkills
    : technicalSkillsForFreelancing;

  // Get interests - check multiple locations
  const interests = studentProfile?.interestHobbies || 
                   studentProfile?.interests || 
                   userData?.interests || 
                   userData?.interestHobbies || 
                   userData?.profile?.studentProfile?.interestHobbies || 
                   [];

  // Get general skills (technical + soft) - check multiple locations
  const technicalSkills = studentProfile?.technicalSkills || 
                         userData?.technicalSkills || 
                         userData?.profile?.studentProfile?.technicalSkills || 
                         [];
  const softSkills = studentProfile?.softSkills || 
                    userData?.softSkills || 
                    userData?.profile?.studentProfile?.softSkills || 
                    [];
  const generalSkills = [...technicalSkills, ...softSkills];

  return (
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
        
        {/* Self Intro below Education/Experience - check multiple locations */}
        {(studentProfile?.selfIntro || userData?.selfIntro || userData?.profile?.studentProfile?.selfIntro) && 
         (studentProfile?.selfIntro || userData?.selfIntro || userData?.profile?.studentProfile?.selfIntro || '').trim() ? (
          <Text style={styles.selfIntroText}>
            {(studentProfile?.selfIntro || userData?.selfIntro || userData?.profile?.studentProfile?.selfIntro || '').trim()}
          </Text>
        ) : null}
      </View>

      {/* Sections Container with White Background */}
      <View style={styles.sectionsContainer}>
        {/* For Freelancing Section */}
        {freelancingSkills.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>For Freelancing</Text>
            <Text style={styles.sectionContent}>
              {freelancingSkills.join(', ')}
            </Text>
          </View>
        )}

        {/* Interest Section */}
        {interests.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Interest:</Text>
            <Text style={styles.sectionContent}>
              {interests.join(', ')}
            </Text>
          </View>
        )}

        {/* Skills Section - Always show */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Skills:</Text>
          {generalSkills.length > 0 ? (
            <Text style={styles.sectionContent}>
              {generalSkills.join(', ')}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Action Button */}
      <View style={styles.buttonContainer}>
        {connectionStatus === 'connected' && onChat ? (
          <Button
            title="Chat"
            onPress={onChat}
            variant="primary"
            style={styles.actionButton}
          />
        ) : connectionStatus === 'pending_sent' ? (
          <View style={styles.pendingButton}>
            <Text style={styles.pendingButtonText}>Invitation Sent</Text>
          </View>
        ) : connectionStatus === 'pending_received' && onAccept && onDecline ? (
          <View style={styles.actionButtonsRow}>
            <Button
              title="Accept"
              onPress={onAccept}
              variant="success"
              size="small"
              style={styles.acceptButton}
            />
            <Button
              title="Decline"
              onPress={onDecline}
              variant="outline"
              size="small"
              style={styles.declineButton}
            />
          </View>
        ) : (
          <Button
            title={isConnecting ? 'Connecting...' : 'Connect'}
            onPress={onConnect}
            disabled={isConnecting}
            loading={isConnecting}
            variant="primary"
            style={styles.actionButton}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  buttonContainer: {
    marginTop: spacing.lg,
  },
  actionButton: {
    borderRadius: 8,
    backgroundColor: 'transparent',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  acceptButton: {
    flex: 1,
  },
  declineButton: {
    flex: 1,
  },
  pendingButton: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 8,
    backgroundColor: colors.gray200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingButtonText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.semiBold,
  },
});
