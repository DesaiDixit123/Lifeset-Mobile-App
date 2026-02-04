import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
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

export default function MentorDetailScreen({ navigation, route }: any) {
  const { mentorId } = route.params;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const { data: mentor, isLoading } = useQuery({
    queryKey: ['mentor-detail', mentorId],
    queryFn: async () => {
      const response = await globalApiClient.get(`/mentors/${mentorId}`);
      return response.data.data || response.data;
    },
  });

  const connectMutation = useMutation({
    mutationFn: () => globalApiClient.post(`/mentors/${mentorId}/connect`),
    onSuccess: () => {
      Alert.alert('Success', 'Connection request sent successfully!');
      queryClient.invalidateQueries({ queryKey: ['mentor-detail', mentorId] });
    },
    onError: (error: any) => {
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to send connection request.'
      );
    },
  });

  const handleConnect = () => {
    Alert.alert(
      'Connect with Mentor',
      'Send a connection request to this mentor?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Connect',
          onPress: () => connectMutation.mutate(),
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

  if (!mentor) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="person-circle-outline" size={64} color={colors.textTertiary} />
        <Text style={styles.emptyText}>Mentor not found</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            {mentor.profileImage ? (
              <Image source={{ uri: mentor.profileImage }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>
                  {mentor.name?.charAt(0).toUpperCase() || 'M'}
                </Text>
              </View>
            )}
          </View>
          <Text style={styles.name}>{mentor.name || 'Industry Mentor'}</Text>
          <Text style={styles.title}>{mentor.title || 'Senior Professional'}</Text>
          <Text style={styles.company}>{mentor.company || 'Industry Expert'}</Text>
        </View>

        {/* Bio */}
        {mentor.bio && (
          <Card style={styles.section} variant="default">
            <Text style={styles.sectionTitle}>About</Text>
            <Text style={styles.bio}>{mentor.bio}</Text>
          </Card>
        )}

        {/* Expertise */}
        {mentor.expertise && mentor.expertise.length > 0 && (
          <Card style={styles.section} variant="default">
            <Text style={styles.sectionTitle}>Areas of Expertise</Text>
            <View style={styles.expertiseContainer}>
              {mentor.expertise.map((skill: string, index: number) => (
                <View
                  key={index}
                  style={[styles.expertiseTag, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.expertiseText}>{skill}</Text>
                </View>
              ))}
            </View>
          </Card>
        )}

        {/* Experience */}
        {mentor.experience && (
          <Card style={styles.section} variant="default">
            <Text style={styles.sectionTitle}>Experience</Text>
            <Text style={styles.experienceText}>{mentor.experience}</Text>
          </Card>
        )}

        {/* Education */}
        {mentor.education && (
          <Card style={styles.section} variant="default">
            <Text style={styles.sectionTitle}>Education</Text>
            <View style={styles.detailItem}>
              <Ionicons name="school-outline" size={20} color={colors.primary} />
              <Text style={styles.educationText}>{mentor.education}</Text>
            </View>
          </Card>
        )}

        {/* Contact Info */}
        {mentor.email && (
          <Card style={styles.section} variant="default">
            <Text style={styles.sectionTitle}>Contact</Text>
            <View style={styles.detailItem}>
              <Ionicons name="mail-outline" size={20} color={colors.primary} />
              <Text style={styles.contactText}>{mentor.email}</Text>
            </View>
          </Card>
        )}

        {/* Connect Button */}
        <View style={styles.footer}>
          <Button
            title="Connect with Mentor"
            onPress={handleConnect}
            loading={connectMutation.isPending}
            disabled={connectMutation.isPending}
            variant="primary"
            style={styles.connectButton}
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
  header: {
    padding: spacing.xl,
    paddingTop: spacing['2xl'],
    paddingBottom: spacing.xl,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatarContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: spacing.base,
    overflow: 'hidden',
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    ...typography.h1,
    fontSize: 48,
    color: colors.textInverse,
  },
  name: {
    ...typography.h1,
    fontSize: 28,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  title: {
    ...typography.h4,
    color: colors.textSecondary,
    marginBottom: spacing.xs / 2,
  },
  company: {
    ...typography.body,
    color: colors.textSecondary,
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
  bio: {
    ...typography.body,
    color: colors.textSecondary,
  },
  expertiseContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  expertiseTag: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderRadius: 16,
  },
  expertiseText: {
    ...typography.captionBold,
    color: colors.textInverse,
  },
  experienceText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  educationText: {
    ...typography.body,
    color: colors.textSecondary,
    flex: 1,
  },
  contactText: {
    ...typography.body,
    color: colors.textPrimary,
    flex: 1,
  },
  footer: {
    padding: layout.screenPadding,
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  connectButton: {
    marginTop: spacing.sm,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
});

