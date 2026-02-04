import React, { useState, useEffect, useRef, useMemo } from 'react';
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
import { globalApiClient } from '../../services/api/client';
import Card from '../ui/Card';
import ReportModal from '../ui/ReportModal';
import ProfileCompletionModal from '../ui/ProfileCompletionModal';
import { useProfileCompletion } from '../../hooks/useProfileCompletion';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { CARD_BORDER_RADIUS } from '../../theme/layout';
import { extractImageUrl } from '../../utils/imageUtils';

interface KnowYourselfCardProps {
  question: any;
  onPress: (question: any) => void;
  onViewStart?: (questionId: string) => void;
  onViewEnd?: (questionId: string, duration: number) => void;
  onAnswerSubmitted?: (questionId: string) => void; // Callback when answer is submitted
}

export default function KnowYourselfCard({
  question,
  onPress,
  onViewStart,
  onViewEnd,
  onAnswerSubmitted,
}: KnowYourselfCardProps) {
  const [isBookmarked, setIsBookmarked] = useState(question.isBookmarked || false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const viewStartTime = useRef<number | null>(null);
  const questionStartTime = useRef<number>(Date.now());
  const queryClient = useQueryClient();
  const buttonPressedRef = useRef(false);
  const { checkAndProceed, showModal: showProfileModal, onClose: onCloseProfileModal, onCompleteProfile, completionCheck } = useProfileCompletion();

  // Sync bookmark state with prop changes
  useEffect(() => {
    if (question.isBookmarked !== undefined) {
      setIsBookmarked(question.isBookmarked);
    }
  }, [question.isBookmarked]);

  // Track view start when card becomes visible
  useEffect(() => {
    if (question.id && onViewStart) {
      viewStartTime.current = Date.now();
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
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      
      const endpoint = `/personality/${question.id}/bookmark`;
      
      try {
        const response = await globalApiClient.post(endpoint, {}, {
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        return response;
      } catch (error: any) {
        clearTimeout(timeoutId);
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
      const previousBookmarked = isBookmarked;
      setIsBookmarked(!isBookmarked);
      return { previousBookmarked };
    },
    onSuccess: (response: any, variables, context) => {
      const responseData = response?.data?.data || response?.data || response;
      let bookmarked: boolean;
      if (responseData?.bookmarked !== undefined) {
        bookmarked = responseData.bookmarked;
      } else if (response?.data?.bookmarked !== undefined) {
        bookmarked = response.data.bookmarked;
      } else {
        bookmarked = !context?.previousBookmarked;
      }
      setIsBookmarked(bookmarked);
      queryClient.invalidateQueries({ queryKey: ['personality-quiz'] });
    },
    onError: (error: any, variables, context) => {
      if (context?.previousBookmarked !== undefined) {
        setIsBookmarked(context.previousBookmarked);
      }
      const errorMessage = error?.message || error?.response?.data?.message || error?.response?.data?.error?.message;
      const isCanceled = 
        error?.code === 'ERR_CANCELED' ||
        error?.code === 'ECONNABORTED' ||
        error?.name === 'CanceledError' ||
        error?.name === 'AbortError' ||
        errorMessage?.toLowerCase() === 'canceled' ||
        errorMessage?.toLowerCase().includes('canceled') ||
        errorMessage?.toLowerCase().includes('aborted');
      
      if (!isCanceled) {
        if (errorMessage && (errorMessage.includes('timeout') || errorMessage.includes('timed out'))) {
          Alert.alert('Timeout', 'The bookmark request took too long. Please check your connection and try again.');
        } else if (error?.response?.status === 401 || error?.response?.status === 403) {
          Alert.alert('Authentication Error', 'Please log in again to bookmark items.');
        } else {
          Alert.alert('Error', errorMessage || 'Failed to update bookmark. Please try again.');
        }
      }
    },
  });

  // Report mutation
  const reportMutation = useMutation({
    mutationFn: async (feedback: string) => {
      return globalApiClient.post(`/personality/report`, {
        questionId: question.id,
        feedback,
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

  const handleBookmark = () => {
    if (bookmarkMutation.isPending) return;
    if (!question?.id) {
      Alert.alert('Error', 'Question ID is missing. Cannot bookmark.');
      return;
    }
    bookmarkMutation.mutate();
  };

  const handleShare = async () => {
    try {
      const questionText = question.question || 'Personality Question';
      const plainText = typeof questionText === 'string' ? questionText : (questionText?.text || questionText?.label || 'Personality Question');
      const truncatedText = plainText.substring(0, 200) + '...';
      
      const deepLinkUrl = `lifeset://personality/${question.id}`;
      const webUrl = `https://lifeset.app/personality/${question.id}`;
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

  const handleReport = () => {
    // Reporting doesn't require profile completion - users should be able to report issues freely
    setShowReportModal(true);
  };

  const handleReportSubmit = async (feedback: string) => {
    await reportMutation.mutateAsync(feedback);
  };

  // Submit answer mutation
  const submitAnswerMutation = useMutation({
    mutationFn: async (): Promise<any> => {
      if (selectedAnswer === null) {
        throw new Error('Please select an answer');
      }
      
      const duration = questionStartTime.current > 0
        ? Math.floor((Date.now() - questionStartTime.current) / 1000)
        : 0;
      
      return globalApiClient.post('/personality/submit-answer', {
        questionId: question.id,
        answerIndex: selectedAnswer,
      }, {
        timeout: 30000, // 30 seconds timeout
      });
    },
    onSuccess: () => {
      setIsSubmitted(true);
      setIsBookmarked(question.isBookmarked || false);
      
      // Call onAnswerSubmitted callback if provided (for Daily Digest tracking)
      if (onAnswerSubmitted) {
        onAnswerSubmitted(question.id);
      }
      
      // Don't invalidate queries - keep questions constant until date changes
      // Questions are keyed by date, so they'll refresh automatically when date changes
      // queryClient.invalidateQueries({ queryKey: ['daily-digest-personality'] });
      // queryClient.invalidateQueries({ queryKey: ['personality-quiz'] });
      Alert.alert('Success', 'Your answer has been submitted!');
    },
    onError: (error: any) => {
      const errorMessage = error?.response?.data?.message || error?.message || 'Failed to submit answer. Please try again.';
      Alert.alert('Error', errorMessage);
    },
  });

  const handleAnswerSelect = (answerIndex: number) => {
    if (isSubmitted) return;
    setSelectedAnswer(answerIndex);
  };

  const handleSubmitAnswer = () => {
    if (selectedAnswer === null) {
      Alert.alert('Please Select', 'Please select an answer before submitting.');
      return;
    }
    // Submit answer directly without profile completion check
    submitAnswerMutation.mutate();
  };

  // Get question text - only use question field, not title/heading to avoid duplicates
  const questionText = typeof question.question === 'string' 
    ? question.question 
    : (question.question?.text || question.question?.label || 'Personality Question');
  
  // Get options
  const options = question.options || question.answers || [];
  
  // Get preview text (first 60 words) - only if no options are shown inline
  const getPreviewText = () => {
    if (options.length > 0) return null; // Don't show preview if showing options
    const words = questionText.split(/\s+/);
    const previewWords = words.slice(0, 60);
    return previewWords.join(' ') + (words.length > 60 ? '...' : '');
  };

  const previewText = getPreviewText();
  
  // Get image URL - prioritize imageUrl from API response
  const imageUrl = useMemo(() => {
    if (!question) return null;
    
    // First, check imageUrl directly from API response (as per backend structure)
    if (question.imageUrl && typeof question.imageUrl === 'string' && question.imageUrl.trim()) {
      const normalized = extractImageUrl(question, ['imageUrl']);
      if (__DEV__) {
        console.log('🖼️ [KnowYourselfCard] Found imageUrl from API:', {
          raw: question.imageUrl,
          normalized,
          questionId: question.id,
        });
      }
      return normalized;
    }
    
    // Fallback to utility function for other possible fields
    const extracted = extractImageUrl(question, ['questionImage', 'image', 'thumbnail']);
    if (__DEV__ && extracted) {
      console.log('🖼️ [KnowYourselfCard] Using fallback image field:', {
        extracted,
        questionId: question.id,
        hasImageUrl: !!question.imageUrl,
      });
    }
    return extracted;
  }, [question?.id, question?.imageUrl, question?.image, question?.thumbnail, question?.metadata, question?.images]);
  
  // Log API response structure for debugging
  useEffect(() => {
    if (__DEV__ && question) {
      console.log('📋 [KnowYourselfCard] API Response Structure:', {
        questionId: question.id,
        hasImageUrl: !!question.imageUrl,
        imageUrl: question.imageUrl,
        imageUrlType: typeof question.imageUrl,
        extractedImageUrl: imageUrl,
        allFields: Object.keys(question),
      });
    }
  }, [question?.id, question?.imageUrl]);
  
  const isAnswered = question.isAnswered === true || question.answeredAt !== undefined || isSubmitted;

  return (
    <>
      <Card 
        style={styles.card} 
        variant="default"
      >
        <View style={styles.cardContent}>
          {/* Category Name on Top - Only show once */}
          <Text style={styles.categoryName}>Know Yourself</Text>

          {/* Image - Render only if imageUrl exists (as per backend API structure) */}
          {imageUrl ? (
            <FastImage
              source={{
                uri: imageUrl,
                priority: FastImage.priority.normal,
              }}
              style={styles.image}
              resizeMode={FastImage.resizeMode.cover}
              defaultSource={require('../../../assets/icons/background.png')}
              onError={(error) => {
                if (__DEV__) {
                  console.error('❌ [KnowYourselfCard] Image load error:', {
                    imageUrl,
                    questionId: question.id,
                    error: error?.nativeEvent || error,
                  });
                }
                // Image will not render on error - FastImage handles this gracefully
              }}
              onLoad={() => {
                if (__DEV__) {
                  console.log('✅ [KnowYourselfCard] Image loaded successfully:', imageUrl);
                }
              }}
              onLoadStart={() => {
                if (__DEV__) {
                  console.log('🔄 [KnowYourselfCard] Image load started:', imageUrl);
                }
              }}
            />
          ) : null}

          {/* Question Title - Only show question text, not duplicate title/heading */}
          <Text style={styles.title} numberOfLines={options.length > 0 ? 5 : 4}>
            {questionText}
          </Text>

          {/* Description Text - Only if no options */}
          {previewText && (
            <Text style={styles.previewText}>
              {previewText}
            </Text>
          )}

          {/* Answer Options - Show inline if available */}
          {options.length > 0 && (
            <View style={styles.optionsContainer}>
              {options.map((option: any, index: number) => {
                const optionText = typeof option === 'string' 
                  ? option 
                  : (option.text || option.label || option.answer || `Option ${index + 1}`);
                const isSelected = selectedAnswer === index;
                const isDisabled = isSubmitted || isAnswered;
                
                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.optionButton,
                      isSelected && styles.optionButtonSelected,
                      isDisabled && styles.optionButtonDisabled,
                    ]}
                    onPress={() => handleAnswerSelect(index)}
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

          {/* Submit Button - Only show if options are available and not submitted */}
          {options.length > 0 && !isSubmitted && !isAnswered && (
            <TouchableOpacity
              style={[
                styles.submitButton,
                (selectedAnswer === null || submitAnswerMutation.isPending) && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmitAnswer}
              disabled={selectedAnswer === null || submitAnswerMutation.isPending}
              activeOpacity={0.7}
            >
              {submitAnswerMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.submitButtonText}>Submit Answer</Text>
              )}
            </TouchableOpacity>
          )}

          {/* Success Message - Show if submitted */}
          {isSubmitted && (
            <View style={styles.successContainer}>
              <Ionicons name="checkmark-circle" size={24} color={colors.success} />
              <Text style={styles.successText}>Answer submitted successfully!</Text>
            </View>
          )}

          {/* Footer with actions */}
          <View style={styles.footer}>
            {/* Icons on the left */}
            <View style={styles.actionsContainer}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleShare()}
              >
                <Image
                  source={require('../../../assets/icons/share_9318892.png')}
                  style={{ width: 20, height: 20 }}
                  resizeMode="contain"
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleBookmark()}
                disabled={bookmarkMutation.isPending}
                activeOpacity={0.7}
              >
                {bookmarkMutation.isPending ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Image
                    source={require('../../../assets/icons/bookmark.png')}
                    style={{ 
                      width: 20, 
                      height: 20, 
                      tintColor: isBookmarked ? colors.warning : colors.textSecondary,
                      opacity: isBookmarked ? 1 : 0.5
                    }}
                    resizeMode="contain"
                  />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleReport()}
              >
                <Image
                  source={require('../../../assets/icons/Report.png')}
                  style={{ width: 20, height: 20 }}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            </View>

            {/* Answer Button on the right - Only show if no inline options or if already answered */}
            {(options.length === 0 || isSubmitted || isAnswered) && (
              <TouchableOpacity
                style={styles.readMoreButton}
                onPress={() => {
                  buttonPressedRef.current = true;
                  onPress(question);
                  buttonPressedRef.current = false;
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.readMoreText}>
                  {isSubmitted || isAnswered ? 'View Details' : 'Answer'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Card>

      {/* Report Modal */}
      <ReportModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        onSubmit={handleReportSubmit}
        itemType="personality"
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
}

const styles = StyleSheet.create({
  card: {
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
    flex: 1,
    minHeight: 0,
  },
  categoryName: {
    ...typography.h4,
    fontSize: 14,
    fontWeight: typography.fontWeight.bold,
    color: '#000000',
    marginBottom: spacing.sm,
  },
  image: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: spacing.md,
    backgroundColor: colors.gray100,
  },
  title: {
    ...typography.h4,
    fontSize: 16,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    fontWeight: typography.fontWeight.bold,
    lineHeight: 22,
  },
  previewText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.md,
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
  readMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.warning + '10',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.warning + '30',
  },
  readMoreText: {
    ...typography.body,
    color: colors.black,
    fontWeight: typography.fontWeight.semiBold,
    fontSize: 13,
    marginRight: spacing.xs,
  },
});
