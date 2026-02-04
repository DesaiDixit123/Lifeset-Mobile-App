import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import RegisteredEventsTab from './tabs/RegisteredEventsTab';
import ExploreEventsTab from './tabs/ExploreEventsTab';

type TabType = 'Registered' | 'Explore';

export default function CollegeEventsTabs({ navigation }: any) {
  const [activeTab, setActiveTab] = useState<TabType>('Explore');

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Registered':
        return <RegisteredEventsTab navigation={navigation} />;
      case 'Explore':
        return <ExploreEventsTab navigation={navigation} />;
      default:
        return <ExploreEventsTab navigation={navigation} />;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Tab Content */}
      <View style={styles.content}>
        {renderTabContent()}
      </View>

      {/* Bottom Navbar */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={[styles.navItem, activeTab === 'Registered' && styles.activeNavItem]}
          onPress={() => setActiveTab('Registered')}
          activeOpacity={0.7}
        >
          <Ionicons 
            name={activeTab === 'Registered' ? 'calendar' : 'calendar-outline'} 
            size={24} 
            color={activeTab === 'Registered' ? colors.primary : colors.textSecondary} 
          />
          <Text style={[styles.navLabel, activeTab === 'Registered' && styles.activeNavLabel]}>
            Registered
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.navItem, activeTab === 'Explore' && styles.activeNavItem]}
          onPress={() => setActiveTab('Explore')}
          activeOpacity={0.7}
        >
          <Ionicons 
            name={activeTab === 'Explore' ? 'search' : 'search-outline'} 
            size={24} 
            color={activeTab === 'Explore' ? colors.primary : colors.textSecondary} 
          />
          <Text style={[styles.navLabel, activeTab === 'Explore' && styles.activeNavLabel]}>
            Explore
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: spacing.sm,
    paddingBottom: spacing.md,
    elevation: 8,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
  },
  activeNavItem: {
    // Active styling handled by icon and text colors
  },
  navLabel: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.xs / 2,
  },
  activeNavLabel: {
    color: colors.primary,
    fontWeight: typography.fontWeight.semiBold,
  },
});
