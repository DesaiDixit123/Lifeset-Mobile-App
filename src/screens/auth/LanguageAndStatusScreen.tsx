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
import { CommonActions } from '@react-navigation/native';
import { navigationRef } from '../../navigation/navigationRef';
import { useAuthStore } from '../../store/authStore';
import { globalApiClient } from '../../services/api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Button from '../../components/ui/Button';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import Card from '../../components/ui/Card';

type UserStatus = 'school' | 'college' | 'working_professional';

export default function LanguageAndStatusScreen({ route }: any) {
  const { isAuthenticated, checkAuth, user, setAuth, token } = useAuthStore();
  const [selectedStatus, setSelectedStatus] = useState<UserStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);
  
  // Get route params (user data is already set via setAuth in OtpScreen)
  const routeParams = route?.params;

  // Check auth state on mount and ensure token is available
  useEffect(() => {
    const initializeAuth = async () => {
      // First, check if tokens exist in AsyncStorage (they should have been stored by OtpScreen)
      const storedToken = await AsyncStorage.getItem('token');
      const storedUser = await AsyncStorage.getItem('user');
      const storedRefreshToken = await AsyncStorage.getItem('refreshToken');
      
      // Get selected language from AsyncStorage
      const language = await AsyncStorage.getItem('selectedLanguage');
      setSelectedLanguage(language || 'english'); // Default to english if not found
      
      if (__DEV__) {
        console.log('LanguageAndStatusScreen - Initial token check:', {
          tokenFromStorage: !!storedToken,
          tokenLength: storedToken?.length || 0,
          userFromStorage: !!storedUser,
          refreshTokenFromStorage: !!storedRefreshToken,
          selectedLanguage: language,
        });
      }
      
      // Don't call checkAuth for new users - it might try to refresh tokens and fail
      // Instead, just verify tokens are available
      if (!storedToken || !storedUser) {
        if (__DEV__) {
          console.warn('⚠️ LanguageAndStatusScreen: Tokens not found in storage. User may need to re-authenticate.');
        }
      } else {
        if (__DEV__) {
          console.log('✅ LanguageAndStatusScreen: Tokens found in storage, ready for API calls');
        }
      }
      
      if (__DEV__) {
        console.log('LanguageAndStatusScreen initialized:', {
          tokenFromStore: !!token,
          tokenFromStorage: !!storedToken,
          isAuthenticated,
          selectedLanguage: language,
        });
      }
    };
    initializeAuth();
  }, []);

  // Note: Navigation to ProfileWizard is now handled in handleContinue after successful API call
  // This useEffect is removed to prevent automatic navigation conflicts

  const handleContinue = async () => {
    // Prevent multiple submissions
    if (isLoading) {
      return;
    }

    if (!selectedStatus) {
      Alert.alert('Error', 'Please select your current status');
      return;
    }

    setIsLoading(true);
    
    try {
      // Get language from AsyncStorage (should already be set from LanguageSelection screen)
      const language = selectedLanguage || await AsyncStorage.getItem('selectedLanguage') || 'english';
      
      if (!language) {
        Alert.alert('Error', 'Language not found. Please restart the app.');
        setIsLoading(false);
        return;
      }

      // Get token from AsyncStorage directly (tokens were stored by OtpScreen)
      const storedToken = await AsyncStorage.getItem('token');
      const authToken = storedToken || token;
      
      if (!authToken) {
        if (__DEV__) {
          console.error('No token available in LanguageAndStatusScreen:', {
            tokenFromStore: !!token,
            tokenFromStorage: !!storedToken,
            isAuthenticated,
          });
        }
        Alert.alert(
          'Authentication Required',
          'Please log in again to continue. You will be redirected to the login screen.',
          [
            {
              text: 'OK',
              onPress: () => {
                try {
                  // Navigate to auth choice screen
                  if (navigationRef.current?.isReady()) {
                    navigationRef.current.dispatch(
                      CommonActions.reset({
                        index: 0,
                        routes: [{ name: 'Auth' }],
                      })
                    );
                  }
                } catch (navError) {
                  console.error('Navigation error:', navError);
                }
              },
            },
          ]
        );
        setIsLoading(false);
        return;
      }

      // Add timeout to API calls (15 seconds max)
      const API_TIMEOUT = 15000;
      
      // Try the new preferences endpoint first (more appropriate for just preferences)
      let response;
      try {
        const preferencesPromise = globalApiClient.put('/profiles/me/preferences', {
          preferredLanguage: language,
          userStatus: selectedStatus,
        }, { timeout: API_TIMEOUT });
        
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout')), API_TIMEOUT)
        );
        
        response = await Promise.race([preferencesPromise, timeoutPromise]) as any;
        
        if (__DEV__) {
          console.log('Language and status saved via preferences endpoint:', response.data);
        }
      } catch (prefError: any) {
        // Fallback to student profile endpoint if preferences endpoint fails
        if (__DEV__) {
          console.log('Preferences endpoint failed, trying student profile endpoint:', prefError);
        }
        
        // Only fallback if it's not a 401 (unauthorized) error
        if (prefError.response?.status === 401) {
          throw prefError; // Re-throw 401 errors
        }
        
        // Don't fallback on timeout or network errors - just continue with local save
        if (prefError.message?.includes('timeout') || prefError.message?.includes('Network')) {
          if (__DEV__) {
            console.warn('Network/timeout error - continuing with local save only');
          }
          // Continue without throwing - we'll save locally and proceed
        } else {
          // Try fallback endpoint
          try {
            const studentPromise = globalApiClient.put('/profiles/student', {
              preferredLanguage: language,
              userStatus: selectedStatus,
            }, { timeout: API_TIMEOUT });
            
            const timeoutPromise = new Promise((_, reject) => 
              setTimeout(() => reject(new Error('Request timeout')), API_TIMEOUT)
            );
            
            response = await Promise.race([studentPromise, timeoutPromise]) as any;
            
            if (__DEV__) {
              console.log('Language and status saved via student profile endpoint:', response.data);
            }
          } catch (studentError: any) {
            // If both endpoints fail, log but continue - we'll save locally
            if (__DEV__) {
              console.warn('Both endpoints failed, continuing with local save:', studentError);
            }
          }
        }
      }

      // Mark language/status as completed in AsyncStorage (always save locally)
      await AsyncStorage.setItem('languageStatusCompleted', 'true');
      await AsyncStorage.setItem('selectedLanguage', language);
      await AsyncStorage.setItem('selectedStatus', selectedStatus);
      
      // Get tokens from storage (they should still be there from OtpScreen)
      // Reuse storedToken from above, just get user and refreshToken
      const storedUser = await AsyncStorage.getItem('user');
      const storedRefreshToken = await AsyncStorage.getItem('refreshToken');
      
      if (!storedToken || !storedUser) {
        throw new Error('Authentication tokens not found. Please log in again.');
      }
      
      // Parse user data with error handling
      let userData;
      try {
        userData = JSON.parse(storedUser);
      } catch (parseError) {
        console.error('Error parsing user data:', parseError);
        throw new Error('Invalid user data. Please log in again.');
      }
      
      // Now call setAuth to authenticate the user
      // This will set isAuthenticated=true and switch AppNavigator to MainNavigator
      setAuth(userData, storedToken, storedRefreshToken || undefined);
      
      if (__DEV__) {
        console.log('✅ User authenticated after language/status completion');
        console.log('✅ Navigating to ProfileWizard');
      }
      
      // Navigate immediately using reset with nested structure
      // This ensures instant navigation without any delays or loading screens
      try {
        if (navigationRef.current?.isReady()) {
          if (__DEV__) {
            console.log('Navigating to ProfileWizard after language/status completion');
          }
          
          // Use reset to navigate immediately to ProfileWizard
          // This bypasses any intermediate loading states
          navigationRef.current.dispatch(
            CommonActions.reset({
              index: 0,
              routes: [
                {
                  name: 'Main',
                  state: {
                    routes: [{ name: 'MainDrawer' }, { name: 'ProfileWizard' }],
                    index: 1,
                  },
                },
              ],
            })
          );
        } else {
          // Fallback: try simple navigate
          navigationRef.current?.navigate('Main', {
            screen: 'ProfileWizard',
          });
        }
      } catch (navError: any) {
        console.error('Navigation error:', navError);
        // Fallback: just navigate to Main
        try {
          navigationRef.current?.navigate('Main');
        } catch (fallbackError) {
          console.error('Fallback navigation also failed:', fallbackError);
        }
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error('Error saving language/status:', {
          error,
          response: error.response?.data,
          status: error.response?.status,
          message: error.message,
        });
      }
      
      let errorMessage = 'Failed to save preferences. Please try again.';
      
      // Handle 401 Unauthorized specifically
      if (error.response?.status === 401) {
        errorMessage = 'Your session has expired. Please log in again.';
        // Clear auth and redirect to login
        try {
          await AsyncStorage.removeItem('token');
          await AsyncStorage.removeItem('user');
          await checkAuth();
        } catch (clearError) {
          console.error('Error clearing auth:', clearError);
        }
        
        Alert.alert('Session Expired', errorMessage, [
          {
            text: 'OK',
            onPress: () => {
              try {
                if (navigationRef.current?.isReady()) {
                  navigationRef.current.dispatch(
                    CommonActions.reset({
                      index: 0,
                      routes: [{ name: 'Auth' }],
                    })
                  );
                }
              } catch (navError) {
                console.error('Navigation error in error handler:', navError);
              }
            },
          },
        ]);
        setIsLoading(false);
        return;
      }
      
      // Handle network/timeout errors more gracefully
      if (error.message?.includes('timeout') || error.message?.includes('Network')) {
        errorMessage = 'Network connection issue. Your preferences were saved locally. Please check your internet connection.';
        // Still try to proceed - data is saved locally
        try {
          const storedToken = await AsyncStorage.getItem('token');
          const storedUser = await AsyncStorage.getItem('user');
          const storedRefreshToken = await AsyncStorage.getItem('refreshToken');
          
          if (storedToken && storedUser) {
            const userData = JSON.parse(storedUser);
            await setAuth(userData, storedToken, storedRefreshToken || undefined);
            
            // Wait and navigate
            await new Promise(resolve => setTimeout(resolve, 500));
            if (navigationRef.current?.isReady()) {
              navigationRef.current.navigate('Main', {
                screen: 'ProfileWizard',
              });
            }
            setIsLoading(false);
            return;
          }
        } catch (proceedError) {
          console.error('Error proceeding after network error:', proceedError);
        }
      }
      
      // Handle other errors
      if (error.userMessage) {
        errorMessage = error.userMessage;
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.error?.message) {
        errorMessage = error.response.data.error.message;
      } else if (error.response?.data?.error) {
        errorMessage = typeof error.response.data.error === 'string' 
          ? error.response.data.error 
          : errorMessage;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert('Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView 
        style={styles.scrollView} 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle} color={colors.textPrimary}>
              Welcome to LifeSet!
            </Text>
            <Text style={styles.headerSubtitle} color={colors.textSecondary}>
              Let's personalize your experience
            </Text>
          </View>

          {/* User Status Selection */}
          <Card style={styles.card}>
            <Text style={styles.sectionTitle} color={colors.textPrimary}>
              What's Your Current Status?
            </Text>
            <Text style={styles.sectionDescription} color={colors.textSecondary}>
              Select the option that best describes you
            </Text>

            <View style={styles.optionsContainer}>
              {[
                { value: 'school' as UserStatus, label: 'Studying in School (10th, 11th or 12th)' },
                { value: 'college' as UserStatus, label: 'Studying in College (UG/PG/PhD)' },
                { value: 'working_professional' as UserStatus, label: 'Working professional or Other' },
              ].map((statusOption) => (
                <TouchableOpacity
                  key={statusOption.value}
                  style={[
                    styles.optionButton,
                    selectedStatus === statusOption.value && styles.optionButtonSelected,
                  ]}
                  onPress={() => setSelectedStatus(statusOption.value)}
                  activeOpacity={0.7}
                >
                  <View style={styles.optionContent}>
                    <View style={styles.radioContainer}>
                      <View
                        style={[
                          styles.radio,
                          selectedStatus === statusOption.value && styles.radioSelected,
                        ]}
                      >
                        {selectedStatus === statusOption.value && (
                          <View style={styles.radioInner} />
                        )}
                      </View>
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={styles.optionTitle} color={colors.textPrimary}>
                        {statusOption.label}
                      </Text>
                    </View>
                    {selectedStatus === statusOption.value && (
                      <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </Card>

          {/* Continue Button */}
          <View style={styles.buttonContainer}>
            <Button
              title="Continue"
              onPress={handleContinue}
              disabled={!selectedStatus || isLoading}
              loading={isLoading}
              variant="primary"
              style={styles.continueButton}
            />
          </View>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing['2xl'],
  },
  container: {
    flex: 1,
    padding: layout.screenPadding,
  },
  header: {
    marginBottom: spacing.xl,
    alignItems: 'center',
  },
  headerTitle: {
    ...typography.h2,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  headerSubtitle: {
    ...typography.body,
    textAlign: 'center',
  },
  card: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.h4,
    marginBottom: spacing.xs,
  },
  sectionDescription: {
    ...typography.caption,
    marginBottom: spacing.lg,
  },
  optionsContainer: {
    gap: spacing.md,
  },
  optionButton: {
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.base,
    backgroundColor: colors.surface,
  },
  optionButtonSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.gray50,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioContainer: {
    marginRight: spacing.md,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.gray400,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    ...typography.body,
    fontWeight: '500',
  },
  buttonContainer: {
    marginTop: spacing.base,
    paddingHorizontal: layout.screenPadding,
  },
  continueButton: {
    width: '100%',
  },
});

