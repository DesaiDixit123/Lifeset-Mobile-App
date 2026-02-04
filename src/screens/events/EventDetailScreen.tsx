import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { extractImageUrl } from '../../utils/imageUtils';

export default function EventDetailScreen({ navigation, route }: any) {
  const { eventId } = route.params;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: event, isLoading } = useQuery({
    queryKey: ['event-detail', eventId],
    queryFn: async () => {
      // Try CMS endpoint first to get full event data with image
      try {
        const cmsResponse = await globalApiClient.get(`/cms/college-events/${eventId}`);
        if (cmsResponse.data?.data || cmsResponse.data) {
          return cmsResponse.data.data || cmsResponse.data;
        }
      } catch (err) {
        // Fallback to feeds endpoint if CMS endpoint fails
      }
      
      // Fallback to feeds endpoint
      const response = await globalApiClient.get(`/feeds/${eventId}`);
      return response.data.data || response.data;
    },
  });

  const interestedMutation = useMutation({
    mutationFn: async () => {
      // Prepare request body with optional interestedAt timestamp
      const requestBody = {
        interestedAt: new Date().toISOString(),
      };
      
      // Try CMS college-events endpoint first (since event is from /cms/college-events)
      try {
        const response = await globalApiClient.post(`/cms/college-events/${eventId}/register`, requestBody);
        return response;
      } catch (cmsError: any) {
        // If CMS endpoint fails, try feeds endpoint as fallback
        console.log('[EventDetail] CMS register endpoint failed, trying feeds endpoint:', cmsError.message);
        const response = await globalApiClient.post(`/feeds/${eventId}/register`, requestBody);
        return response;
      }
    },
    onSuccess: async (response) => {
      // Capture the response
      console.log('[EventDetail] ✅ Registration successful! Response:', JSON.stringify(response.data, null, 2));
      Alert.alert('Success', 'You have marked your interest in this event!');
      
      // Invalidate and refetch queries to update UI
      console.log('[EventDetail] 🔄 Invalidating queries...');
      await queryClient.invalidateQueries({ queryKey: ['event-detail', eventId] });
      await queryClient.invalidateQueries({ queryKey: ['college-events'] });
      // Invalidate registered event IDs so both Explore and Registered tabs refresh
      await queryClient.invalidateQueries({ queryKey: ['registered-event-ids'] });
      
      // Force refetch to ensure data is fresh
      console.log('[EventDetail] 🔄 Refetching queries...');
      await queryClient.refetchQueries({ queryKey: ['college-events'] });
      await queryClient.refetchQueries({ queryKey: ['event-detail', eventId] });
      await queryClient.refetchQueries({ queryKey: ['registered-event-ids'] });
      
      console.log('[EventDetail] ✅ Queries refreshed. Both Explore and Registered tabs should update.');
    },
    onError: (error: any) => {
      console.error('[EventDetail] Registration error:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to mark interest. Please try again.'
      );
    },
  });

  // Get event image from CMS - must be called before any early returns (Rules of Hooks)
  const eventImageUrl = useMemo(() => {
    if (!event) return null;
    return extractImageUrl(event, ['image', 'imageUrl', 'thumbnail', 'eventImage']);
  }, [event?.id, event?.image, event?.imageUrl, event?.thumbnail, event?.metadata]);

  const handleInterested = () => {
    Alert.alert(
      'Mark Interest',
      'Are you interested in this event?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Interested',
          onPress: () => interestedMutation.mutate(),
        },
      ]
    );
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="calendar-outline" size={64} color={colors.textTertiary} />
        <Text style={styles.emptyText}>Event not found</Text>
      </View>
    );
  }

  const eventDate = event.metadata?.eventDate
    ? new Date(event.metadata.eventDate)
    : new Date(event.createdAt);
  const isInterested = event.registrations?.some((reg: any) => reg.userId === user?.id);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Event Image at the top */}
        {eventImageUrl ? (
          <Image 
            source={{ uri: eventImageUrl }} 
            style={styles.eventHeaderImage}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.eventHeaderImagePlaceholder, { backgroundColor: colors.primary }]}>
            <Ionicons name="image-outline" size={48} color={colors.textInverse} />
          </View>
        )}

        {/* Event Name */}
        <View style={styles.eventTitleContainer}>
          <Text style={styles.eventTitle}>{event.title}</Text>
        </View>

        {/* Description */}
        <Card style={styles.section} variant="default">
          <Text style={styles.sectionTitle}>Event Description</Text>
          <Text style={styles.description}>{event.description}</Text>
        </Card>

        {/* Event Details */}
        <Card style={styles.section} variant="default">
          <Text style={styles.sectionTitle}>Event Details</Text>
          {event.metadata?.location && (
            <View style={styles.detailItem}>
              <Ionicons name="location" size={20} color={colors.primary} />
              <Text style={styles.detailText}>{event.metadata.location}</Text>
            </View>
          )}
          <View style={styles.detailItem}>
            <Ionicons name="calendar" size={20} color={colors.primary} />
            <Text style={styles.detailText}>
              {eventDate.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Ionicons name="time" size={20} color={colors.primary} />
            <Text style={styles.detailText}>
              {eventDate.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
          {event.metadata?.duration && (
            <View style={styles.detailItem}>
              <Ionicons name="hourglass-outline" size={20} color={colors.primary} />
              <Text style={styles.detailText}>{event.metadata.duration}</Text>
            </View>
          )}
          {event._count?.registrations !== undefined && (
            <View style={styles.detailItem}>
              <Ionicons name="people" size={20} color={colors.primary} />
              <Text style={styles.detailText}>
                {event._count.registrations} registered
              </Text>
            </View>
          )}
        </Card>

        {/* Additional Info */}
        {event.metadata?.additionalInfo && (
          <Card style={styles.section} variant="default">
            <Text style={styles.sectionTitle}>Additional Information</Text>
            <Text style={styles.additionalInfo}>{event.metadata.additionalInfo}</Text>
          </Card>
        )}

        {/* Interested Button */}
        <View style={styles.footer}>
          <Button
            title={isInterested ? 'Already Interested' : 'Interested'}
            onPress={handleInterested}
            loading={interestedMutation.isPending}
            disabled={isInterested || interestedMutation.isPending}
            variant="primary"
            style={styles.registerButton}
          />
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventHeaderImage: {
    width: '100%',
    height: 250,
    backgroundColor: colors.gray100,
  },
  eventHeaderImagePlaceholder: {
    width: '100%',
    height: 250,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  eventTitleContainer: {
    padding: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  eventTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  section: {
    margin: layout.screenPadding,
    marginTop: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'justify', // Justify alignment
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  detailText: {
    ...typography.body,
    color: colors.textSecondary,
    flex: 1,
  },
  additionalInfo: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'justify', // Justify alignment
  },
  footer: {
    padding: layout.screenPadding,
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  registerButton: {
    marginTop: spacing.sm,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

