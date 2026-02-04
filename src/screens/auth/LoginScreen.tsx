import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from '@expo-google-fonts/montserrat';
import { useAuthStore } from '../../store/authStore';
import { globalApiClient, otpApiClient } from '../../services/api/client';
import Input from '../../components/ui/Input';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';

export default function LoginScreen({ navigation }: any) {
  const [emailOrMobile, setEmailOrMobile] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { setAuth } = useAuthStore();
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });

  const handleLogin = async () => {
    if (!emailOrMobile || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setIsLoading(true);
    try {
      const response = await globalApiClient.post('/auth/login', {
        emailOrMobile,
        password,
      });

      // Handle response format: { success: true, isNewUser: true, data: { user, accessToken, refreshToken, isNewUser: true } }
      const responseData = response.data.data || response.data;
      const user = responseData.user || response.data.user;
      const accessToken = responseData.accessToken || response.data.accessToken || responseData.token || response.data.token;
      const refreshToken = responseData.refreshToken || response.data.refreshToken;

      // Extract isNewUser flag from both root level and data level
      // Backend returns isNewUser/userCreated at both levels with the same value
      // Detection logic: userCreated=true → isNewUser=true (always)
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
      const isNewUser =
        rootUserCreated === true ||                    // If userCreated = true → isNewUser = true (always)
        dataUserCreated === true ||                    // Check data level too
        rootIsNewUser === true ||                      // Root level isNewUser flag
        dataIsNewUser === true ||                      // Data level isNewUser flag
        rootNewUser === true ||                        // Root level newUser flag
        dataNewUser === true;                          // Data level newUser flag

      let detectionReason = 'Not detected as new user';
      if (rootUserCreated === true || dataUserCreated === true) {
        detectionReason = 'userCreated flag is true';
      } else if (rootIsNewUser === true || dataIsNewUser === true) {
        detectionReason = 'isNewUser flag is true';
      } else if (rootNewUser === true || dataNewUser === true) {
        detectionReason = 'newUser flag is true';
      }

      if (__DEV__) {
        console.log('=== Login Response ===');
        console.log('Full Response:', JSON.stringify(response.data, null, 2));
        console.log('New User Detection:', {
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
          finalIsNewUser: isNewUser,
          detectionReason,
        });
        console.log('Will navigate to:', isNewUser ? 'LanguageAndStatusScreen' : 'Main/Dashboard');
      }

      if (!user || !accessToken) {
        throw new Error('Invalid response format from server');
      }

      await setAuth(user, accessToken, refreshToken);

      // Navigate based on isNewUser flag
      if (isNewUser === true) {
        // NEW USER: Navigate to LanguageAndStatusScreen for onboarding
        if (__DEV__) {
          console.log('✅ NEW USER DETECTED - Reason:', detectionReason);
          console.log('✅ Navigating to LanguageAndStatusScreen');
        }
        navigation.replace('LanguageAndStatus');
      } else {
        // EXISTING USER: Navigate to Main/Dashboard
        if (__DEV__) {
          console.log('✅ EXISTING USER DETECTED - Navigating to Main/Dashboard');
        }
        navigation.replace('Main');
      }
    } catch (error: any) {
      // Enhanced error handling with better diagnostics
      let errorMessage = 'Login failed. Please try again.';

      // Check for network errors
      const isNetworkError = !error.response && error.request;
      const isTimeoutError = error.code === 'ECONNABORTED' || error.message?.includes('timeout');

      if (isNetworkError || isTimeoutError) {
        // Network error - provide more helpful message
        errorMessage = error.userMessage ||
          'Network error: Unable to connect to server.\n\n' +
          'Please check:\n' +
          '• Your internet connection\n' +
          '• Try switching between WiFi and Mobile Data\n' +
          '• The server may be temporarily unavailable';

        // Log detailed diagnostics
        console.error('[Login] Network Error Details:', {
          hasResponse: !!error.response,
          hasRequest: !!error.request,
          code: error.code,
          message: error.message,
          timeout: isTimeoutError,
          apiUrl: globalApiClient.defaults.baseURL,
        });
      } else if (error.response) {
        // Server responded with an error
        errorMessage =
          error.response?.data?.error?.message ||
          error.response?.data?.message ||
          error.message ||
          'Invalid credentials. Please try again.';
      } else {
        // Other error
        errorMessage = error.message || 'An unexpected error occurred. Please try again.';
      }

      Alert.alert('Login Failed', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Don't block on fonts - render immediately with system font fallback
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.subtitle} numberOfLines={1}>Welcome back!</Text>
            <Text style={styles.description}>Sign in to continue your journey</Text>
          </View>

          <View style={styles.form}>
            <Input
              label="Email or Mobile"
              placeholder="Enter your email or mobile"
              value={emailOrMobile}
              onChangeText={setEmailOrMobile}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!isLoading}
              leftIcon={<Ionicons name="mail-outline" size={20} color={colors.textTertiary} />}
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              editable={!isLoading}
              leftIcon={<Ionicons name="lock-closed-outline" size={20} color={colors.textTertiary} />}
            />

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={isLoading}
              disabled={isLoading}
              variant="primary"
              style={styles.button}
            />

            <View style={styles.dividerContainer}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.divider} />
            </View>

            <Button
              title="Sign In with OTP"
              onPress={async () => {
                if (!emailOrMobile) {
                  Alert.alert('Error', 'Please enter your email or mobile number first');
                  return;
                }

                setIsLoading(true);
                // Send OTP first
                try {
                  const response = await otpApiClient.post('/auth/send-otp', {
                    emailOrMobile,
                  });

                  if (__DEV__) {
                    console.log('Send OTP Response:', response.data);
                  }

                  navigation.navigate('Otp', { emailOrMobile });
                } catch (error: any) {
                  if (__DEV__) {
                    console.error('Send OTP Error:', error.response?.data || error.message);
                  }
                  Alert.alert(
                    'Error',
                    error.response?.data?.message || error.userMessage || 'Failed to send OTP. Please try again.'
                  );
                } finally {
                  setIsLoading(false);
                }
              }}
              loading={isLoading}
              disabled={isLoading || !emailOrMobile}
              variant="outline"
              style={styles.button}
            />

            <View style={styles.linkContainer}>
              <Text style={styles.linkText}>
                Don't have an account?{' '}
                <Text style={styles.linkTextBold} onPress={() => navigation.navigate('Register')}>
                  Sign Up
                </Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing['3xl'],
    paddingBottom: spacing.xl,
  },
  header: {
    marginBottom: spacing['3xl'],
    alignItems: 'center',
  },
  logo: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 36,
    color: colors.textPrimary,
    marginBottom: spacing.lg,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 24,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  description: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    flexShrink: 1,
    flexWrap: 'wrap',
    paddingHorizontal: spacing.xs,
  },
  form: {
    flex: 1,
  },
  button: {
    marginTop: spacing.lg,
    width: '100%',
  },
  linkContainer: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  linkText: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    color: colors.textSecondary,
    flexShrink: 1,
    flexWrap: 'wrap',
    textAlign: 'center',
  },
  linkTextBold: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '600',
    flexShrink: 1,
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.lg,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    color: colors.textTertiary,
    marginHorizontal: spacing.md,
  },
});
