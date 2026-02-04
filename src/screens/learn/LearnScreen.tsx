import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import Card from '../../components/ui/Card';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';

export default function LearnScreen() {
  const navigation = useNavigation<any>();
  const [refreshing, setRefreshing] = useState(false);

  const learnCategories = [
    {
      id: 'mcq',
      title: 'MCQs & Quizzes',
      subtitle: 'Practice questions and assessments',
      icon: 'checkmark-circle',
      screen: 'MCQ',
      color: 'colors.primary',
    },
    {
      id: 'exams',
      title: 'Exams & Tests',
      subtitle: 'Mock tests and exam preparation',
      icon: 'document-text',
      screen: 'MCQ',
      color: '#34C759',
    },
    {
      id: 'personality',
      title: 'Personality Tests',
      subtitle: 'Know yourself better',
      icon: 'person',
      screen: 'KnowYourself',
      color: '#AF52DE',
    },
    {
      id: 'current-affairs',
      title: 'Current Affairs',
      subtitle: 'Stay updated with latest news',
      icon: 'newspaper',
      screen: 'CurrentAffairs',
      color: '#FF9500',
    },
    {
      id: 'gk',
      title: 'General Knowledge',
      subtitle: 'Expand your knowledge base',
      icon: 'book',
      screen: 'GeneralKnowledge',
      color: '#5AC8FA',
    },
    {
      id: 'daily-digest',
      title: 'Daily Digest',
      subtitle: 'Daily curated content',
      icon: 'calendar',
      screen: 'DailyDigest',
      color: 'colors.primary',
    },
  ];

  const onRefresh = async () => {
    setRefreshing(true);
    // Simulate refresh
    setTimeout(() => setRefreshing(false), 1000);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Learn</Text>
          <Text style={styles.headerSubtitle}>Expand your knowledge and skills</Text>
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.categoriesGrid}>
            {learnCategories.map((category) => (
              <Card
                key={category.id}
                style={[styles.categoryCard, { backgroundColor: category.color }]}
                onPress={() => navigation.navigate(category.screen)}
                variant="default"
                padding={spacing.lg}
              >
                <View style={styles.categoryIconContainer}>
                  <Ionicons name={category.icon as any} size={32} color={colors.white} />
                </View>
                <Text style={styles.categoryTitle}>{category.title}</Text>
                <Text style={styles.categorySubtitle}>{category.subtitle}</Text>
              </Card>
            ))}
          </View>
        </ScrollView>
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
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xl,
    paddingBottom: spacing['2xl'],
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 28,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    fontWeight: typography.fontWeight.bold,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  content: {
    flex: 1,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: SCREEN_PADDING,
    gap: 14,
  },
  categoryCard: {
    width: '47%',
    minHeight: 160,
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  categoryIconContainer: {
    marginBottom: spacing.md,
  },
  categoryTitle: {
    ...typography.bodyBold,
    fontSize: 16,
    color: colors.white,
    marginBottom: spacing.xs,
  },
  categorySubtitle: {
    ...typography.caption,
    fontSize: 12,
    color: colors.white,
    opacity: 0.9,
  },
});









