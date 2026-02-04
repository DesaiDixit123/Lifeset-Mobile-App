import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import { globalApiClient } from '../services/api/client';
import { useAuthStore } from '../store/authStore';
import { checkProfileCompletion, ProfileCompletionCheck } from '../utils/profileCompletion';

/**
 * Hook to check profile completion before performing an action
 * Returns: { checkAndProceed, showModal, onClose, completionCheck, isLoading }
 */
export function useProfileCompletion() {
  const { user } = useAuthStore();
  const navigation = useNavigation<any>();
  const [showModal, setShowModal] = useState(false);
  
  // Fetch profile to check completion - try backend completion endpoint first, fallback to frontend check
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/profiles/me');
        const profileData = response.data.data || response.data;
        
        if (__DEV__) {
          console.log('📋 Profile data fetched for completion check:', {
            hasStudentProfile: !!profileData?.studentProfile,
            studentProfileKeys: profileData?.studentProfile ? Object.keys(profileData.studentProfile) : [],
          });
        }
        
        return profileData;
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching profile for completion check:', error);
        }
        return null;
      }
    },
    enabled: !!user?.id,
    retry: 1,
    staleTime: 0, // Always fetch fresh data for completion check
  });
  
  // Try to get completion status from backend endpoint
  const { data: backendCompletion, isLoading: completionLoading } = useQuery({
    queryKey: ['profile-completion', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/profiles/me/completion');
        const completionData = response.data.data || response.data;
        
        if (__DEV__) {
          console.log('🔍 Backend completion response:', JSON.stringify(completionData, null, 2));
        }
        
        return completionData;
      } catch (error: any) {
        if (__DEV__) {
          console.warn('Backend completion endpoint not available, using frontend check:', error);
        }
        return null;
      }
    },
    enabled: !!user?.id,
    retry: 1,
    staleTime: 0,
  });
  
  // Always use frontend check for now (backend might have incorrect logic)
  // Use frontend check which has the latest validation logic
  const frontendCheck = profile ? checkProfileCompletion(profile) : null;
  
  // Use backend completion if available, but log both for comparison
  const backendCheck = backendCompletion && backendCompletion.isComplete !== undefined
    ? {
        isComplete: backendCompletion.isComplete === true,
        missingFields: {
          personalInfo: backendCompletion.missingFields?.personalInfo === true,
          address: backendCompletion.missingFields?.address === true,
          education: backendCompletion.missingFields?.education === true,
        },
      }
    : null;
  
  // Prioritize frontend check (it has the latest fixes)
  const completionCheck: ProfileCompletionCheck = frontendCheck || backendCheck || 
    { isComplete: false, missingFields: { personalInfo: true, address: true, education: true } };
  
  const isLoading = profileLoading || completionLoading;
  
  if (__DEV__) {
    console.log('🔍 Completion check comparison:', {
      frontendCheck,
      backendCheck,
      finalCheck: completionCheck,
      hasProfile: !!profile,
      profileKeys: profile ? Object.keys(profile) : [],
      studentProfileKeys: profile?.studentProfile ? Object.keys(profile.studentProfile) : [],
    });
    console.log('🔍 Final completion check result:', {
      isComplete: completionCheck.isComplete,
      missingFields: completionCheck.missingFields,
      hasProfile: !!profile,
      profileKeys: profile ? Object.keys(profile) : [],
    });
  }
  
  /**
   * Check if profile is complete, and either proceed with action or show modal
   * @param proceedCallback - Callback to execute if profile is complete
   */
  const checkAndProceed = (proceedCallback: () => void) => {
    if (completionCheck.isComplete) {
      proceedCallback();
    } else {
      setShowModal(true);
    }
  };
  
  const handleCompleteProfile = () => {
    setShowModal(false);
    navigation.navigate('ProfileWizard', { section: 'personal-info' });
  };
  
  return {
    checkAndProceed,
    showModal,
    onClose: () => setShowModal(false),
    onCompleteProfile: handleCompleteProfile,
    completionCheck,
    isLoading,
  };
}
