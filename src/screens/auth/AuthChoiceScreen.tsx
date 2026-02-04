import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from '@expo-google-fonts/montserrat';
import { otpApiClient } from '../../services/api/client';
import Text from '../../components/ui/Text';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';

export default function AuthChoiceScreen({ navigation }: any) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });

  const handleGetStarted = async () => {
    if (!phoneNumber.trim()) {
      Alert.alert('Error', 'Please enter your phone number');
      return;
    }

    // Phone validation - accept 10 digits, 12 digits (with 91), or +91 format
    const cleanedPhone = phoneNumber.trim().replace(/[^0-9+]/g, '');

    // Validate formats:
    // 1. 9876543210 (10 digits)
    // 2. 919876543210 (12 digits with country code)
    // 3. +919876543210 (with + prefix)
    const isValidFormat =
      cleanedPhone.length === 10 || // 10 digits
      cleanedPhone.length === 12 && cleanedPhone.startsWith('91') || // 12 digits starting with 91
      cleanedPhone.length === 13 && cleanedPhone.startsWith('+91'); // 13 chars with +91

    if (!isValidFormat) {
      Alert.alert('Error', 'Please enter a valid phone number:\n• 10 digits (9876543210)\n• 12 digits with country code (919876543210)\n• With + prefix (+919876543210)');
      return;
    }

    // Send phone number as-is (backend will handle formatting)
    // Formats accepted: 9876543210, 919876543210, +919876543210
    const phoneToSend = cleanedPhone;

    setIsLoading(true);
    try {
      if (__DEV__) {
        console.log('Sending OTP request:', {
          original: phoneNumber,
          cleaned: cleanedPhone,
          sending: phoneToSend,
          format: phoneToSend.length === 10 ? '10 digits' : phoneToSend.length === 12 ? '12 digits (91 prefix)' : '+91 format',
          apiKey: 'f46f0470-602a-45d8-b9b4-c9ccfb0b2201',
        });
      }

      // Endpoint: POST /api/v1/auth/send-otp
      // API key sent in LYFSET header (primary) or x-api-key header (fallback)
      const response = await otpApiClient.post('/auth/send-otp', {
        emailOrMobile: phoneToSend, // Format: 9876543210, 919876543210, or +919876543210
      });

      if (__DEV__) {
        const responseData = response.data?.data || response.data;
        console.log('OTP Send Response:', {
          status: response.status,
          statusText: response.statusText,
          data: response.data,
          success: response.data?.success || responseData?.success,
          message: response.data?.message || responseData?.message,
          debug: responseData?.debug,
          otp: responseData?.debug?.otp || responseData?.otp, // OTP for testing (if returned)
          smsError: responseData?.debug?.error,
        });

        // Show OTP in development if available (for testing)
        if (responseData?.debug?.otp || responseData?.otp) {
          console.log('🔑 OTP Generated (DEV ONLY):', responseData?.debug?.otp || responseData?.otp);
        }
      }

      // Check if OTP was actually sent successfully
      const isSuccess = response.data?.success || response.data?.data?.success;
      const responseMessage = response.data?.message || response.data?.data?.message || 'OTP sent successfully';
      const responseData = response.data?.data || response.data;

      // Check if SMS sending failed but OTP was generated
      const smsFailed = responseMessage.toLowerCase().includes('sending may have failed') ||
        responseMessage.toLowerCase().includes('sending failed') ||
        responseData?.debug?.error;

      if (!isSuccess && !smsFailed && responseMessage.includes('failed')) {
        throw new Error(responseMessage || 'Failed to send OTP');
      }

      // Show appropriate message based on SMS status
      if (smsFailed) {
        // OTP was generated but SMS failed - still allow verification
        Alert.alert(
          'OTP Generated',
          `OTP has been generated but SMS sending failed. The OTP is available for verification. Please check your SMS or contact support if you don't receive it.`,
          [
            {
              text: 'Continue',
              onPress: () => {
                // Navigate to OTP screen anyway (OTP exists in Redis)
                navigation.navigate('Otp', {
                  emailOrMobile: phoneToSend,
                });
              }
            }
          ]
        );
      } else {
        // Success - SMS sent
        Alert.alert(
          'OTP Sent',
          `OTP has been sent to ${phoneToSend}. Please check your SMS.`,
          [
            {
              text: 'OK',
              onPress: () => {
                // Navigate to OTP screen
                navigation.navigate('Otp', {
                  emailOrMobile: phoneToSend,
                });
              }
            }
          ]
        );
      }
    } catch (error: any) {
      if (__DEV__) {
        console.error('OTP Send Error Details:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
          statusText: error.response?.statusText,
          request: {
            url: error.config?.url,
            method: error.config?.method,
            baseURL: error.config?.baseURL,
            headers: {
              'Content-Type': error.config?.headers?.['Content-Type'],
              'LYFSET': error.config?.headers?.['LYFSET'] ? 'SET' : 'NOT SET',
            },
            data: error.config?.data,
          },
          networkError: error.networkError,
          setupError: error.setupError,
        });
      }

      let errorMessage = 'Failed to send OTP. Please try again.';

      if (error.networkError || error.setupError) {
        errorMessage = error.userMessage || 'Network error: Please check your internet connection and try again.';
      } else if (error.response?.data) {
        const errorData = error.response.data;
        errorMessage = errorData.message ||
          errorData.data?.message ||
          errorData.error?.message ||
          errorData.error ||
          `Server error (${error.response.status}): ${error.response.statusText}`;
      } else if (error.message) {
        errorMessage = error.message;
      }

      Alert.alert(
        'Error',
        errorMessage,
        [
          {
            text: 'Retry',
            onPress: () => handleGetStarted(),
            style: 'default',
          },
          {
            text: 'OK',
            style: 'cancel',
          },
        ]
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Don't block on fonts - render immediately with system font fallback
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content}>
            {/* Logo Section */}
            <View style={styles.logoSection}>
              <Image
                source={require('../../../assets/app_icon.jpeg')}
                style={styles.logoImage}
                resizeMode="contain"
              />
              <Text style={styles.tagline}>
                Your Career Journey Starts Here
              </Text>
            </View>

            {/* Input Section */}
            <View style={styles.inputSection}>
              <Input
                label="Phone Number"
                placeholder="9876543210 or +919876543210"
                value={phoneNumber}
                onChangeText={(text) => {
                  // Only allow digits and + at the start
                  const cleaned = text.replace(/[^0-9+]/g, '');
                  // Limit to 13 characters (+91 + 10 digits)
                  // Allow: 10 digits, 12 digits (91 prefix), or 13 chars (+91 prefix)
                  if (cleaned.length <= 13) {
                    setPhoneNumber(cleaned);
                  }
                }}
                autoCapitalize="none"
                keyboardType="phone-pad"
                editable={!isLoading}
                leftIcon={<Ionicons name="call-outline" size={20} color={colors.textTertiary} />}
              />
            </View>

            {/* Action Button */}
            <View style={styles.buttonSection}>
              <Button
                title="Get Started"
                onPress={handleGetStarted}
                loading={isLoading}
                disabled={isLoading || !phoneNumber.trim()}
                variant="primary"
                style={styles.button}
              />
            </View>

            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>
                By continuing, you agree to our Terms & Conditions and Cookies Policy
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
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing['3xl'],
    paddingBottom: spacing.xl,
  },
  scrollContent: {
    flexGrow: 1,
  },
  logoSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing['3xl'],
    marginBottom: spacing['2xl'],
  },
  inputSection: {
    width: '100%',
    marginBottom: spacing.lg,
  },
  logoImage: {
    width: 280,
    height: 120,
    marginBottom: spacing.lg,
  },
  tagline: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginHorizontal: spacing.base,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  buttonSection: {
    gap: spacing.md,
    width: '100%',
    marginBottom: spacing.lg,
  },
  button: {
    width: '100%',
  },
  footer: {
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  footerText: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 12,
    color: colors.textTertiary,
    textAlign: 'center',
    flexShrink: 1,
    flexWrap: 'wrap',
    paddingHorizontal: spacing.sm,
  },
});
