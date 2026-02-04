import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';

export default function SettingsScreen({ navigation }: any) {
  const { logout, user } = useAuthStore();
  const queryClient = useQueryClient();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);

  // Load Expo push token on mount
  useEffect(() => {
    const loadPushToken = async () => {
      try {
        const { registerForPush } = await import('../../services/push');
        const token = await registerForPush();
        setExpoPushToken(token);
      } catch (error) {
        console.warn('[Settings] Failed to load Expo push token:', error);
      }
    };
    loadPushToken();
  }, []);

  // Handle push notifications toggle
  const handlePushNotificationsToggle = async (value: boolean) => {
    setPushNotifications(value);
    
    if (value) {
      // Try to enable push notifications using Expo
      try {
        const { registerForPush, requestNotificationPermissions } = await import('../../services/push');
        const granted = await requestNotificationPermissions();
        if (granted) {
          // Register for push and get token
          const token = await registerForPush();
          setExpoPushToken(token);
        } else {
          // Silently fail - don't show error dialog
          console.warn('[Settings] Push notifications permission not granted');
        }
      } catch (error: any) {
        // Silently handle errors - don't show error dialog
        console.warn('[Settings] Failed to enable push notifications:', error?.message || 'Unknown error');
      }
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            navigation.replace('Auth');
          },
        },
      ]
    );
  };

  const handleClearCache = () => {
    Alert.alert(
      'Clear Cache',
      'This will clear all cached data. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              // Clear all AsyncStorage except auth tokens
              const keys = await AsyncStorage.getAllKeys();
              const keysToKeep = ['token', 'user'];
              const keysToRemove = keys.filter((key) => !keysToKeep.includes(key));
              await AsyncStorage.multiRemove(keysToRemove);
              Alert.alert('Success', 'Cache cleared successfully');
            } catch (error) {
              Alert.alert('Error', 'Failed to clear cache');
            }
          },
        },
      ]
    );
  };

  const [selectedLanguage, setSelectedLanguage] = useState<'english' | 'hindi'>('english');
  const [isSavingLanguage, setIsSavingLanguage] = useState(false);

  // Load language preference on mount
  useEffect(() => {
    const loadLanguagePreference = async () => {
      try {
        const storedLanguage = await AsyncStorage.getItem('selectedLanguage');
        const rawLanguage = storedLanguage || 
                           user?.studentProfile?.preferredLanguage || 
                           user?.preferredLanguage || 
                           'english';
        // Normalize to lowercase
        const normalizedLanguage = rawLanguage.toLowerCase();
        if (normalizedLanguage === 'hindi' || normalizedLanguage === 'english') {
          setSelectedLanguage(normalizedLanguage as 'english' | 'hindi');
        }
      } catch (error) {
        if (__DEV__) {
          console.error('Error loading language preference:', error);
        }
      }
    };
    loadLanguagePreference();
  }, [user]);

  const handleLanguageChange = async (language: 'english' | 'hindi') => {
    if (isSavingLanguage || selectedLanguage === language) {
      return; // Prevent duplicate saves
    }
    
    setIsSavingLanguage(true);
    try {
      // Save to AsyncStorage immediately
      await AsyncStorage.setItem('selectedLanguage', language);
      setSelectedLanguage(language);
      
      // Save to backend
      try {
        await globalApiClient.put('/profiles/me/preferences', {
          preferredLanguage: language,
        });
      } catch (backendError: any) {
        // If preferences endpoint fails, try student profile endpoint
        if (backendError.response?.status !== 401) {
          try {
            await globalApiClient.put('/profiles/student', {
              preferredLanguage: language,
            });
          } catch (studentError) {
            if (__DEV__) {
              console.error('Error saving language to backend:', studentError);
            }
            // Continue anyway - at least AsyncStorage is saved
          }
        }
      }
      
      // Invalidate all queries to refresh content with new language
      queryClient.invalidateQueries();
      
      if (__DEV__) {
        console.log('Language preference saved:', language);
      }
    } catch (error) {
      if (__DEV__) {
        console.error('Error saving language preference:', error);
      }
      Alert.alert('Error', 'Failed to save language preference. Please try again.');
    } finally {
      setIsSavingLanguage(false);
    }
  };

  const menuSections = [
    {
      title: 'Language',
      items: [
        {
          label: 'English',
          value: selectedLanguage === 'english',
          onPress: () => handleLanguageChange('english'),
          type: 'radio',
          selected: selectedLanguage === 'english',
        },
        {
          label: 'हिंदी (Hindi)',
          value: selectedLanguage === 'hindi',
          onPress: () => handleLanguageChange('hindi'),
          type: 'radio',
          selected: selectedLanguage === 'hindi',
        },
      ],
    },
    {
      title: 'Notifications',
      items: [
        {
          label: 'Enable Notifications',
          value: notificationsEnabled,
          onValueChange: setNotificationsEnabled,
          type: 'switch',
        },
        {
          label: 'Email Notifications',
          value: emailNotifications,
          onValueChange: setEmailNotifications,
          type: 'switch',
          disabled: !notificationsEnabled,
        },
        {
          label: 'Push Notifications',
          value: pushNotifications,
          onValueChange: handlePushNotificationsToggle,
          type: 'switch',
          disabled: !notificationsEnabled,
        },
      ],
    },
    {
      title: 'Data & Storage',
      items: [
        {
          label: 'Clear Cache',
          onPress: handleClearCache,
          type: 'button',
        },
        {
          label: 'Download Data',
          onPress: () => Alert.alert('Info', 'Data download feature coming soon'),
          type: 'button',
        },
        {
          label: 'Test Expo Push Token Registration',
          onPress: async () => {
            try {
              const { registerForPush, requestNotificationPermissions } = await import('../../services/push');
              const granted = await requestNotificationPermissions();
              if (granted) {
                const token = await registerForPush();
                if (token) {
                  setExpoPushToken(token);
                  Alert.alert(
                    'Success',
                    `Expo Push Token registered successfully!\n\nToken: ${token.substring(0, 50)}...`,
                    [{ text: 'OK' }]
                  );
                } else {
                  Alert.alert('Error', 'Failed to get Expo push token');
                }
              } else {
                Alert.alert('Error', 'Notification permissions not granted');
              }
            } catch (error: any) {
              Alert.alert('Error', `Failed to test Expo push token: ${error?.message || 'Unknown error'}`);
            }
          },
          type: 'button',
        },
        {
          label: 'Diagnose Expo Push Token',
          onPress: async () => {
            try {
              setLoading(true);
              const { registerForPush, getNotificationPermissions } = await import('../../services/push');
              const { user } = useAuthStore.getState();
              
              const permissions = await getNotificationPermissions();
              const token = await registerForPush();
              
              const diagnosticsText = `
Permissions Status: ${permissions.status === 'granted' ? '✅ Granted' : permissions.status === 'denied' ? '❌ Denied' : '⚠️ Not Determined'}
User Authenticated: ${user?.id ? '✅ Yes' : '❌ No'}
Token Obtained: ${token ? '✅ Yes' : '❌ No'}
${token ? `\nToken: ${token.substring(0, 50)}...` : ''}
              `.trim();
              
              Alert.alert(
                result.success ? 'Diagnosis Complete' : 'Diagnosis Found Issues',
                `${result.message}\n\n${diagnosticsText}`,
                [{ text: 'OK' }]
              );
              
              if (result.token) {
                const fullToken = await registerForPush();
                setFcmToken(fullToken);
              }
            } catch (error: any) {
              Alert.alert('Error', `Diagnosis failed: ${error?.message || 'Unknown error'}`);
            } finally {
              setLoading(false);
            }
          },
          type: 'button',
        },
        {
          label: 'FCM Token',
          value: expoPushToken ? `${expoPushToken.substring(0, 30)}...` : 'Not found',
          type: 'text',
        },
      ],
    },
    {
      title: 'About',
      items: [
        {
          label: 'App Version',
          value: '1.0.0',
          type: 'text',
        },
        {
          label: 'Terms of Service',
          onPress: () => Alert.alert('Info', 'Terms of Service coming soon'),
          type: 'button',
        },
        {
          label: 'Privacy Policy',
          onPress: () => Alert.alert('Info', 'Privacy Policy coming soon'),
          type: 'button',
        },
      ],
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {menuSections.map((section, sectionIndex) => (
          <View key={sectionIndex} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Card style={styles.sectionContent} variant="default">
              {section.items.map((item, itemIndex) => (
                <View key={itemIndex}>
                  {item.type === 'switch' ? (
                    <View style={styles.menuItem}>
                      <Text
                        style={[
                          styles.menuLabel,
                          item.disabled && styles.menuLabelDisabled,
                        ]}
                      >
                        {item.label}
                      </Text>
                      <Switch
                        value={item.value}
                        onValueChange={item.onValueChange}
                        disabled={item.disabled}
                        trackColor={{ false: colors.gray300, true: colors.primary }}
                        thumbColor={colors.white}
                      />
                    </View>
                  ) : item.type === 'radio' ? (
                    <TouchableOpacity
                      style={styles.menuItem}
                      onPress={item.onPress}
                    >
                      <View style={styles.radioContainer}>
                        <View
                          style={[
                            styles.radio,
                            item.selected && styles.radioSelected,
                          ]}
                        >
                          {item.selected && <View style={styles.radioInner} />}
                        </View>
                        <Text style={styles.menuLabel}>{item.label}</Text>
                      </View>
                    </TouchableOpacity>
                  ) : item.type === 'button' ? (
                    <TouchableOpacity
                      style={styles.menuItem}
                      onPress={item.onPress}
                    >
                      <Text style={styles.menuLabel}>{item.label}</Text>
                      <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.menuItem}>
                      <Text style={styles.menuLabel}>{item.label}</Text>
                      <Text style={styles.menuValue}>{item.value}</Text>
                    </View>
                  )}
                  {itemIndex < section.items.length - 1 && (
                    <View style={styles.divider} />
                  )}
                </View>
              ))}
            </Card>
          </View>
        ))}

        <Button
          title="Logout"
          onPress={handleLogout}
          variant="error"
          style={styles.logoutButton}
        />
      </ScrollView>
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
  section: {
    marginTop: spacing.lg,
    marginHorizontal: SCREEN_PADDING,
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  sectionContent: {
    overflow: 'hidden',
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.base,
  },
  menuLabel: {
    ...typography.body,
    color: colors.textPrimary,
  },
  menuLabelDisabled: {
    color: colors.textTertiary,
  },
  menuValue: {
    ...typography.body,
    color: colors.textSecondary,
  },
  radioContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.gray400,
    marginRight: spacing.md,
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
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: spacing.base,
  },
  logoutButton: {
    marginHorizontal: SCREEN_PADDING,
    marginTop: spacing.xl,
    marginBottom: spacing['2xl'],
  },
});

