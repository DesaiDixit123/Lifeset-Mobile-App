import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';

export default function HelpSupportScreen({ navigation }: any) {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  // Fetch FAQs from backend
  const { data: faqs, isLoading: faqsLoading, error: faqsError } = useQuery({
    queryKey: ['faqs'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/cms/faqs');
        if (__DEV__) {
          console.log('FAQs response:', response.data);
        }
        // Handle response format: { success: true, data: [...] }
        const faqsData = response.data.data || response.data;
        return Array.isArray(faqsData) ? faqsData : [];
      } catch (error: any) {
        if (__DEV__) {
          console.error('FAQs fetch error:', error.response?.data || error.message);
        }
        throw error;
      }
    },
    retry: 1,
  });

  const toggleFaq = (index: number) => {
    setExpandedFaq(expandedFaq === index ? null : index);
  };

  const handleContactSupport = () => {
    Alert.alert(
      'Contact Support',
      'Choose how you would like to contact us:',
      [
        {
          text: 'Email',
          onPress: () => {
            Linking.openURL('mailto:support@lifeset.com?subject=Support Request');
          },
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Help & Support</Text>
          <View style={styles.headerRight} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerSubtitle}>
            Find answers to common questions or contact our support team
          </Text>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={[styles.quickActionButton, { backgroundColor: colors.primary }]}
            onPress={handleContactSupport}
          >
            <Ionicons name="mail" size={28} color={colors.textInverse} />
            <Text style={styles.quickActionText}>Contact Support</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.quickActionButton, { backgroundColor: colors.gray600 }]}
            onPress={() => {
              Linking.openURL('https://lifeset.com/faq');
            }}
          >
            <Ionicons name="book" size={28} color={colors.textInverse} />
            <Text style={styles.quickActionText}>View FAQ</Text>
          </TouchableOpacity>
        </View>

        {/* FAQ Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
          {faqsLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading FAQs...</Text>
            </View>
          ) : faqsError ? (
            <Card style={styles.errorCard} variant="default">
              <Text style={styles.errorText}>
                {(faqsError as any).response?.data?.error?.message || 
                 (faqsError as any).response?.data?.message || 
                 'Failed to load FAQs. Please try again later.'}
              </Text>
            </Card>
          ) : faqs && faqs.length > 0 ? (
            faqs.map((faq: any, index: number) => (
              <Card key={faq.id || index} style={styles.faqCard} variant="default">
                <TouchableOpacity
                  style={styles.faqQuestion}
                  onPress={() => toggleFaq(index)}
                >
                  <Text style={styles.faqQuestionText}>{faq.question || faq.title}</Text>
                  <Ionicons
                    name={expandedFaq === index ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={colors.primary}
                  />
                </TouchableOpacity>
                {expandedFaq === index && (
                  <View style={styles.faqAnswer}>
                    <Text style={styles.faqAnswerText}>{faq.answer || faq.description || faq.content}</Text>
                  </View>
                )}
              </Card>
            ))
          ) : (
            <Card style={styles.emptyCard} variant="default">
              <Text style={styles.emptyText}>No FAQs available at the moment.</Text>
            </Card>
          )}
        </View>

        {/* Contact Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Get in Touch</Text>
          <Card style={styles.contactCard} variant="default">
            <View style={styles.contactItem}>
              <View style={[styles.contactIconContainer, { backgroundColor: colors.primary }]}>
                <Ionicons name="mail" size={20} color={colors.textInverse} />
              </View>
              <View style={styles.contactInfo}>
                <Text style={styles.contactLabel}>Email</Text>
                <Text style={styles.contactValue}>support@lifeset.com</Text>
              </View>
            </View>
            <View style={styles.contactItem}>
              <View style={[styles.contactIconContainer, { backgroundColor: colors.primary }]}>
                <Ionicons name="time" size={20} color={colors.textInverse} />
              </View>
              <View style={styles.contactInfo}>
                <Text style={styles.contactLabel}>Response Time</Text>
                <Text style={styles.contactValue}>Within 24 hours</Text>
              </View>
            </View>
          </Card>
        </View>

        {/* App Info */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>LifeSet Mobile App</Text>
          <Text style={styles.footerText}>Version 1.0.0</Text>
          <Text style={styles.footerText}>© 2024 LifeSet. All rights reserved.</Text>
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
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    padding: spacing.xs,
    marginLeft: -spacing.xs,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 28,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
  },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  quickActions: {
    flexDirection: 'row',
    padding: layout.screenPadding,
    gap: spacing.md,
  },
  quickActionButton: {
    flex: 1,
    borderRadius: 16,
    padding: spacing.base,
    alignItems: 'center',
    minHeight: 100,
    justifyContent: 'center',
  },
  quickActionText: {
    ...typography.captionBold,
    color: colors.textInverse,
    marginTop: spacing.sm,
  },
  section: {
    marginHorizontal: layout.screenPadding,
    marginBottom: spacing.base,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  faqCard: {
    marginBottom: spacing.md,
  },
  faqQuestion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqQuestionText: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    flex: 1,
    marginRight: spacing.md,
  },
  faqAnswer: {
    paddingTop: spacing.md,
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  faqAnswerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  contactCard: {
    // Card padding handled by Card component
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.base,
  },
  contactIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  contactInfo: {
    flex: 1,
  },
  contactLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  contactValue: {
    ...typography.bodyBold,
    color: colors.textPrimary,
  },
  footer: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  footerText: {
    ...typography.small,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  loadingContainer: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  errorCard: {
    padding: spacing.base,
  },
  errorText: {
    ...typography.body,
    color: colors.error || '#ff0000',
    textAlign: 'center',
  },
  emptyCard: {
    padding: spacing.base,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

