import React, { useState, useEffect } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { otpApiClient, resetApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Button from '../../components/ui/Button';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';

export default function OtpScreen({ navigation, route }: any) {
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [isAutoVerifying, setIsAutoVerifying] = useState(false);
  const emailOrMobile = route?.params?.emailOrMobile || '';
  const { setAuth } = useAuthStore();

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => {
        setResendCooldown(resendCooldown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleVerify = async (otpToVerify?: string) => {
    const otpValue = otpToVerify || otp;

    if (otpValue.length !== 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit OTP');
      return;
    }

    if (isLoading || isAutoVerifying) {
      return;
    }

    setIsLoading(true);
    setIsAutoVerifying(true);

    try {
      const response = await otpApiClient.post('/auth/verify-otp', {
        emailOrMobile,
        otp: otpValue,
      });

      if (__DEV__) {
        console.log('OTP Verification Response:', {
          status: response.status,
          hasData: !!response.data,
          dataKeys: response.data ? Object.keys(response.data) : [],
        });
      }

      // Handle response format: 
      // { success: true, data: { success: true, isNewUser: true, data: { user, accessToken, refreshToken, ... } } }
      // The actual user and tokens are nested at response.data.data.data
      const responseData = response.data.data || response.data;
      const innerData = responseData.data || responseData; // Get the innermost data object
      const finalUser = innerData.user || responseData.user || response.data.user;
      const finalAccessToken = innerData.accessToken || responseData.accessToken || innerData.token || responseData.token || response.data.accessToken || response.data.token;
      const finalRefreshToken = innerData.refreshToken || responseData.refreshToken || response.data.refreshToken;

      // Extract backend new user detection flags
      // Backend now returns isNewUser/userCreated flags at both root and data levels
      // Response structure: { isNewUser: true, userCreated: true, data: { isNewUser: true, userCreated: true, user, accessToken, ... } }
      // Detection logic per backend: userCreated=true → isNewUser=true (always)
      // Only use explicit flags (userCreated, isNewUser, newUser) - do NOT use profileSetupComplete
      const rootIsNewUser = response.data?.isNewUser === true;
      const rootUserCreated = response.data?.userCreated === true;
      const rootNewUser = response.data?.newUser === true;
      const rootProfileSetupComplete = response.data?.profileSetupComplete;

      const dataIsNewUser = response.data?.data?.isNewUser === true;
      const dataUserCreated = response.data?.data?.userCreated === true;
      const dataNewUser = response.data?.data?.newUser === true;
      const dataProfileSetupComplete = response.data?.data?.profileSetupComplete;

      // Check explicit flags only - these are the definitive indicators from backend
      // Only use explicit flags: userCreated, isNewUser, newUser
      // DO NOT use profileSetupComplete as it can be false for existing users too
      const isNewUserFromBackend =
        rootUserCreated === true ||                    // If userCreated = true → isNewUser = true (always)
        dataUserCreated === true ||                    // Check data level too
        rootIsNewUser === true ||                      // Root level isNewUser flag
        dataIsNewUser === true ||                      // Data level isNewUser flag
        rootNewUser === true ||                        // Root level newUser flag
        dataNewUser === true;                          // Data level newUser flag

      // Determine reason for logging
      let detectionReason = 'Not detected as new user';
      if (rootUserCreated === true || dataUserCreated === true) {
        detectionReason = 'userCreated flag is true';
      } else if (rootIsNewUser === true || dataIsNewUser === true) {
        detectionReason = 'isNewUser flag is true';
      } else if (rootNewUser === true || dataNewUser === true) {
        detectionReason = 'newUser flag is true';
      }

      // Reset any API client locks (like isRefreshing) BEFORE navigating
      // this ensures Dashboard API calls don't hang if a previous refresh failed
      resetApiClient();

      // Log extracted data including backend flags
      if (__DEV__) {
        console.log('=== New User Detection from Backend ===');
        console.log('Full Response:', JSON.stringify(response.data, null, 2));
        console.log('Response structure:', {
          rootLevel: {
            isNewUser: response.data?.isNewUser,
            userCreated: response.data?.userCreated,
            newUser: response.data?.newUser,
            profileSetupComplete: response.data?.profileSetupComplete,
          },
          dataLevel: {
            isNewUser: response.data?.data?.isNewUser,
            userCreated: response.data?.data?.userCreated,
            newUser: response.data?.data?.newUser,
            profileSetupComplete: response.data?.data?.profileSetupComplete,
          },
          extractedFlags: {
            rootIsNewUser,
            rootUserCreated,
            rootNewUser,
            rootProfileSetupComplete,
            dataIsNewUser,
            dataUserCreated,
            dataNewUser,
            dataProfileSetupComplete,
          },
          finalIsNewUser: isNewUserFromBackend,
          detectionReason,
        });
        console.log('Extracted from response:', {
          hasUser: !!finalUser,
          hasAccessToken: !!finalAccessToken,
          hasRefreshToken: !!finalRefreshToken,
          userKeys: finalUser ? Object.keys(finalUser) : [],
          responseDataKeys: responseData ? Object.keys(responseData) : [],
          innerDataKeys: innerData ? Object.keys(innerData) : [],
          userFromInnerData: !!innerData?.user,
          tokenFromInnerData: !!innerData?.accessToken,
        });
      }

      if (finalUser && finalAccessToken) {
        // ===== NEW USER DETECTION USING BACKEND RESPONSE =====
        // CRITICAL FIX: Check isNewUser BEFORE calling setAuth
        // When setAuth sets isAuthenticated=true, AppNavigator switches from AuthNavigator to MainNavigator
        // This makes LanguageAndStatus screen (in AuthNavigator) inaccessible
        // Solution: For new users, store tokens manually but DON'T call setAuth

        if (__DEV__) {
          console.log('=== Final New User Detection Decision ===');
          console.log('isNewUser flag:', isNewUserFromBackend);
          console.log('Detection reason:', detectionReason);
          console.log('Will navigate to:', isNewUserFromBackend ? 'LanguageAndStatusScreen' : 'Main/Dashboard');
        }

        if (isNewUserFromBackend === true) {
          // NEW USER: Store tokens and update memory state immediately
          // This ensures follow-up API calls have the Authorization header
          const { setTokens } = useAuthStore.getState();
          await setTokens(finalAccessToken, finalRefreshToken || undefined);

          // Also set user manually since setAuth is not called for new users
          await AsyncStorage.setItem('user', JSON.stringify(finalUser));
          useAuthStore.setState({ user: finalUser });

          // Verify tokens were stored
          const verifyToken = await AsyncStorage.getItem('token');
          const verifyUser = await AsyncStorage.getItem('user');
          const verifyRefreshToken = await AsyncStorage.getItem('refreshToken');

          if (__DEV__) {
            console.log('✅ NEW USER DETECTED - Reason:', detectionReason);
            console.log('✅ Storing tokens but keeping isAuthenticated=false (staying in AuthNavigator)');
            console.log('✅ Token storage verification:', {
              tokenStored: !!verifyToken,
              tokenLength: verifyToken?.length || 0,
              userStored: !!verifyUser,
              refreshTokenStored: !!verifyRefreshToken,
            });
            console.log('✅ Navigating to LanguageAndStatusScreen');
          }

          // Ensure tokens were stored before navigating
          if (!verifyToken || !verifyUser) {
            throw new Error('Failed to store authentication tokens');
          }

          // Small delay to ensure AsyncStorage write completes
          await new Promise(resolve => setTimeout(resolve, 200));

          // Navigate to LanguageAndStatusScreen (in AuthNavigator)
          navigation.replace('LanguageAndStatus');
        } else {
          // EXISTING USER: Set auth normally and AppNavigator will switch to MainNavigator
          await setAuth(finalUser, finalAccessToken, finalRefreshToken);

          if (__DEV__) {
            console.log('✅ EXISTING USER DETECTED - Setting auth and navigating directly to Home');
          }

          // Small delay to ensure state update completes and AppNavigator switches to MainNavigator
          await new Promise(resolve => setTimeout(resolve, 300));

          // Navigate directly to Home screen (Dashboard) via nested navigation structure
          // Structure: Main -> MainDrawer -> Home
          const { navigationRef } = require('../../navigation/navigationRef');
          const { CommonActions } = require('@react-navigation/native');
          if (navigationRef.current?.isReady()) {
            navigationRef.current.dispatch(
              CommonActions.reset({
                index: 0,
                routes: [
                  {
                    name: 'Main',
                    state: {
                      routes: [
                        {
                          name: 'MainDrawer',
                          state: {
                            routes: [{ name: 'Home' }],
                            index: 0,
                          },
                        },
                      ],
                      index: 0,
                    },
                  },
                ],
              })
            );
          }
        }
      } else {
        // OTP verified but no user/token returned
        // Log the issue for debugging
        if (__DEV__) {
          console.error('OTP verified but no user/token returned:', {
            responseData,
            responseDataKeys: responseData ? Object.keys(responseData) : [],
          });
        }
        Alert.alert('Error', 'Invalid response from server. Please try again.');
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error('OTP Verification Error:', {
          error,
          response: error.response?.data,
          status: error.response?.status,
          message: error.message,
        });
      }

      let errorMessage = 'OTP verification failed. Please try again.';

      if (error.response?.status === 400) {
        errorMessage = error.response?.data?.message || 'Invalid OTP. Please check and try again.';
      } else if (error.response?.status === 401) {
        errorMessage = 'OTP has expired. Please request a new one.';
      } else if (error.response?.status === 404) {
        errorMessage = 'OTP not found. Please request a new one.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }

      Alert.alert('Verification Failed', errorMessage);
    } finally {
      setIsLoading(false);
      setIsAutoVerifying(false);
    }
  };

  /**
   * Helper to reset any global API client locks (like isRefreshing)
   * if we're manually performing a successful login via OTP
   */
  const resetApiClientLocks = () => {
    try {
      // We'll expose a reset function in client.ts if needed, 
      // but for now let's just make sure we're not stuck.
    } catch (e) {
      console.error('Failed to reset API locks:', e);
    }
  };

  const handleResendOtp = async () => {
    if (isResending || resendCooldown > 0) {
      return;
    }

    setIsResending(true);

    try {
      await otpApiClient.post('/auth/resend-otp', {
        emailOrMobile,
      });

      Alert.alert('Success', 'OTP has been resent to your email/mobile');
      setResendCooldown(60);
    } catch (error: any) {
      if (__DEV__) {
        console.error('Resend OTP Error:', error.response?.data || error.message);
      }

      let errorMessage = 'Failed to resend OTP. Please try again.';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }

      Alert.alert('Error', errorMessage);
    } finally {
      setIsResending(false);
    }
  };

  // Auto-verify OTP when all 6 digits are entered
  useEffect(() => {
    if (otp.length === 6 && !isLoading && !isAutoVerifying) {
      handleVerify(otp);
    }
  }, [otp]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Enter OTP</Text>
            <Text style={styles.subtitle}>
              We've sent a 6-digit code to {emailOrMobile}
            </Text>
          </View>

          <View style={styles.otpContainer}>
            <TextInput
              style={styles.otpInput}
              value={otp}
              onChangeText={(text) => {
                // Only allow numeric input and limit to 6 digits
                const numericText = text.replace(/[^0-9]/g, '').slice(0, 6);
                setOtp(numericText);
              }}
              placeholder="000000"
              placeholderTextColor={colors.textTertiary}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
              editable={!isLoading && !isAutoVerifying}
            />
          </View>

          {isLoading || isAutoVerifying ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.loadingText}>
                {isAutoVerifying ? 'Verifying...' : 'Loading...'}
              </Text>
            </View>
          ) : (
            <Button
              title="Verify"
              onPress={() => handleVerify()}
              disabled={otp.length !== 6}
              style={styles.verifyButton}
            />
          )}

          <View style={styles.resendContainer}>
            {resendCooldown > 0 ? (
              <Text style={styles.resendText}>
                Resend OTP in {resendCooldown}s
              </Text>
            ) : (
              <TouchableOpacity
                onPress={handleResendOtp}
                disabled={isResending}
              >
                <Text style={styles.resendLink}>
                  {isResending ? 'Sending...' : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  backButton: {
    padding: spacing.xs,
  },
  content: {
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xl,
  },
  titleContainer: {
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  otpContainer: {
    marginBottom: spacing.xl,
  },
  otpInput: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    textAlign: 'center',
    letterSpacing: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
  },
  loadingText: {
    marginLeft: spacing.sm,
    ...typography.body,
    color: colors.textSecondary,
  },
  verifyButton: {
    marginBottom: spacing.lg,
  },
  resendContainer: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  resendText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  resendLink: {
    ...typography.bodyBold,
    color: colors.primary,
  },
});