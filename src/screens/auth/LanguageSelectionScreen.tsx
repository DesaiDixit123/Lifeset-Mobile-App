import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Button from '../../components/ui/Button';
import Text from '../../components/ui/Text';
import Card from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';

type Language = 'english' | 'hindi';

export default function LanguageSelectionScreen({ navigation }: any) {
  const [selectedLanguage, setSelectedLanguage] = useState<Language | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleContinue = async () => {
    // Prevent multiple submissions
    if (isLoading) {
      return;
    }

    if (!selectedLanguage) {
      return;
    }

    setIsLoading(true);
    try {
      // Store selected language in AsyncStorage with timeout
      const savePromise = AsyncStorage.setItem('selectedLanguage', selectedLanguage);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Storage timeout')), 5000)
      );
      
      await Promise.race([savePromise, timeoutPromise]);
      
      // Navigate to appropriate onboarding screen with error handling
      try {
        if (selectedLanguage === 'hindi') {
          navigation.replace('OnboardingHindi');
        } else {
          navigation.replace('Onboarding');
        }
      } catch (navError: any) {
        console.error('Navigation error:', navError);
        // Fallback: try navigate instead of replace
        try {
          if (selectedLanguage === 'hindi') {
            navigation.navigate('OnboardingHindi');
          } else {
            navigation.navigate('Onboarding');
          }
        } catch (fallbackError) {
          console.error('Fallback navigation also failed:', fallbackError);
          // At this point, just reset loading state
          setIsLoading(false);
        }
      }
    } catch (error: any) {
      console.error('Error saving language:', error);
      // Show user-friendly error message
      Alert.alert(
        'Error',
        'Failed to save language preference. Please try again.',
        [{ text: 'OK' }]
      );
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle} color={colors.textPrimary}>
            Select Language
          </Text>
          <Text style={styles.headerSubtitle} color={colors.textSecondary}>
            Choose your preferred language
          </Text>
        </View>

        {/* Language Selection */}
        <Card style={styles.card}>
          <View style={styles.optionsContainer}>
            <TouchableOpacity
              style={[
                styles.optionButton,
                selectedLanguage === 'english' && styles.optionButtonSelected,
              ]}
              onPress={() => setSelectedLanguage('english')}
              activeOpacity={0.7}
            >
              <View style={styles.optionContent}>
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionTitle} color={colors.textPrimary}>
                    English
                  </Text>
                </View>
                {selectedLanguage === 'english' && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                )}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.optionButton,
                selectedLanguage === 'hindi' && styles.optionButtonSelected,
              ]}
              onPress={() => setSelectedLanguage('hindi')}
              activeOpacity={0.7}
            >
              <View style={styles.optionContent}>
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionTitle} color={colors.textPrimary}>
                    हिंदी (Hindi)
                  </Text>
                </View>
                {selectedLanguage === 'hindi' && (
                  <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                )}
              </View>
            </TouchableOpacity>
          </View>
        </Card>

        {/* Continue Button */}
        <View style={styles.buttonContainer}>
          <Button
            title="Continue"
            onPress={handleContinue}
            disabled={!selectedLanguage || isLoading}
            loading={isLoading}
            variant="primary"
            style={styles.continueButton}
          />
        </View>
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
    padding: layout.screenPadding,
    justifyContent: 'center',
  },
  header: {
    marginBottom: spacing['2xl'],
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
  optionsContainer: {
    gap: spacing.md,
  },
  optionButton: {
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.lg,
    backgroundColor: colors.surface,
  },
  optionButtonSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.gray50,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    ...typography.h4,
    fontSize: 18,
  },
  buttonContainer: {
    marginTop: spacing.base,
  },
  continueButton: {
    width: '100%',
  },
});




