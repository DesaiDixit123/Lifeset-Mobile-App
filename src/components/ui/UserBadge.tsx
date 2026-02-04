import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

export interface BadgeTier {
  id: string;
  name: string;
  description: string;
  daysRequired: number;
  icon: string;
  color: string;
}

export const BADGE_TIERS: BadgeTier[] = [
  {
    id: 'rookie',
    name: 'Rookie',
    description: 'Every legend starts as a rookie.',
    daysRequired: 30,
    icon: 'star-outline',
    color: colors.gray500,
  },
  {
    id: 'explorer',
    name: 'Explorer',
    description: 'Curiosity drives the journey.',
    daysRequired: 60,
    icon: 'compass-outline',
    color: colors.info,
  },
  {
    id: 'adventurer',
    name: 'Adventurer',
    description: 'Daring to go beyond the limits.',
    daysRequired: 90,
    icon: 'rocket-outline',
    color: colors.warning,
  },
  {
    id: 'elite',
    name: 'Elite',
    description: 'Excellence is your standard.',
    daysRequired: 120,
    icon: 'diamond-outline',
    color: colors.primary,
  },
  {
    id: 'champion',
    name: 'Champion',
    description: 'Victory through dedication.',
    daysRequired: 150,
    icon: 'trophy-outline',
    color: colors.success,
  },
  {
    id: 'legend',
    name: 'Legend',
    description: 'Your journey inspires others.',
    daysRequired: 180,
    icon: 'flame-outline',
    color: colors.error,
  },
];

interface UserBadgeProps {
  currentBadge: BadgeTier | null;
  daysActive: number;
  showProgress?: boolean;
}

export default function UserBadge({ currentBadge, daysActive, showProgress = true }: UserBadgeProps) {
  // Find current badge tier
  const getCurrentBadgeTier = (): BadgeTier | null => {
    if (!currentBadge) {
      // Find the highest badge tier the user qualifies for
      for (let i = BADGE_TIERS.length - 1; i >= 0; i--) {
        if (daysActive >= BADGE_TIERS[i].daysRequired) {
          return BADGE_TIERS[i];
        }
      }
      return null;
    }
    return currentBadge;
  };

  // Find next badge tier
  const getNextBadgeTier = (): BadgeTier | null => {
    const current = getCurrentBadgeTier();
    if (!current) {
      return BADGE_TIERS[0];
    }
    const currentIndex = BADGE_TIERS.findIndex((tier) => tier.id === current.id);
    if (currentIndex < BADGE_TIERS.length - 1) {
      return BADGE_TIERS[currentIndex + 1];
    }
    return null; // Already at highest tier
  };

  const badgeTier = getCurrentBadgeTier();
  const nextBadgeTier = getNextBadgeTier();
  const progress = badgeTier
    ? Math.min(100, (daysActive / badgeTier.daysRequired) * 100)
    : nextBadgeTier
    ? Math.min(100, (daysActive / nextBadgeTier.daysRequired) * 100)
    : 0;

  if (!badgeTier && !nextBadgeTier) {
    return null;
  }

  return (
    <View style={styles.container}>
      {badgeTier ? (
        <>
          <View style={[styles.badgeIconContainer, { backgroundColor: badgeTier.color + '20' }]}>
            <Ionicons name={badgeTier.icon as any} size={48} color={badgeTier.color} />
          </View>
          <Text style={styles.badgeName}>{badgeTier.name}</Text>
          <Text style={styles.badgeDescription}>{badgeTier.description}</Text>
          <View style={styles.statsContainer}>
            <Text style={styles.statsText}>{daysActive} days active</Text>
          </View>
        </>
      ) : (
        <>
          <View style={[styles.badgeIconContainer, { backgroundColor: colors.gray200 }]}>
            <Ionicons name="lock-closed-outline" size={48} color={colors.textTertiary} />
          </View>
          <Text style={styles.badgeName}>No Badge Yet</Text>
          {nextBadgeTier && (
            <>
              <Text style={styles.badgeDescription}>
                {nextBadgeTier.daysRequired - daysActive} more days to unlock {nextBadgeTier.name}
              </Text>
              {showProgress && (
                <View style={styles.progressContainer}>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${progress}%`, backgroundColor: nextBadgeTier.color },
                      ]}
                    />
                  </View>
                  <Text style={styles.progressText}>{Math.round(progress)}%</Text>
                </View>
              )}
            </>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: spacing.lg,
  },
  badgeIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  badgeName: {
    ...typography.h2,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.xs,
  },
  badgeDescription: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
    fontStyle: 'italic',
  },
  statsContainer: {
    marginTop: spacing.sm,
  },
  statsText: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: typography.fontWeight.semiBold,
  },
  progressContainer: {
    width: '100%',
    marginTop: spacing.md,
  },
  progressBar: {
    height: 8,
    backgroundColor: colors.gray200,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressText: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

