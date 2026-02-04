import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Share,
  Linking,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import FastImage from 'react-native-fast-image';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Text from '../../components/ui/Text';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import ReportModal from '../../components/ui/ReportModal';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { BUTTON_BORDER_RADIUS, SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';
import { extractImageUrl } from '../../utils/imageUtils';

// Image component with retry and fallback support
const ImageWithFallback = ({ 
  imageUrl, 
  fallbackUrls = [], 
  questionId,
  style 
}: { 
  imageUrl: string; 
  fallbackUrls?: string[]; 
  questionId?: string;
  style?: any;
}) => {
  const [currentUrl, setCurrentUrl] = useState(imageUrl);
  const [retryCount, setRetryCount] = useState(0);
  const [hasError, setHasError] = useState(false);
  const maxRetries = fallbackUrls.length + 1; // Original + fallbacks

  const handleError = () => {
    if (__DEV__) {
      console.error('❌ [ImageWithFallback] Image load error:', {
        currentUrl,
        retryCount,
        questionId,
        hasFallbacks: fallbackUrls.length > 0,
      });
    }

    // Try next fallback URL
    if (retryCount < fallbackUrls.length) {
      const nextUrl = fallbackUrls[retryCount];
      if (__DEV__) {
        console.log(`🔄 [ImageWithFallback] Retrying with fallback URL ${retryCount + 1}:`, nextUrl);
      }
      setRetryCount(prev => prev + 1);
      setCurrentUrl(nextUrl);
      setHasError(false);
    } else {
      // All URLs failed
      setHasError(true);
      if (__DEV__) {
        console.error('❌ [ImageWithFallback] All image URLs failed:', {
          original: imageUrl,
          fallbacks: fallbackUrls,
          questionId,
        });
      }
    }
  };

  const handleLoad = () => {
    if (__DEV__ && retryCount > 0) {
      console.log(`✅ [ImageWithFallback] Image loaded successfully after ${retryCount} retries:`, currentUrl);
    }
    setHasError(false);
  };

  // Reset when imageUrl prop changes
  useEffect(() => {
    setCurrentUrl(imageUrl);
    setRetryCount(0);
    setHasError(false);
  }, [imageUrl]);

  if (hasError && retryCount >= maxRetries) {
    // All attempts failed - don't render image
    return null;
  }

  return (
    <FastImage
      source={{
        uri: currentUrl,
        priority: FastImage.priority.normal,
      }}
      style={style}
      resizeMode={FastImage.resizeMode.cover}
      defaultSource={require('../../../assets/icons/background.png')}
      onError={handleError}
      onLoad={handleLoad}
      onLoadStart={() => {
        if (__DEV__ && retryCount > 0) {
          console.log(`🔄 [ImageWithFallback] Loading fallback URL ${retryCount}:`, currentUrl);
        }
      }}
    />
  );
};

export default function KnowYourselfScreen({ navigation }: any) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedQuestions, setSubmittedQuestions] = useState<Set<string>>(new Set());
  const [showReportModal, setShowReportModal] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const questionViewStartTimes = useRef<Record<string, number>>({});
  const scrollViewRef = useRef<ScrollView>(null);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: quiz, isLoading, error, refetch } = useQuery({
    queryKey: ['personality-quiz'],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/personality/quiz', {
          timeout: 30000, // 30 second timeout
        });
        const quizData = response.data.data || response.data;
        
        // Validate response structure
        if (!quizData || !quizData.questions || !Array.isArray(quizData.questions)) {
          if (__DEV__) {
            console.error('Invalid quiz data structure:', quizData);
          }
          throw new Error('Invalid quiz data received from server');
        }
        
        if (__DEV__ && quizData?.questions) {
          console.log('Quiz questions loaded:', quizData.questions.length);
        }
        return quizData;
      } catch (error: any) {
        if (__DEV__) {
          console.error('Error fetching personality quiz:', error);
        }
        // Re-throw to let React Query handle it
        throw error;
      }
    },
    retry: 2, // Retry up to 2 times
    retryDelay: 1000, // Wait 1 second between retries
    staleTime: 5 * 60 * 1000, // 5 minutes - cache the quiz
    gcTime: 30 * 60 * 1000, // 30 minutes - keep in cache
  });

  // Submit individual question answer
  const submitQuestionMutation = useMutation({
    mutationFn: ({ questionId, answerIndex }: { questionId: string; answerIndex: number }) =>
      globalApiClient.post('/personality/submit-answer', { questionId, answerIndex }),
    onSuccess: (data, variables) => {
      setSubmittedQuestions(prev => new Set([...prev, variables.questionId]));
    },
    onError: () => {
      Alert.alert('Error', 'Failed to submit answer. Please try again.');
    },
  });

  // Submit all answers for final results
  const submitQuizMutation = useMutation({
    mutationFn: (answers: Record<string, number>) =>
      globalApiClient.post('/personality/submit', { answers }),
    onSuccess: (data) => {
      const result = data.data.data || data.data;
      navigation.navigate('PersonalityResult', { result });
    },
    onError: () => {
      Alert.alert('Error', 'Failed to submit quiz. Please try again.');
    },
  });

  // Bookmark mutation
  const bookmarkMutation = useMutation({
    mutationFn: async (questionId?: string) => {
      const id = questionId || quiz?.questions?.[currentQuestionIndex]?.id;
      if (!id) throw new Error('No question selected');
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      try {
        const response = await globalApiClient.post(`/personality/${id}/bookmark`, {}, {
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        return response;
      } catch (error: any) {
        clearTimeout(timeoutId);
        throw error;
      }
    },
    onMutate: async (questionId?: string) => {
      const previousBookmarked = isBookmarked;
      setIsBookmarked(!isBookmarked);
      return { previousBookmarked, questionId };
    },
    onSuccess: (response: any, variables, context) => {
      const responseData = response?.data?.data || response?.data || response;
      const bookmarked = responseData?.bookmarked !== undefined 
        ? responseData.bookmarked 
        : !context?.previousBookmarked;
      setIsBookmarked(bookmarked);
      queryClient.invalidateQueries({ queryKey: ['personality-quiz'] });
    },
    onError: (error: any, variables, context) => {
      if (context?.previousBookmarked !== undefined) {
        setIsBookmarked(context.previousBookmarked);
      }
      const errorMessage = error?.message || error?.response?.data?.message || 'Failed to update bookmark. Please try again.';
      if (!errorMessage.toLowerCase().includes('canceled') && !errorMessage.toLowerCase().includes('aborted')) {
        Alert.alert('Error', errorMessage);
      }
    },
  });

  // Report mutation
  const reportMutation = useMutation({
    mutationFn: ({ questionId, feedback }: { questionId: string; feedback: string }) => {
      if (!questionId) throw new Error('No question selected');
      return globalApiClient.post('/personality/report', { questionId, feedback });
    },
    onSuccess: () => {
      setShowReportModal(false);
      Alert.alert('Thank you', 'Your report has been submitted.');
    },
    onError: () => {
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    },
  });

  const handleAnswerSelect = (questionId: string, answerIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answerIndex }));
  };

  const handleSubmitAll = () => {
    if (Object.keys(answers).length < (quiz?.questions?.length || 0)) {
      Alert.alert('Incomplete', 'Please answer all questions');
      return;
    }
    submitQuizMutation.mutate(answers);
  };

  const handleReportSubmit = async (feedback: string) => {
    const questionId = quiz?.questions?.[currentQuestionIndex]?.id;
    if (!questionId) {
      Alert.alert('Error', 'No question selected');
      return;
    }
    await reportMutation.mutateAsync({ questionId, feedback });
  };

  const handleShare = async (question?: any) => {
    try {
      const questionToShare = question || quiz?.questions?.[currentQuestionIndex];
      if (!questionToShare) return;
      
      const questionText = questionToShare.question || 'Personality Question';
      const plainText = typeof questionText === 'string' ? questionText : (questionText?.text || questionText?.label || 'Personality Question');
      const truncatedText = plainText.substring(0, 200) + '...';
      
      const deepLinkUrl = `lifeset://personality/${questionToShare.id}`;
      const webUrl = `https://lifeset.app/personality/${questionToShare.id}`;
      const appStoreUrl = 'https://apps.apple.com/app/lifeset';
      const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.lifeset.app';
      
      const shareText = `🧠 *Know Yourself*\n\n${truncatedText}\n\n━━━━━━━━━━━━━━━━\n\n🔗 Answer this question:\n${webUrl}\n\n📱 *Download LifeSet App:*\n• iOS: ${appStoreUrl}\n• Android: ${playStoreUrl}\n\n💡 *If you have the app installed, tap the link above to open directly in LifeSet!*`;
      
      try {
        const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(shareText)}`;
        const canOpen = await Linking.canOpenURL(whatsappUrl);
        if (canOpen) {
          await Linking.openURL(whatsappUrl);
          return;
        }
      } catch (whatsappError) {
        // Fallback to regular share
      }
      
      await Share.share({
        message: shareText,
        title: 'Know Yourself',
        url: deepLinkUrl,
      });
    } catch (error: any) {
      if (error.message !== 'User did not share') {
        Alert.alert('Error', 'Failed to share question.');
      }
    }
  };

  const handleBookmark = (question?: any) => {
    if (bookmarkMutation.isPending) return;
    const questionToBookmark = question || quiz?.questions?.[currentQuestionIndex];
    const questionId = questionToBookmark?.id;
    if (!questionId) {
      Alert.alert('Error', 'Question ID is missing. Cannot bookmark.');
      return;
    }
    bookmarkMutation.mutate(questionId);
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  // Render a single question card
  const renderQuestionCard = useCallback((question: any, index: number) => {
    try {
      if (!question || !question.id || !quiz || !quiz.questions) {
        return <View key={`question-${index}`} style={{ height: 100 }} />;
      }
      
      const isAnswered = answers[question.id] !== undefined;
      
      // Prioritize imageUrl directly from API response with fallback options
      let imageUrl: string | null = null;
      let fallbackUrls: string[] = [];
      
      // Method 1: Try imageUrl from API first
      if (question.imageUrl && typeof question.imageUrl === 'string' && question.imageUrl.trim()) {
        imageUrl = extractImageUrl(question, ['imageUrl']);
        if (__DEV__) {
          console.log('🖼️ [KnowYourselfScreen] Found imageUrl from API:', {
            raw: question.imageUrl,
            normalized: imageUrl,
            questionId: question.id,
          });
        }
      }
      
      // Method 2: Collect fallback URLs if primary fails
      if (!imageUrl) {
        const fallbackImageUrl = extractImageUrl(question, ['questionImage', 'image', 'thumbnail']);
        if (fallbackImageUrl) {
          imageUrl = fallbackImageUrl;
          if (__DEV__) {
            console.log('🖼️ [KnowYourselfScreen] Using fallback image field:', {
              extracted: imageUrl,
              questionId: question.id,
              hasImageUrl: !!question.imageUrl,
            });
          }
        }
      }
      
      // Build fallback URLs list - try HTTPS if HTTP fails
      if (imageUrl) {
        fallbackUrls = [];
        // If URL is HTTP, add HTTPS version as fallback
        if (imageUrl.startsWith('http://')) {
          fallbackUrls.push(imageUrl.replace('http://', 'https://'));
        }
      }
      
      const questionBookmarked = question.isBookmarked || false;
      const totalQuestions = quiz.questions.length;

      // Get question text - handle both string and object formats
      const questionText = typeof question.question === 'string' 
        ? question.question 
        : (question.question?.text || question.question?.label || question.text || question.label || 'No question text available');

      // Get options - handle both array of strings and array of objects
      const options = question.options || question.answers || [];
      const optionsArray = Array.isArray(options) ? options : [];

      return (
        <View key={`question-${question.id || index}`} style={styles.listItemContainer}>
          <Card style={styles.questionCard} variant="default">
            <View style={styles.cardContent}>
              {/* Image - Render with retry and fallback support */}
              {imageUrl ? (
                <ImageWithFallback
                  imageUrl={imageUrl}
                  fallbackUrls={fallbackUrls}
                  questionId={question.id}
                  style={styles.questionImage}
                />
              ) : null}

              {/* Question Text */}
              <Text style={styles.questionText}>
                {questionText}
              </Text>

              {/* Answer Options */}
              {optionsArray.length > 0 && (
                <View style={styles.optionsContainer}>
                  {optionsArray.map((option: any, optionIndex: number) => {
                    // Handle both string and object options
                    const optionText = typeof option === 'string' 
                      ? option 
                      : (option?.text || option?.label || option?.option || String(option || ''));
                    
                    if (!optionText || optionText.trim() === '') {
                      return null;
                    }
                    
                    const isSelected = answers[question.id] === optionIndex;
                    const isDisabled = submittedQuestions.has(question.id);
                    
                    return (
                      <TouchableOpacity
                        key={`option-${optionIndex}`}
                        style={[
                          styles.optionButton,
                          isSelected && styles.optionButtonSelected,
                          isDisabled && styles.optionButtonDisabled,
                        ]}
                        onPress={() => handleAnswerSelect(question.id, optionIndex)}
                        disabled={isDisabled}
                        activeOpacity={0.7}
                      >
                        <View style={styles.optionContent}>
                          <View style={[
                            styles.optionRadio,
                            isSelected && styles.optionRadioSelected,
                          ]}>
                            {isSelected && <View style={styles.optionRadioInner} />}
                          </View>
                          <Text style={[
                            styles.optionText,
                            isSelected && styles.optionTextSelected,
                          ]} numberOfLines={3}>
                            {optionText}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* Submit Button - Only show if not submitted */}
              {optionsArray.length > 0 && !submittedQuestions.has(question.id) && (
                <TouchableOpacity
                  style={[
                    styles.submitButton,
                    (!isAnswered || submitQuestionMutation.isPending) && styles.submitButtonDisabled,
                  ]}
                  onPress={() => {
                    const questionId = question.id;
                    const answerIndex = answers[questionId];
                    
                    if (answerIndex === undefined) {
                      Alert.alert('Please Select', 'Please select an answer before submitting.');
                      return;
                    }
                    
                    submitQuestionMutation.mutate({ questionId, answerIndex });
                  }}
                  disabled={!isAnswered || submitQuestionMutation.isPending}
                  activeOpacity={0.7}
                >
                  {submitQuestionMutation.isPending ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.submitButtonText}>Submit Answer</Text>
                  )}
                </TouchableOpacity>
              )}

              {/* Success Message - Show if submitted */}
              {submittedQuestions.has(question.id) && (
                <View style={styles.successContainer}>
                  <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                  <Text style={styles.successText}>Answer submitted successfully!</Text>
                </View>
              )}

              {/* Footer with actions */}
              <View style={styles.footer}>
                <View style={styles.actionsContainer}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleShare(question)}
                  >
                    <Ionicons name="share-outline" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                      handleBookmark(question);
                    }}
                    disabled={bookmarkMutation.isPending}
                    activeOpacity={0.7}
                  >
                    {bookmarkMutation.isPending ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Ionicons
                        name={questionBookmarked ? 'bookmark' : 'bookmark-outline'}
                        size={20}
                        color={questionBookmarked ? colors.warning : colors.textSecondary}
                      />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => {
                      setShowReportModal(true);
                    }}
                  >
                    <Ionicons name="flag-outline" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Card>

          {/* Final Submit Button - Only show on last question */}
          {totalQuestions > 0 && index === totalQuestions - 1 && (
            <View style={styles.finalSubmitContainer}>
              <TouchableOpacity
                onPress={handleSubmitAll}
                disabled={Object.keys(answers).length < totalQuestions || submitQuizMutation.isPending}
                style={[styles.finalSubmitButton, Object.keys(answers).length < totalQuestions && styles.finalSubmitButtonDisabled]}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#FFD700', '#FFA500']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.finalSubmitButtonGradient}
                >
                  {submitQuizMutation.isPending ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.finalSubmitButtonText}>Get Results</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}
        </View>
      );
    } catch (error: any) {
      if (__DEV__) {
        console.error('Error rendering question card:', error?.message || error, { questionId: question?.id, index });
      }
      return (
        <View key={`question-error-${index}`} style={{ height: 100, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: colors.error }}>Error loading question</Text>
        </View>
      );
    }
  }, [answers, submittedQuestions, submitQuestionMutation, bookmarkMutation, submitQuizMutation, quiz, handleAnswerSelect, handleShare, handleBookmark, handleSubmitAll]);


  // Render question card for slide view

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.container}>
          <View style={styles.topNavBar}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.topNavTitle}>Know Yourself</Text>
            <View style={styles.topNavRight}>
              <DemoVideoButton feature="know-yourself" featureName="Know Yourself" />
            </View>
          </View>
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading questions...</Text>
          </View>
      </View>
      </SafeAreaView>
    );
  }

  // Handle error state
  if (error) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.container}>
          <View style={styles.topNavBar}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.topNavTitle}>Know Yourself</Text>
            <View style={styles.topNavRight}>
              <DemoVideoButton feature="know-yourself" featureName="Know Yourself" />
            </View>
          </View>
          <View style={styles.centerContainer}>
            <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
            <Text style={styles.errorText}>Failed to load questions</Text>
            <Text style={styles.errorSubtext}>
              {error instanceof Error ? error.message : 'Please check your connection and try again'}
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => refetch()}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.container}>
          <View style={styles.topNavBar}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.topNavTitle}>Know Yourself</Text>
            <View style={styles.topNavRight}>
              <DemoVideoButton feature="know-yourself" featureName="Know Yourself" />
            </View>
          </View>
      <View style={styles.centerContainer}>
        <Ionicons name="help-circle-outline" size={64} color={colors.textTertiary} />
        <Text style={styles.emptyText}>No quiz available</Text>
            <Text style={styles.emptySubtext}>
              Questions will appear here once they are added to the system.
            </Text>
          </View>
      </View>
      </SafeAreaView>
    );
  }

  // Don't render main content until quiz is loaded
  if (!quiz || !quiz.questions || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.container}>
          <View style={styles.topNavBar}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.topNavTitle}>Know Yourself</Text>
            <View style={styles.topNavRight}>
              <DemoVideoButton feature="know-yourself" featureName="Know Yourself" />
              <TouchableOpacity 
                onPress={handleRefresh} 
                style={styles.refreshButton}
                disabled={refreshing}
              >
                <Ionicons 
                  name="refresh" 
                  size={24} 
                  color={refreshing ? colors.textTertiary : colors.textPrimary} 
                />
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="help-circle-outline" size={80} color={colors.textTertiary} />
            </View>
            <Text style={styles.emptyText}>
              {isLoading ? 'Loading questions...' : 'No questions available'}
            </Text>
            {!isLoading && (
              <Text style={styles.emptySubtext}>
                Questions will appear here once they are added to the system.
              </Text>
            )}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Top Navigation Bar */}
        <View style={styles.topNavBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.topNavTitle}>Know Yourself</Text>
          <TouchableOpacity 
            onPress={handleRefresh} 
            style={styles.refreshButton}
            disabled={refreshing}
          >
            <Ionicons 
              name="refresh" 
              size={24} 
              color={refreshing ? colors.textTertiary : colors.textPrimary} 
            />
          </TouchableOpacity>
        </View>


        {/* ScrollView instead of FlatList to avoid crashes */}
        {!quiz?.questions || quiz.questions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="help-circle-outline" size={80} color={colors.textTertiary} />
            </View>
            <Text style={styles.emptyText}>No questions available</Text>
          </View>
        ) : (
          <ScrollView
            ref={scrollViewRef}
            style={styles.scrollView}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
              />
            }
            showsVerticalScrollIndicator={true}
          >
            {quiz.questions.map((question: any, index: number) => 
              renderQuestionCard(question, index)
            )}
          </ScrollView>
        )}
      </View>

      {/* Report Modal */}
      <ReportModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        onSubmit={handleReportSubmit}
        itemType="personality"
      />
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    padding: spacing.xs,
    marginRight: spacing.sm,
  },
  topNavTitle: {
    ...typography.h4,
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.semiBold,
    flex: 1,
  },
  topNavRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  refreshButton: {
    padding: spacing.xs,
  },
  mainHeader: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    alignItems: 'center',
    flexShrink: 0,
  },
  mainTitle: {
    ...typography.h1,
    fontSize: 28,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.xs,
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.md,
    justifyContent: 'space-between',
  },
  questionCard: {
    marginHorizontal: spacing.sm,
    marginBottom: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    flex: 1,
    minHeight: 0,
  },
  cardContent: {
    padding: spacing.md,
    flexGrow: 1,
  },
  questionImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: spacing.md,
    backgroundColor: colors.gray100,
  },
  questionText: {
    ...typography.h4,
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 20,
  },
  optionsContainer: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  optionButton: {
    padding: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionButtonSelected: {
    borderColor: colors.warning,
    backgroundColor: colors.warning + '10',
  },
  optionButtonDisabled: {
    opacity: 0.6,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  optionRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionRadioSelected: {
    borderColor: colors.warning,
  },
  optionRadioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.warning,
  },
  optionText: {
    ...typography.body,
    fontSize: 13,
    color: colors.textPrimary,
    flex: 1,
    lineHeight: 18,
  },
  optionTextSelected: {
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textPrimary,
  },
  bottomButton: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  bottomButtonGradient: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  bottomButtonText: {
    ...typography.h4,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    fontSize: 16,
  },
  emptyOptionsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  errorText: {
    ...typography.h4,
    color: colors.textPrimary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  errorSubtext: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
  retryButton: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing['2xl'],
    paddingVertical: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: BUTTON_BORDER_RADIUS,
  },
  retryButtonText: {
    ...typography.bodyBold,
    color: colors.white,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  submitButton: {
    backgroundColor: colors.warning,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  submitButtonDisabled: {
    backgroundColor: colors.gray200,
    opacity: 0.6,
  },
  submitButtonText: {
    ...typography.body,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    fontSize: 16,
  },
  successContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.success + '10',
    borderRadius: 12,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  successText: {
    ...typography.body,
    color: colors.success,
    fontWeight: typography.fontWeight.semiBold,
    fontSize: 14,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 'auto',
    flexShrink: 0,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionButton: {
    padding: spacing.xs,
  },
  finalSubmitContainer: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.base,
  },
  finalSubmitButton: {
    borderRadius: BUTTON_BORDER_RADIUS,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  finalSubmitButtonDisabled: {
    opacity: 0.6,
  },
  finalSubmitButtonGradient: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finalSubmitButtonText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyIconContainer: {
    marginBottom: spacing.lg,
  },
  emptyText: {
    ...typography.h4,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  emptySubtext: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  listItemContainer: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  listContent: {
    paddingBottom: spacing.xl,
  },
  scrollView: {
    flex: 1,
  },
});

