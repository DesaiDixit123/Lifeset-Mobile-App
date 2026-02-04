import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ImageBackground,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';

export default function MCQChaptersScreen({ navigation, route }: any) {
  const { subCategoryId, subCategoryName, categoryName, categoryId } = route.params || {};

  // Fetch chapters (sections) for the subcategory
  const { data: chaptersData, isLoading } = useQuery({
    queryKey: ['mcq-chapters', subCategoryId],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get(
          `/cms/general-knowledge/subcategories/${subCategoryId}/sections`
        );
        const chapters = response.data.data?.data || response.data.data || [];
        return Array.isArray(chapters) ? chapters : [];
      } catch (error) {
        if (__DEV__) {
          console.error('Error fetching MCQ chapters:', error);
        }
        return [];
      }
    },
    retry: 1,
    enabled: !!subCategoryId,
    staleTime: 10 * 60 * 1000,
  });

  const chapters = chaptersData || [];

  const handleChapterPress = (chapter: any) => {
    navigation.navigate('MCQChapterQuestions', {
      chapterId: chapter.id,
      chapterName: chapter.name,
      subCategoryName: subCategoryName,
      categoryName: categoryName,
      categoryId: categoryId, // Pass categoryId for filtering questions
    });
  };

  return (
    <ImageBackground
      source={require('../../../assets/icons/ca background.png')}
      style={styles.backgroundImage}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation?.goBack?.()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>{subCategoryName || 'Chapters'}</Text>
            <Text style={styles.headerSubtitle}>
              {categoryName ? `${categoryName} • ` : ''}Select a chapter to practice questions
            </Text>
          </View>
          <View style={styles.headerRight} />
        </View>

        {/* Chapters List */}
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : chapters.length > 0 ? (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {chapters.map((chapter: any) => (
              <TouchableOpacity
                key={chapter.id}
                style={styles.chapterCard}
                onPress={() => handleChapterPress(chapter)}
                activeOpacity={0.7}
              >
                <View style={styles.chapterContent}>
                  <View style={styles.chapterIconContainer}>
                    <Ionicons name="document-text-outline" size={28} color={colors.primary} />
                  </View>
                  <View style={styles.chapterTextContainer}>
                    <Text style={styles.chapterName}>{chapter.name}</Text>
                    {chapter.description && (
                      <Text style={styles.chapterDescription} numberOfLines={2}>
                        {chapter.description}
                      </Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.centerContainer}>
            <Ionicons name="book-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No chapters available</Text>
          </View>
        )}
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: 'transparent',
  },
  backButton: {
    padding: spacing.xs,
    marginRight: spacing.sm,
    marginTop: spacing.xs,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h2,
    fontSize: 24,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    fontWeight: typography.fontWeight.bold,
    flexWrap: 'wrap',
    flexShrink: 1,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  headerRight: {
    width: 44,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  chapterCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chapterContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  chapterIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  chapterTextContainer: {
    flex: 1,
  },
  chapterName: {
    ...typography.body,
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    marginBottom: spacing.xs / 2,
  },
  chapterDescription: {
    ...typography.caption,
    fontSize: 13,
    color: colors.textSecondary,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing['5xl'],
  },
  emptyText: {
    ...typography.body,
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: spacing.base,
    textAlign: 'center',
  },
});
