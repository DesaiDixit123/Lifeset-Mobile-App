import { useEffect, useRef } from 'react';
import { globalApiClient } from '../services/api/client';
import { useQueryClient } from '@tanstack/react-query';

interface EngagementTrackingOptions {
  cardId: string;
  type: 'CARD_VIEW' | 'MCQ_ATTEMPT';
  minDuration?: number; // Minimum duration in seconds for CARD_VIEW
  onEngagementTracked?: () => void;
}

/**
 * Hook to track engagement with Daily Digest content
 * Tracks card view duration (20+ seconds) or MCQ attempts
 */
export function useEngagementTracking({
  cardId,
  type,
  minDuration = 20,
  onEngagementTracked,
}: EngagementTrackingOptions) {
  const startTime = useRef<number | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const queryClient = useQueryClient();
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (type === 'CARD_VIEW' && cardId) {
      // Start tracking when component mounts
      startTime.current = Date.now();

      // Set timeout to track engagement after minimum duration
      timeoutRef.current = setTimeout(() => {
        if (startTime.current) {
          const duration = Math.floor((Date.now() - startTime.current) / 1000);
          if (duration >= minDuration) {
            trackEngagement(cardId, duration, type, true);
            if (onEngagementTracked) {
              onEngagementTracked();
            }
          }
        }
      }, minDuration * 1000);
    }

    return () => {
      // Cleanup on unmount
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (startTime.current && type === 'CARD_VIEW') {
        const duration = Math.floor((Date.now() - startTime.current) / 1000);
        if (duration >= minDuration) {
          trackEngagement(cardId, duration, type, true);
        }
      }
    };
  }, [cardId, type, minDuration]);

  const trackEngagement = async (
    id: string,
    duration: number,
    engagementType: 'CARD_VIEW' | 'MCQ_ATTEMPT',
    isComplete: boolean
  ) => {
    try {
      await globalApiClient.post('/performance/daily-digest/engagement', {
        cardId: id,
        duration,
        type: engagementType,
        date: today,
        isComplete,
      });
      queryClient.invalidateQueries({ queryKey: ['weekly-performance-meter'] });
    } catch (error) {
      if (__DEV__) {
        console.error('Error tracking engagement:', error);
      }
    }
  };

  const trackMCQAttempt = async (isCorrect: boolean) => {
    if (cardId) {
      await trackEngagement(cardId, 0, 'MCQ_ATTEMPT', isCorrect);
      if (onEngagementTracked) {
        onEngagementTracked();
      }
    }
  };

  return {
    trackMCQAttempt,
  };
}

