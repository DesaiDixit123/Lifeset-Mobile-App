import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Share,
  Alert,
  ActivityIndicator,
  Linking,
  Image,
} from 'react-native';
import FastImage from 'react-native-fast-image';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../ui/Card';
import Button from '../ui/Button';
import ReportModal from '../ui/ReportModal';
import ProfileCompletionModal from '../ui/ProfileCompletionModal';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { CARD_BORDER_RADIUS } from '../../theme/layout';

interface McqCardProps {
  question: any;
  onViewSolution?: (question: any) => void;
  onViewArticle?: (articleId: string) => void;
  onViewStart?: (questionId: string) => void;
  onViewEnd?: (questionId: string, duration: number) => void;
  onAnswerSubmitted?: (questionId: string) => void; // Callback when answer is submitted
}

const McqCard = React.memo(({
  question,
  onViewSolution,
  onViewArticle,
  onViewStart,
  onViewEnd,
  onAnswerSubmitted,
}: McqCardProps) => {
  // Initialize state based on question's answered status
  // Improved check for already answered - check multiple possible fields
  const isAlreadyAnswered = question.isAnswered === true || 
                            question.isAnswered !== false && (question.answeredAt || question.selectedAnswer !== undefined || question.userAnswer !== undefined);
  
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(
    isAlreadyAnswered && (question.selectedAnswer !== undefined || question.userAnswer !== undefined) 
      ? (question.selectedAnswer ?? question.userAnswer ?? null)
      : null
  );
  const [answerSubmitted, setAnswerSubmitted] = useState(isAlreadyAnswered);
  const [submittedAnswerResult, setSubmittedAnswerResult] = useState<any>(
    isAlreadyAnswered ? {
      isCorrect: question.isCorrect,
      correctAnswerIndex: question.correctAnswerIndex ?? question.correctAnswer ?? question.answerIndex,
      selectedAnswer: question.selectedAnswer ?? question.userAnswer,
    } : null
  );
  const [isBookmarked, setIsBookmarked] = useState(question.isBookmarked || false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [correctAnswerIndex, setCorrectAnswerIndex] = useState<number | undefined>(
    isAlreadyAnswered ? (question.correctAnswerIndex ?? question.correctAnswer ?? question.answerIndex) : undefined
  );
  const [isCorrect, setIsCorrect] = useState<boolean>(
    isAlreadyAnswered ? (question.isCorrect ?? false) : false
  );
  const viewStartTime = useRef<number | null>(null);
  const questionStartTime = useRef<number>(0);
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const { checkAndProceed, showModal: showProfileModal, onClose: onCloseProfileModal, onCompleteProfile, completionCheck } = useProfileCompletion();

  // Sync bookmark state with prop changes
  useEffect(() => {
    if (question.isBookmarked !== undefined) {
      setIsBookmarked(question.isBookmarked);
    }
  }, [question.isBookmarked]);

  // Sync answered state when question prop changes - improved to handle all cases
  useEffect(() => {
    const isAnswered = question.isAnswered === true || 
                      (question.isAnswered !== false && (question.answeredAt || question.selectedAnswer !== undefined || question.userAnswer !== undefined));
    
    if (isAnswered) {
      // Always sync state when question is answered, even if answerSubmitted is already true
      // This ensures state is correct when question prop updates
      setAnswerSubmitted(true);
      
      const userAnswer = question.selectedAnswer ?? question.userAnswer;
      if (userAnswer !== undefined) {
        setSelectedAnswer(userAnswer);
      }
      
      const correctIdx = question.correctAnswerIndex ?? question.correctAnswer ?? question.answerIndex;
      if (correctIdx !== undefined) {
        setSubmittedAnswerResult({
          isCorrect: question.isCorrect ?? false,
          correctAnswerIndex: correctIdx,
          selectedAnswer: userAnswer,
        });
        setCorrectAnswerIndex(correctIdx);
        setIsCorrect(question.isCorrect ?? false);
      }
    } else {
      // Reset state if question is not answered
      if (answerSubmitted) {
        setAnswerSubmitted(false);
        setSelectedAnswer(null);
        setSubmittedAnswerResult(null);
        setCorrectAnswerIndex(undefined);
        setIsCorrect(false);
      }
    }
  }, [question.isAnswered, question.answeredAt, question.selectedAnswer, question.userAnswer, question.correctAnswerIndex, question.correctAnswer, question.answerIndex, question.isCorrect]);

  // Track view start when card becomes visible
  useEffect(() => {
    if (question.id && onViewStart) {
      viewStartTime.current = Date.now();
      questionStartTime.current = Date.now();
      onViewStart(question.id);
    }

    return () => {
      // Track view end when card is no longer visible
      if (viewStartTime.current && onViewEnd) {
        const duration = Math.floor((Date.now() - viewStartTime.current) / 1000);
        if (duration > 0) {
          onViewEnd(question.id, duration);
        }
      }
    };
  }, [question.id, onViewStart, onViewEnd]);

  // Bookmark mutation with optimistic updates
  const bookmarkMutation = useMutation({
    mutationFn: async () => {
      // Use a shorter timeout for bookmark operations (10 seconds)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const endpoint = `/mcq/questions/${question.id}/bookmark`;
      
      if (__DEV__) {
        console.log('=== Making Bookmark API Call ===');
        console.log('Endpoint:', endpoint);
        console.log('Question ID:', question.id);
      }
      
      try {
        // Get token to verify it's available
        const token = await AsyncStorage.getItem('token');
        if (__DEV__) {
          console.log('=== Before API Call ===');
          console.log('Token available:', !!token);
          console.log('Token length:', token?.length || 0);
        }
        
        const response = await globalApiClient.post(endpoint, {}, {
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        
        if (__DEV__) {
          console.log('=== Bookmark API Response ===');
          console.log('Status:', response.status);
          console.log('Response data:', JSON.stringify(response.data, null, 2));
        }
        
        return response;
      } catch (error: any) {
        clearTimeout(timeoutId);
        // Handle various cancel/timeout error formats
        if (
          error.name === 'AbortError' || 
          error.name === 'CanceledError' ||
          error.code === 'ECONNABORTED' || 
          error.code === 'ERR_CANCELED' ||
          error.message === 'canceled' ||
          error.message?.toLowerCase().includes('canceled') ||
          error.message?.toLowerCase().includes('aborted')
        ) {
          throw new Error('Request was canceled. Please try again.');
        }
        throw error;
      }
    },
    onMutate: async () => {
      // Capture previous state for potential rollback
      const previousBookmarked = isBookmarked;
      // Optimistic update - immediately update UI
      setIsBookmarked(!isBookmarked);
      return { previousBookmarked };
    },
    onSuccess: (response: any, variables, context) => {
      // Backend response format: { success: true, data: { bookmarked: true/false, message: "..." } }
      // Try multiple response paths to handle different response structures
      const responseData = response?.data?.data || response?.data || response;
      
      // Extract bookmarked status from response
      let bookmarked: boolean;
      if (responseData?.bookmarked !== undefined) {
        bookmarked = responseData.bookmarked;
      } else if (response?.data?.bookmarked !== undefined) {
        bookmarked = response.data.bookmarked;
      } else {
        // Fallback to optimistic update (opposite of previous state)
        bookmarked = !context?.previousBookmarked;
      }
      
      if (__DEV__) {
        console.log('Bookmark success:', {
          questionId: question?.id,
          bookmarked,
          responseData,
          fullResponse: response?.data,
          previousState: context?.previousBookmarked,
        });
      }
      
      // Update state based on backend response
      setIsBookmarked(bookmarked);
      
      // Invalidate queries to sync state
      queryClient.invalidateQueries({ queryKey: ['mcq-questions-all'] });
      queryClient.invalidateQueries({ queryKey: ['bookmarked-mcqs'] });
    },
    onError: (error: any, variables, context) => {
      // Revert optimistic update on error using captured previous state
      if (context?.previousBookmarked !== undefined) {
        setIsBookmarked(context.previousBookmarked);
      }
      
      const errorMessage = error?.message || error?.response?.data?.message || error?.response?.data?.error?.message;
      
      if (__DEV__) {
        console.error('=== Bookmark Error ===');
        console.error('Question ID:', question?.id);
        console.error('Error status:', error?.response?.status);
        console.error('Error message:', errorMessage);
        console.error('Error code:', error?.code);
        console.error('Error name:', error?.name);
        console.error('Full error:', error);
        console.error('Response data:', error?.response?.data);
      }
      
      // Check if request was canceled (don't show error for canceled requests)
      const isCanceled = 
        error?.code === 'ERR_CANCELED' ||
        error?.code === 'ECONNABORTED' ||
        error?.name === 'CanceledError' ||
        error?.name === 'AbortError' ||
        errorMessage?.toLowerCase() === 'canceled' ||
        errorMessage?.toLowerCase() === 'request was canceled. please try again.' ||
        errorMessage?.toLowerCase().includes('canceled') ||
        errorMessage?.toLowerCase().includes('aborted');
      
      if (isCanceled) {
        // Don't show alert for canceled requests - they're usually intentional (component unmount, etc.)
        if (__DEV__) {
          console.log('Bookmark request was canceled (likely component unmounted or user navigated away)');
        }
        return; // Exit early, don't show error alert
      }
      
      // Handle different error types
      if (errorMessage && (errorMessage.includes('timeout') || errorMessage.includes('timed out'))) {
        Alert.alert('Timeout', 'The bookmark request took too long. Please check your connection and try again.');
      } else if (error?.response?.status === 401 || error?.response?.status === 403) {
        Alert.alert('Authentication Error', 'Please log in again to bookmark items.');
      } else {
        Alert.alert('Error', errorMessage || 'Failed to update bookmark. Please try again.');
      }
    },
  });

  // Report mutation
  const reportMutation = useMutation({
    mutationFn: async (feedback: string) => {
      return globalApiClient.post(`/mcq/questions/${question.id}/report`, {
        feedback,
        type: 'mcq',
      });
    },
    onSuccess: () => {
      setShowReportModal(false);
      Alert.alert('Success', 'Your report has been submitted. Thank you for your feedback.');
    },
    onError: (error: any) => {
      Alert.alert('Error', 'Failed to submit report. Please try again.');
    },
  });

  // Submit answer mutation with retry logic and improved error handling
  const submitAnswerMutation = useMutation({
    mutationFn: async (): Promise<any> => {
      if (selectedAnswer === null) {
        throw new Error('Please select an answer');
      }
      
      const duration = questionStartTime.current > 0
        ? Math.floor((Date.now() - questionStartTime.current) / 1000)
        : 0;
      
      const MAX_RETRIES = 2;
      let lastError: any;
      
      // Retry loop for network errors
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          // Use extended timeout for submission (30 seconds for better reliability)
          const response = await globalApiClient.post(`/mcq/questions/${question.id}/answer`, {
            selectedAnswer: selectedAnswer,
            timeSpent: duration,
          }, {
            timeout: 30000, // 30 seconds timeout
          });
          
          if (__DEV__) {
            console.log('MCQ Answer submitted successfully (attempt ' + (attempt + 1) + '):', {
              questionId: question.id,
              selectedAnswer: selectedAnswer,
              duration,
            });
          }
          
          return response;
        } catch (error: any) {
          lastError = error;
          
          // Check if error is retryable (network/timeout errors)
          const isNetworkError = !error.response && error.request;
          const isTimeoutError = error.code === 'ECONNABORTED' || 
                                error.message?.includes('timeout') || 
                                error.message?.includes('TIMEOUT');
          const isRetryableError = isNetworkError || isTimeoutError;
          
          // Don't retry on client errors (4xx) or if max retries reached
          const isClientError = error.response?.status >= 400 && error.response?.status < 500;
          
          if (isClientError || !isRetryableError || attempt === MAX_RETRIES) {
            break;
          }
          
          // Wait before retry (exponential backoff)
          if (__DEV__) {
            console.log(`MCQ submission failed, retrying in ${(attempt + 1)} second(s)... (${attempt + 1}/${MAX_RETRIES})`);
          }
          await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 1000));
        }
      }
      
      // If we get here, all retries failed
      throw lastError;
    },
    onSuccess: (data) => {
      const result = data?.data?.data || data?.data || data;
      // Ensure we have the correct structure - use 0-based indexing
      const resultCorrectAnswerIndex = result.correctAnswerIndex !== undefined 
        ? result.correctAnswerIndex 
        : (result.correctAnswer !== undefined 
            ? result.correctAnswer 
            : (result.answerIndex !== undefined ? result.answerIndex : undefined));
      
      // Calculate isCorrect - check if selected answer matches correct answer
      const resultIsCorrect = result.isCorrect !== undefined 
        ? result.isCorrect 
        : (selectedAnswer !== null && resultCorrectAnswerIndex !== undefined && selectedAnswer === resultCorrectAnswerIndex);
      
      // Update state with correct values - ensure we use the selected answer from state
      const finalSelectedAnswer = selectedAnswer;
      
      setSubmittedAnswerResult({
        ...result,
        correctAnswerIndex: resultCorrectAnswerIndex,
        isCorrect: resultIsCorrect,
        selectedAnswer: finalSelectedAnswer,
      });
      setAnswerSubmitted(true);
      setCorrectAnswerIndex(resultCorrectAnswerIndex);
      setIsCorrect(resultIsCorrect);
      
      // Call onAnswerSubmitted callback if provided (for Daily Digest tracking)
      if (onAnswerSubmitted) {
        onAnswerSubmitted(question.id);
      }
      
      // Invalidate queries asynchronously to not block UI
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ['mcq-questions-all'] });
        queryClient.invalidateQueries({ queryKey: ['mcq-random-unanswered'] });
        queryClient.invalidateQueries({ queryKey: ['mcq-random-questions'] }); // Invalidate all language variants
        queryClient.invalidateQueries({ queryKey: ['mcq-categories'] });
        queryClient.invalidateQueries({ queryKey: ['mcq-questions'] }); // Invalidate category-specific queries
        queryClient.invalidateQueries({ queryKey: ['daily-digest-mcqs'] }); // Invalidate Daily Digest MCQ queries
        queryClient.invalidateQueries({ queryKey: ['weekly-performance-meter'] });
      }, 0);
      
      // Immediately invalidate and refetch MCQ report to update performance stats
      // This ensures the report updates right after submission
      if (user?.id) {
        // Invalidate first to mark query as stale
        queryClient.invalidateQueries({ queryKey: ['mcq-report', user.id] });
        // Then refetch after a short delay to allow backend to process the submission
        // Use a longer delay to ensure backend has fully processed the submission
        setTimeout(async () => {
          try {
            await queryClient.refetchQueries({ 
              queryKey: ['mcq-report', user.id],
              exact: true 
            });
            if (__DEV__) {
              console.log('[McqCard] MCQ report refetched after submission');
            }
          } catch (error) {
            if (__DEV__) {
              console.error('[McqCard] Error refetching MCQ report:', error);
            }
          }
        }, 1000); // 1 second delay to ensure backend has processed the submission
      }
      
      if (__DEV__) {
        console.log('MCQ Answer submitted successfully:', {
          questionId: question.id,
          selectedAnswer: finalSelectedAnswer,
          correctAnswerIndex: resultCorrectAnswerIndex,
          isCorrect: resultIsCorrect,
        });
      }
    },
    onError: (error: any) => {
      // Enhanced error handling
      let errorMessage = 'Failed to submit answer. Please try again.';
      
      // Check for different error types
      if (error.response) {
        // Server responded with error
        const status = error.response.status;
        const serverMessage = error.response?.data?.message || 
                             error.response?.data?.error?.message || 
                             error.response?.data?.error;
        
        if (status === 401 || status === 403) {
          errorMessage = 'Authentication error. Please log in again.';
        } else if (status === 400) {
          errorMessage = serverMessage || 'Invalid request. Please check your answer and try again.';
        } else if (status >= 500) {
          errorMessage = 'Server error. Please try again later.';
        } else {
          errorMessage = serverMessage || errorMessage;
        }
      } else if (error.request) {
        // Request made but no response (network error)
        errorMessage = 'Network error: Unable to connect to server. Please check your internet connection and try again.';
      } else if (error.message) {
        // Error in request setup
        if (error.message.includes('timeout') || error.message.includes('TIMEOUT')) {
          errorMessage = 'Request timed out. Please check your connection and try again.';
        } else if (error.message.includes('Network')) {
          errorMessage = 'Network error. Please check your internet connection and try again.';
        } else {
          errorMessage = error.message;
        }
      }
      
      Alert.alert('Submission Failed', errorMessage);
      
      if (__DEV__) {
        console.error('MCQ submission error:', {
          message: error.message,
          code: error.code,
          response: error.response?.data,
          status: error.response?.status,
          request: error.request ? 'Request made' : 'No request',
        });
      }
    },
  });

  const handleBookmark = () => {
    if (__DEV__) {
      console.log('=== handleBookmark CALLED ===');
      console.log('Question:', question);
      console.log('Question ID:', question?.id);
      console.log('Current isBookmarked state:', isBookmarked);
      console.log('Mutation isPending:', bookmarkMutation.isPending);
    }
    
    // Prevent multiple simultaneous bookmark requests
    if (bookmarkMutation.isPending) {
      if (__DEV__) {
        console.log('Bookmark already in progress, skipping...');
      }
      return;
    }
    
    // Validate question ID exists
    if (!question?.id) {
      Alert.alert('Error', 'Question ID is missing. Cannot bookmark.');
      if (__DEV__) {
        console.error('Bookmark failed: question.id is missing', question);
      }
      return;
    }
    
    if (__DEV__) {
      console.log('=== Triggering Bookmark Mutation ===');
      console.log('Question ID:', question.id);
      console.log('Current bookmark state:', isBookmarked);
      console.log('API Endpoint:', `/mcq/questions/${question.id}/bookmark`);
    }
    
    // Trigger the mutation - authentication check happens in the API client
    bookmarkMutation.mutate();
  };

  const handleShare = async () => {
    try {
      const questionText = typeof question.question === 'string' 
        ? question.question 
        : (question.question?.text || question.question?.label || 'MCQ Question');
      const deepLinkUrl = `lifeset://mcq/${question.id}`;
      const webUrl = `https://lifeset.app/mcq/${question.id}`;
      const appStoreUrl = 'https://apps.apple.com/app/lifeset'; // Update with actual app store URL
      const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.lifeset.app'; // Update with actual play store URL
      
      const shareText = `❓ ${questionText}\n\n🧠 Test your knowledge with this MCQ question!\n\n🔗 Try this question: ${webUrl}\n\n📱 Download LifeSet App:\n${appStoreUrl}\n${playStoreUrl}`;
      
      await Share.share({
        message: shareText,
        title: 'MCQ Question',
        url: deepLinkUrl, // iOS
      });
    } catch (error: any) {
      if (error.message !== 'User did not share') {
        Alert.alert('Error', 'Failed to share question.');
      }
    }
  };

  const handleReport = () => {
    // Reporting doesn't require profile completion - users should be able to report issues freely
    setShowReportModal(true);
  };

  const handleReportSubmit = async (feedback: string) => {
    await reportMutation.mutateAsync(feedback);
  };

  const handleAnswerSelect = useCallback((answerIndex: number) => {
    if (!answerSubmitted) {
      setSelectedAnswer(answerIndex);
    }
  }, [answerSubmitted]);

  const handleSubmit = useCallback(() => {
    if (selectedAnswer === null) {
      Alert.alert('Error', 'Please select an answer');
      return;
    }
    // Optimistic update - show loading state immediately
    submitAnswerMutation.mutate();
  }, [selectedAnswer, submitAnswerMutation]);

  const handleViewSolution = () => {
    if (onViewSolution) {
      onViewSolution(question);
    }
  };

  const handleViewArticle = () => {
    if (question.articleId && onViewArticle) {
      onViewArticle(question.articleId);
    }
  };

  // Ensure options is an array and format it properly - memoized for performance
  const options = useMemo(() => {
    return Array.isArray(question.options) 
      ? question.options.map((opt: any) => {
          // If option is already a string, wrap it in an object
          if (typeof opt === 'string') {
            return { text: opt };
          }
          // If option is an object, ensure it has text or label
          return opt && typeof opt === 'object' 
            ? { text: opt.text || opt.label || String(opt), ...opt }
            : { text: String(opt) };
        })
      : [];
  }, [question.options]);
  const imageUrl = question.image || question.thumbnail || question.images?.[0];
  
  // Build category hierarchy: Category > Subcategory > Section
  const getCategoryHierarchy = () => {
    const metadata = question.metadata || {};
    const categoryName = question.category?.name || 
                        (typeof question.category === 'string' ? question.category : '') ||
                        metadata.categoryName || '';
    const subCategoryName = question.subCategory?.name || 
                           metadata.subCategoryName || 
                           metadata.subCategory || '';
    const sectionName = metadata.section || 
                       metadata.sectionName || 
                       metadata.chapterName || 
                       metadata.chapter || '';
    
    const parts: string[] = [];
    if (categoryName) parts.push(categoryName);
    if (subCategoryName) parts.push(subCategoryName);
    if (sectionName) parts.push(sectionName);
    
    return parts.length > 0 ? parts.join(' > ') : 'MCQ';
  };
  
  const categoryHierarchy = getCategoryHierarchy();
  
  // Safely extract category name - ensure it's always a string
  const categoryName = (() => {
    if (question.category) {
      if (typeof question.category === 'string') {
        return question.category;
      }
      if (typeof question.category === 'object' && question.category.name) {
        return String(question.category.name);
      }
    }
    return 'MCQ';
  })();
  const viewCount = question.viewCount || question._count?.views || 0;
  // Use state variables for correctAnswerIndex and isCorrect, fallback to question props
  const finalCorrectAnswerIndex = correctAnswerIndex !== undefined 
    ? correctAnswerIndex 
    : (submittedAnswerResult?.correctAnswerIndex 
        ?? submittedAnswerResult?.correctAnswer 
        ?? question.correctAnswerIndex 
        ?? question.correctAnswer);
  const finalIsCorrect = isCorrect || (submittedAnswerResult?.isCorrect ?? question.isCorrect ?? false);
  const solution = submittedAnswerResult?.solution 
    ?? submittedAnswerResult?.explanation 
    ?? question.solution 
    ?? question.explanation;
  const hasArticle = !!question.articleId;

  return (
    <>
      <Card style={styles.card} variant="default">
        {/* Category Hierarchy on Top */}
        {categoryHierarchy && (
          <Text style={styles.categoryHierarchy} numberOfLines={1}>
            {categoryHierarchy}
          </Text>
        )}
        
        {/* Question */}
        <Text style={styles.question}>
          {typeof question.question === 'string' 
            ? question.question 
            : (question.question?.text || question.question?.label || 'Question not available')}
        </Text>

        {/* Supporting Image */}
        {imageUrl && (
          <FastImage
            source={{
              uri: imageUrl,
              priority: FastImage.priority.normal,
              cache: FastImage.cacheControl.immutable,
            }}
            style={styles.image}
            resizeMode={FastImage.resizeMode.cover}
          />
        )}

        {/* MCQ Options */}
        <View style={styles.optionsContainer}>
          {options.map((option: any, index: number) => {
            const isSelected = selectedAnswer === index;
            // Fix: Only show correct icon if this is the correct answer (not if it's selected)
            const isCorrectOption = answerSubmitted && finalCorrectAnswerIndex !== undefined && finalCorrectAnswerIndex === index;
            // Fix: Only show wrong icon if this was selected AND it's not the correct answer
            const isWrongSelected = answerSubmitted && isSelected && finalCorrectAnswerIndex !== undefined && finalCorrectAnswerIndex !== index;

            let optionStyle: any = styles.option;
            let optionTextStyle: any = styles.optionText;

            if (answerSubmitted && finalCorrectAnswerIndex !== undefined) {
              if (isCorrectOption) {
                // This is the correct answer - always show green
                optionStyle = [styles.option, styles.correctOption];
                optionTextStyle = [styles.optionText, styles.correctOptionText];
              } else if (isWrongSelected) {
                // This was selected but is wrong - show red
                optionStyle = [styles.option, styles.wrongOption];
                optionTextStyle = [styles.optionText, styles.wrongOptionText];
              }
            } else if (isSelected && !answerSubmitted) {
              // Selected but not submitted yet
              optionStyle = [styles.option, styles.selectedOption];
              optionTextStyle = [styles.optionText, styles.selectedOptionText];
            }

            return (
              <TouchableOpacity
                key={index}
                style={optionStyle}
                onPress={() => handleAnswerSelect(index)}
                disabled={answerSubmitted}
                activeOpacity={0.6}
                delayPressIn={0}
              >
                <View style={styles.optionContent}>
                  <View style={styles.optionIndicator}>
                    <Text style={styles.optionLabel}>{String.fromCharCode(65 + index)}</Text>
                  </View>
                  <Text style={optionTextStyle}>
                    {typeof option === 'string' 
                      ? option 
                      : (option?.text || option?.label || `Option ${index + 1}`)}
                  </Text>
                </View>
                {/* Fix: Show icons with proper logic - only one icon per option */}
                {answerSubmitted && isCorrectOption && (
                  <Ionicons name="checkmark-circle" size={28} color={colors.success} />
                )}
                {answerSubmitted && isWrongSelected && !isCorrectOption && (
                  <Ionicons name="close-circle" size={28} color={colors.error} />
                )}
                {isSelected && !answerSubmitted && (
                  <Ionicons name="radio-button-on" size={24} color={colors.primary} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Submit Button */}
        {!answerSubmitted ? (
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={selectedAnswer === null || submitAnswerMutation.isPending}
            style={styles.submitButtonContainer}
            activeOpacity={0.8}
            delayPressIn={0}
          >
            <LinearGradient
              colors={['#FFD700', '#FFA500']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.submitButtonGradient}
            >
              {submitAnswerMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.textPrimary} />
              ) : (
                <Text style={styles.submitButtonText}>Submit Answer</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        ) : (
          <View style={styles.resultContainer}>
            <View style={[styles.resultBadge, finalIsCorrect ? styles.correctBadge : styles.wrongBadge]}>
              <Ionicons
                name={finalIsCorrect ? 'checkmark-circle' : 'close-circle'}
                size={20}
                color={colors.textInverse}
              />
              <Text style={styles.resultText}>
                {finalIsCorrect ? 'Correct!' : 'Incorrect'}
              </Text>
            </View>
            <Text style={styles.resultExplanation}>
              {finalIsCorrect
                ? 'Great job! You got it right.'
                : `The correct answer is: ${
                    finalCorrectAnswerIndex !== undefined && options[finalCorrectAnswerIndex]
                      ? (typeof options[finalCorrectAnswerIndex] === 'string'
                          ? options[finalCorrectAnswerIndex]
                          : (options[finalCorrectAnswerIndex]?.text || options[finalCorrectAnswerIndex]?.label || 'N/A'))
                      : 'N/A'
                  }`}
            </Text>
            {(solution || hasArticle) && (
              <View style={styles.referenceButtons}>
                {solution && (
                  <Button
                    title="View Solution"
                    onPress={handleViewSolution}
                    variant="outline"
                    size="small"
                    style={styles.referenceButton}
                  />
                )}
                {hasArticle && (
                  <Button
                    title="View Article"
                    onPress={handleViewArticle}
                    variant="outline"
                    size="small"
                    style={styles.referenceButton}
                  />
                )}
              </View>
            )}
          </View>
        )}

        {/* Footer with actions */}
        <View style={styles.footer}>
          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleShare}
            >
              <Image
                source={require('../../../assets/icons/share_9318892.png')}
                style={{ width: 20, height: 20 }}
                resizeMode="contain"
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPressIn={() => {
                if (__DEV__) {
                  console.log('=== Bookmark Button Pressed (onPressIn) ===');
                }
              }}
              onPress={() => {
                if (__DEV__) {
                  console.log('=== Bookmark Button Pressed (onPress) ===');
                }
                handleBookmark();
              }}
              disabled={bookmarkMutation.isPending}
              activeOpacity={0.7}
            >
              {bookmarkMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons
                  name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={isBookmarked ? colors.primary : colors.textSecondary}
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleReport}
            >
              <Image
                source={require('../../../assets/icons/Report.png')}
                style={{ width: 20, height: 20 }}
                resizeMode="contain"
              />
            </TouchableOpacity>
          </View>
        </View>
      </Card>

      {/* Report Modal */}
      <ReportModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        onSubmit={handleReportSubmit}
        itemType="mcq"
      />
      
      {/* Profile Completion Modal */}
      <ProfileCompletionModal
        visible={showProfileModal}
        onClose={onCloseProfileModal}
        onCompleteProfile={onCompleteProfile}
        completionCheck={completionCheck}
      />
    </>
  );
});

McqCard.displayName = 'McqCard';

export default McqCard;

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 0, // Remove margin when used in SlideView - padding handled by container
    marginBottom: 0, // Remove margin when used in SlideView
    borderRadius: CARD_BORDER_RADIUS,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg, // Add horizontal padding for better spacing
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
    backgroundColor: colors.surface,
    flex: 1,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  categoryBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 8,
  },
  categoryText: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textPrimary,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  unreadBadge: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  viewCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  viewCount: {
    ...typography.small,
    fontSize: 12,
    color: colors.textSecondary,
  },
  categoryHierarchy: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: typography.fontWeight.medium,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  question: {
    ...typography.h4,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    marginHorizontal: 0,
    paddingHorizontal: 0,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 24,
    width: '100%',
    letterSpacing: 0.1,
  },
  image: {
    width: '100%',
    height: 150,
    borderRadius: 12,
    marginBottom: spacing.sm,
    marginHorizontal: 0,
    backgroundColor: colors.gray100,
  },
  optionsContainer: {
    marginBottom: spacing.md,
    marginHorizontal: 0,
    paddingHorizontal: 0,
    gap: spacing.sm,
    width: '100%',
    flex: 1,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.white,
    width: '100%',
    minHeight: 52,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  selectedOption: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '15',
    borderWidth: 3,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  correctOption: {
    borderColor: colors.success,
    backgroundColor: colors.success + '15',
    borderWidth: 3,
    shadowColor: colors.success,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  wrongOption: {
    borderColor: colors.error,
    backgroundColor: colors.error + '15',
    borderWidth: 3,
    shadowColor: colors.error,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
  },
  optionIndicator: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
    borderWidth: 2,
    borderColor: colors.border,
  },
  optionLabel: {
    ...typography.body,
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
  },
  optionText: {
    ...typography.body,
    fontSize: 15,
    color: colors.textPrimary,
    flex: 1,
    lineHeight: 20,
  },
  selectedOptionText: {
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
  },
  correctOptionText: {
    color: colors.success,
    fontWeight: typography.fontWeight.semiBold,
  },
  wrongOptionText: {
    color: colors.error,
    fontWeight: typography.fontWeight.semiBold,
  },
  submitButtonContainer: {
    marginTop: spacing.md,
    marginBottom: 0,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  submitButtonGradient: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  submitButtonText: {
    ...typography.body,
    fontSize: 16,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    letterSpacing: 0.5,
  },
  resultContainer: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.gray50,
  },
  resultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: spacing.sm,
  },
  correctBadge: {
    backgroundColor: colors.success,
  },
  wrongBadge: {
    backgroundColor: colors.error,
  },
  resultText: {
    ...typography.body,
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
    color: colors.textInverse,
  },
  resultExplanation: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  referenceButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  referenceButton: {
    flex: 1,
    minWidth: 120,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  actionButton: {
    padding: spacing.xs,
  },
});

