import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import Card from '../../components/ui/Card';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS, BUTTON_BORDER_RADIUS } from '../../theme/layout';

export default function MentorsScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);

  const { data: mentors, isLoading, refetch } = useQuery({
    queryKey: ['mentors'],
    queryFn: async () => {
      const response = await globalApiClient.get('/mentors');
      return response.data.data || response.data;
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  if (isLoading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Industry Mentors</Text>
          <Text style={styles.headerSubtitle}>Connect with experienced professionals</Text>
        </View>
        {mentors && mentors.length > 0 ? (
          mentors.map((mentor: any) => (
            <Card
              key={mentor.id}
              style={styles.mentorCard}
              onPress={() => navigation.navigate('MentorDetail', { mentorId: mentor.id })}
              variant="default"
            >
              <View style={styles.mentorHeader}>
                {mentor.profileImage ? (
                  <Image source={{ uri: mentor.profileImage }} style={styles.avatarImage} />
                ) : (
                  <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary }]}>
                    <Text style={styles.avatarText}>
                      {mentor.name?.charAt(0).toUpperCase() || 'M'}
                    </Text>
                  </View>
                )}
                <View style={styles.mentorInfo}>
                  <Text style={styles.mentorName}>{mentor.name || 'Industry Mentor'}</Text>
                  <Text style={styles.mentorTitle}>{mentor.title || 'Senior Professional'}</Text>
                  <Text style={styles.mentorCompany}>{mentor.company || 'Industry Expert'}</Text>
                </View>
              </View>
              {mentor.bio && (
                <Text style={styles.mentorBio} numberOfLines={3}>
                  {mentor.bio}
                </Text>
              )}
              {mentor.expertise && mentor.expertise.length > 0 && (
                <View style={styles.expertiseContainer}>
                  {mentor.expertise.slice(0, 3).map((skill: string, index: number) => (
                    <View
                      key={index}
                      style={[styles.expertiseTag, { backgroundColor: colors.primary }]}
                    >
                      <Text style={styles.expertiseText}>{skill}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="person-circle-outline" size={64} color={colors.textTertiary} />
            <Text style={styles.emptyText}>No mentors available</Text>
          </View>
        )}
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
  mentorCard: {
    marginHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
    borderRadius: CARD_BORDER_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  mentorHeader: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginRight: spacing.md,
  },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginRight: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    ...typography.h3,
    fontSize: 32,
    color: colors.textInverse,
    fontWeight: typography.fontWeight.bold,
  },
  mentorInfo: {
    flex: 1,
  },
  mentorName: {
    ...typography.h4,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  mentorTitle: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  mentorCompany: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  mentorBio: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  expertiseContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  expertiseTag: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: BUTTON_BORDER_RADIUS,
  },
  expertiseText: {
    ...typography.small,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.textInverse,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: spacing['5xl'],
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.base,
  },
});

