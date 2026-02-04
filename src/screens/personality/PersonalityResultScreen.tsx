import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';

export default function PersonalityResultScreen({ navigation }: any) {
  const route = useRoute();
  const result = route.params?.result || {};

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Your Personality Profile</Text>
          <Text style={styles.headerSubtitle}>Know Yourself Better</Text>
        </View>

        <Card style={styles.resultCard} variant="default">
          <Text style={styles.resultType}>{result.personalityType || 'Analyst'}</Text>
          <Text style={styles.resultDescription}>
            {result.description || 'You are a logical and analytical thinker who enjoys solving complex problems.'}
          </Text>
        </Card>

        {result.traits && result.traits.length > 0 && (
          <View style={styles.traitsSection}>
            <Text style={styles.sectionTitle}>Your Traits</Text>
            {result.traits.map((trait: any, index: number) => (
              <Card key={index} style={styles.traitCard} variant="default">
                <Text style={styles.traitName}>{trait.name}</Text>
                <View style={styles.traitBar}>
                  <View style={[styles.traitFill, { width: `${trait.score || 0}%`, backgroundColor: colors.primary }]} />
                </View>
                <Text style={styles.traitScore}>{trait.score || 0}%</Text>
              </Card>
            ))}
          </View>
        )}

        {result.recommendations && (
          <View style={styles.recommendationsSection}>
            <Text style={styles.sectionTitle}>Career Recommendations</Text>
            {result.recommendations.map((rec: string, index: number) => (
              <Card key={index} style={styles.recommendationCard} variant="default">
                <View style={styles.recommendationRow}>
                  <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                  <Text style={styles.recommendationText}>{rec}</Text>
                </View>
              </Card>
            ))}
          </View>
        )}

        <Button
          title="Share Results"
          onPress={() => {
            // Share functionality
          }}
          variant="primary"
          style={styles.shareButton}
        />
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
  header: {
    padding: spacing.xl,
    paddingTop: spacing['2xl'],
    paddingBottom: spacing.xl,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  resultCard: {
    margin: layout.screenPadding,
    marginTop: spacing.md,
    alignItems: 'center',
  },
  resultType: {
    ...typography.h1,
    fontSize: 28,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  resultDescription: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  traitsSection: {
    marginHorizontal: layout.screenPadding,
    marginBottom: spacing.base,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  traitCard: {
    marginBottom: spacing.md,
  },
  traitName: {
    ...typography.bodyBold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  traitBar: {
    height: 8,
    backgroundColor: colors.gray200,
    borderRadius: 4,
    marginBottom: spacing.xs / 2,
    overflow: 'hidden',
  },
  traitFill: {
    height: '100%',
    borderRadius: 4,
  },
  traitScore: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  recommendationsSection: {
    marginHorizontal: layout.screenPadding,
    marginBottom: spacing.base,
  },
  recommendationCard: {
    marginBottom: spacing.md,
  },
  recommendationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  recommendationText: {
    ...typography.body,
    color: colors.textPrimary,
    flex: 1,
  },
  shareButton: {
    margin: layout.screenPadding,
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
});

