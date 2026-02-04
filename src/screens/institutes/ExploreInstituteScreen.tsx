import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import Input from '../../components/ui/Input';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing, layout } from '../../theme/spacing';

export default function ExploreInstituteScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { data: institutes, isLoading, refetch } = useQuery({
    queryKey: ['institutes', searchQuery],
    queryFn: async () => {
      const response = await globalApiClient.get('/institutes', {
        params: { search: searchQuery || undefined },
      });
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
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Explore Institutes</Text>
          <Text style={styles.headerSubtitle}>Discover educational institutions</Text>
          <Input
            placeholder="Search institutes..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            leftIcon={<Ionicons name="search-outline" size={20} color={colors.gray400} />}
            style={styles.searchInput}
          />
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {institutes && institutes.length > 0 ? (
            institutes.map((institute: any) => (
              <Card
                key={institute.id}
                style={styles.instituteCard}
                onPress={() => navigation.navigate('InstituteDetail', { instituteId: institute.id })}
                variant="default"
              >
                <View style={styles.instituteHeader}>
                  <View style={[styles.instituteIcon, { backgroundColor: colors.primary }]}>
                    <Ionicons name="school" size={28} color={colors.textInverse} />
                  </View>
                  <View style={styles.instituteInfo}>
                    <Text style={styles.instituteName}>{institute.name}</Text>
                    {institute.city && institute.state && (
                      <View style={styles.locationRow}>
                        <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
                        <Text style={styles.instituteLocation}>
                          {institute.city}, {institute.state}
                        </Text>
                      </View>
                    )}
                    {institute.code && (
                      <Text style={styles.instituteCode}>Code: {institute.code}</Text>
                    )}
                  </View>
                </View>
                {institute._count && (
                  <View style={styles.instituteStats}>
                    <View style={styles.statItem}>
                      <Text style={styles.statValue}>{institute._count.students || 0}</Text>
                      <Text style={styles.statLabel}>Students</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Text style={styles.statValue}>{institute._count.courses || 0}</Text>
                      <Text style={styles.statLabel}>Courses</Text>
                    </View>
                  </View>
                )}
                <Button
                  title="View Details"
                  onPress={() => navigation.navigate('InstituteDetail', { instituteId: institute.id })}
                  variant="secondary"
                  size="small"
                  style={styles.viewButton}
                />
              </Card>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="school-outline" size={64} color={colors.textTertiary} />
              <Text style={styles.emptyText}>No institutes found</Text>
            </View>
          )}
        </ScrollView>
      </View>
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
    marginBottom: spacing.md,
  },
  searchInput: {
    backgroundColor: colors.white,
    marginTop: spacing.sm,
  },
  content: {
    flex: 1,
  },
  instituteCard: {
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.base,
  },
  instituteHeader: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  instituteIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  instituteInfo: {
    flex: 1,
  },
  instituteName: {
    ...typography.h4,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs / 2,
  },
  instituteLocation: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  instituteCode: {
    ...typography.small,
    color: colors.textTertiary,
  },
  instituteStats: {
    flexDirection: 'row',
    gap: spacing['2xl'],
    marginBottom: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    ...typography.h3,
    fontSize: 20,
    color: colors.textPrimary,
    marginBottom: spacing.xs / 2,
  },
  statLabel: {
    ...typography.small,
    color: colors.textSecondary,
  },
  viewButton: {
    marginTop: spacing.sm,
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
    marginTop: spacing.md,
  },
});

