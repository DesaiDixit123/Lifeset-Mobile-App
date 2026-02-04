import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ImageBackground,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import McqCard from '../../components/feeds/McqCard';
import SlideView from '../../components/feeds/SlideView';
import SolutionModal from '../../components/ui/SolutionModal';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING } from '../../theme/layout';

export default function MCQChapterQuestionsScreen({ navigation, route }: any) {
  const { chapterId, chapterName, subCategoryName, categoryName, categoryId } = route.params || {};
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [userLanguage, setUserLanguage] = useState<string>('English');
  const [solutionModalVisible, setSolutionModalVisible] = useState(false);
  const [selectedSolution, setSelectedSolution] = useState<{ solution: string; question?: string } | null>(null);
  const viewStartTimes = useRef<Record<string, number>>({});
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Get user's language preference
  const getLanguagePreference = async () => {
    try {
      const storedLanguage = await AsyncStorage.getItem('selectedLanguage');
      if (storedLanguage) {
        const lang = storedLanguage === 'Hindi' ? 'Hindi' : 'English';
        setUserLanguage(lang);
        return lang;
      }
      if (user?.studentProfile?.preferredLanguage) {
        const lang = user.studentProfile.preferredLanguage === 'Hindi' ? 'Hindi' : 'English';
        setUserLanguage(lang);
        return lang;
      }
      setUserLanguage('English');
      return 'English';
    } catch (error) {
      if (__DEV__) {
        console.error('Error getting language preference:', error);
      }
      setUserLanguage('English');
      return 'English';
    }
  };

  useEffect(() => {
    getLanguagePreference();
  }, [user]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      getLanguagePreference();
    });
    return unsubscribe;
  }, [navigation, user]);

  // Hide the default navigation header
  useEffect(() => {
    if (navigation?.setOptions) {
      navigation.setOptions({ headerShown: false });
    }
  }, [navigation]);

  // Fetch questions for this category (MCQ questions are filtered by categoryId)
  const { data: questionsData, isLoading } = useQuery({
    queryKey: ['mcq-chapter-questions', categoryId, userLanguage],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/mcq/questions', {
          params: {
            categoryId: categoryId,
            language: userLanguage === 'Hindi' ? 'Hindi' : 'English',
            limit: 200,
            includeAnsweredStatus: true,
          },
        });
        const questionsData = response.data.data?.data || response.data.data || response.data;
        const questions = Array.isArray(questionsData) ? questionsData : (questionsData?.data || []);
        
        // Filter by language
        return questions.filter((q: any) => {
          const qLanguage = q.language || 'ENGLISH';
          if (userLanguage === 'Hindi') {
            return qLanguage === 'HINDI' || qLanguage === 'Hindi';
          } else {
            return qLanguage === 'ENGLISH' || qLanguage === 'English' || !qLanguage;
          }
        });
      } catch (error) {
        if (__DEV__) {
          console.error('Error fetching chapter questions:', error);
        }
        return [];
      }
    },
    retry: 1,
    enabled: !!categoryId,
    staleTime: 3 * 60 * 1000,
  });

  const questions = questionsData || [];

  // Shuffle questions for variety
  const shuffledQuestions = useMemo(() => {
    const shuffled = [...questions];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }, [questions]);

  // Track view count and start duration tracking
  const handleViewStart = async (questionId: string) => {
    try {
      await globalApiClient.post(`/mcq/questions/${questionId}/view`);
      viewStartTimes.current[questionId] = Date.now();
      queryClient.invalidateQueries({ queryKey: ['mcq-questions-all'] });
    } catch (error) {
      if (__DEV__) {
        console.error('Error tracking view:', error);
      }
    }
  };

  const handleViewEnd = async (questionId: string, duration: number) => {
    try {
      await globalApiClient.post(`/mcq/questions/${questionId}/view-duration`, { duration });
      delete viewStartTimes.current[questionId];
    } catch (error: any) {
      if (error?.response?.status === 404) {
        delete viewStartTimes.current[questionId];
        return;
      }
      if (__DEV__) {
        console.error('Error tracking view duration:', error);
      }
    }
  };

  const handleViewSolution = (question: any) => {
    const solution = question.solution || question.explanation || 'Solution not available';
    setSelectedSolution({
      solution,
      question: question.question || question.questionText,
    });
    setSolutionModalVisible(true);
  };

  const handleViewArticle = (articleId: string) => {
    navigation.navigate('GeneralKnowledgeFullArticle', { feedId: articleId });
  };

  // Handle page change for slide view
  const handlePageSelected = (index: number) => {
    setCurrentPageIndex(index);
    
    if (index > 0 && shuffledQuestions[index - 1]) {
      const previousQuestion = shuffledQuestions[index - 1];
      if (previousQuestion.id && viewStartTimes.current[previousQuestion.id]) {
        const startTime = viewStartTimes.current[previousQuestion.id];
        const duration = Math.floor((Date.now() - startTime) / 1000);
        handleViewEnd(previousQuestion.id, duration);
      }
    }
    
    if (shuffledQuestions[index] && shuffledQuestions[index].id) {
      handleViewStart(shuffledQuestions[index].id);
    }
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
            <Text style={styles.headerTitle}>
              {chapterName || categoryName || 'Questions'}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {categoryName && subCategoryName 
                ? `${categoryName} • ${subCategoryName}` 
                : subCategoryName || categoryName || ''}
            </Text>
          </View>
          <View style={styles.headerRight} />
        </View>

        {/* Slide View */}
        {isLoading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <SlideView
            items={shuffledQuestions || []}
            renderItem={(question: any, index: number) => {
              if (!question || !question.id) return null;
              return (
                <View style={styles.slideCardContainer}>
                  <McqCard
                    question={question}
                    onViewSolution={handleViewSolution}
                    onViewArticle={handleViewArticle}
                    onViewStart={handleViewStart}
                    onViewEnd={handleViewEnd}
                  />
                </View>
              );
            }}
            onPageSelected={handlePageSelected}
            isLoading={isLoading}
            emptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="help-circle-outline" size={64} color={colors.textTertiary} />
                <Text style={styles.emptyText}>
                  No questions available in this chapter
                </Text>
              </View>
            }
            style={styles.container}
          />
        )}

        {/* Solution Modal */}
        <SolutionModal
          visible={solutionModalVisible}
          onClose={() => {
            setSolutionModalVisible(false);
            setSelectedSolution(null);
          }}
          solution={selectedSolution?.solution || ''}
          question={selectedSolution?.question}
        />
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
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  slideCardContainer: {
    width: '100%',
    flex: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    overflow: 'hidden',
  },
  emptyContainer: {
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
