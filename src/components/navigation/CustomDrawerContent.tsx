import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { DrawerContentScrollView, DrawerContentComponentProps } from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import Text from '../ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface DrawerItem {
  label: string;
  screen: string;
  icon?: string;
  iconLibrary?: 'Ionicons' | 'MaterialIcons' | 'FontAwesome5' | 'MaterialCommunityIcons';
  iconImage?: any;
  iconColor?: string;
  iconBackgroundColor?: string; // Optional custom background color for icon
}

const drawerItems: DrawerItem[] = [
  { label: 'Home', screen: 'Home', iconImage: require('../../../assets/icons/home_4460765.png'), iconColor: colors.primary },
  { label: 'Jobs', screen: 'Jobs', iconImage: require('../../../assets/icons/job_icon.png'), iconColor: colors.primary },
  { label: 'Profile', screen: 'Profile', iconImage: require('../../../assets/icons/profile_icon.png'), iconColor: colors.primary },
  { label: 'My Card', screen: 'MyCard', iconImage: require('../../../assets/icons/my_card_icon.png'), iconColor: colors.primary },
  { label: 'Networking', screen: 'Networking', iconImage: require('../../../assets/icons/networking_11628372.png'), iconColor: '#FF6B6B' },
  { label: 'Daily Digest', screen: 'DailyDigest', iconImage: require('../../../assets/icons/dailydigest.png'), iconColor: colors.primary },
  { label: 'Current Affairs', screen: 'CurrentAffairs', iconImage: require('../../../assets/icons/current_affairs.png'), iconColor: colors.primary },
  { label: 'General Knowledge', screen: 'GeneralKnowledge', iconImage: require('../../../assets/icons/GK_icon.png'), iconColor: '#FF9500' },
  { label: 'Know Yourself', screen: 'KnowYourself', iconImage: require('../../../assets/icons/knowyourself_icon.png'), iconColor: '#AF52DE' },
  { label: 'MCQ', screen: 'MCQ', iconImage: require('../../../assets/icons/mcq_icon.png'), iconColor: colors.primary },
  { label: 'Govt Vacancies', screen: 'GovtVacancies', iconImage: require('../../../assets/icons/govt_vacancies.png'), iconColor: '#8B4513' },
  { label: 'College Events', screen: 'CollegeEvents', iconImage: require('../../../assets/icons/college evnts icon.png'), iconColor: '#FF6B6B' },
  { label: 'Explore Institutes', screen: 'ComingSoon', iconImage: require('../../../assets/icons/institutes_icon.png'), iconColor: '#FF69B4' },
  { label: 'Freelancing', screen: 'Freelancing', iconImage: require('../../../assets/icons/freelance_icon.jpg'), iconColor: colors.primary, iconBackgroundColor: '#FFFFFF' },
  { label: 'Internships', screen: 'Internships', iconImage: require('../../../assets/icons/internship_icon.png'), iconColor: '#4ECDC4' },
  { label: 'Mentors', screen: 'ComingSoon', iconImage: require('../../../assets/icons/mentoring_11647220.png'), iconColor: colors.primary },
  { label: 'Performance', screen: 'ComingSoon', iconImage: require('../../../assets/icons/Performance.png'), iconColor: colors.primary },
  { label: 'Settings', screen: 'Settings', iconImage: require('../../../assets/icons/setting_10232897.png'), iconColor: colors.primary },
  { label: 'Help & Support', screen: 'HelpSupport', iconImage: require('../../../assets/icons/help_icon.jpg'), iconColor: colors.primary },
  { label: 'Notifications', screen: 'Notifications', iconImage: require('../../../assets/icons/notification.jpg'), iconColor: colors.primary },
];

export default function CustomDrawerContent(props: DrawerContentComponentProps) {
  const { user, logout } = useAuthStore();
  const { navigation } = props;
  const state = navigation.getState();
  const currentRoute = state.routes[state.index]?.name;

  // Get user display name: first name + last name, or fallback to name/email
  const getUserDisplayName = () => {
    if (!user) return 'User';
    const firstName = user.firstName || user.studentProfile?.firstName || '';
    const lastName = user.lastName || user.studentProfile?.lastName || '';
    if (firstName && lastName) {
      return `${firstName} ${lastName}`.trim();
    }
    return user.name || user.email || 'User';
  };

  const handleNavigation = (screenName: string) => {
    // Close drawer first
    props.navigation.closeDrawer();
    
    // Navigate to the screen
    // Drawer screens (Home, Jobs, Learn, Community, Profile) can be navigated directly
    // All other screens are in the Stack navigator (MainNavigator) and need to be navigated through the parent
    const drawerScreens = ['Home', 'Jobs', 'Learn', 'Community', 'Profile'];
    
    if (drawerScreens.includes(screenName)) {
      // Navigate directly for drawer screens
      navigation.navigate(screenName);
    } else {
      // For stack screens, navigate through the parent navigator (MainNavigator)
      // The parent of the Drawer is MainNavigator which contains all Stack screens
      // Stack screens that should navigate via parent:
      // MyCard, Networking, DailyDigest, CurrentAffairs, GeneralKnowledge, KnowYourself,
      // MCQ, GovtVacancies, CollegeEvents, ExploreInstitute, Freelancing, Internships,
      // Mentors, Performance, Settings, HelpSupport, Notifications
      const parentNavigator = navigation.getParent();
      if (parentNavigator) {
        // Navigate using the parent navigator (MainNavigator)
        try {
          parentNavigator.navigate(screenName);
        } catch (error) {
          // If navigation fails, try alternative approach
          console.warn(`Navigation to ${screenName} failed, trying alternative method:`, error);
          // Try navigating through the root navigator
          const rootNavigator = navigation.getRootState();
          if (rootNavigator) {
            navigation.navigate(screenName);
          }
        }
      } else {
        // Fallback: try direct navigation (React Navigation might handle it)
        navigation.navigate(screenName);
      }
    }
  };

  return (
    <View style={styles.container}>
      <DrawerContentScrollView {...props} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image
              source={require('../../../assets/app_icon.jpeg')}
              style={styles.logoImage}
              resizeMode="contain"
            />
            <Text style={styles.logoTitle}>LifeSet</Text>
          </View>
          {user && (
            <Text style={styles.userName}>{getUserDisplayName()}</Text>
          )}
        </View>

        {/* Drawer Items */}
        <View style={styles.itemsContainer}>
          {drawerItems.map((item, index) => {
            const isActive = currentRoute === item.screen;
            const iconColor = item.iconColor || colors.primary;
            // Yellow circular background for icons (primary color with opacity)
            const iconBackgroundColor = item.iconBackgroundColor || (colors.primary + '20');
            return (
              <TouchableOpacity
                key={`${item.screen}-${item.label}-${index}`}
                style={[styles.drawerItem, isActive && styles.drawerItemActive]}
                onPress={() => handleNavigation(item.screen)}
                activeOpacity={0.7}
              >
                <View style={[styles.drawerItemIconContainer, { backgroundColor: iconBackgroundColor }]}>
                  {item.iconImage ? (
                    <Image
                      source={item.iconImage}
                      style={styles.drawerItemImage}
                      resizeMode="contain"
                    />
                  ) : (
                    <Ionicons
                      name={isActive ? (item.icon as any) : `${item.icon}-outline`}
                      size={24}
                      color={isActive ? colors.primary : colors.textPrimary}
                    />
                  )}
                </View>
                <Text
                  style={[
                    styles.drawerItemText,
                    isActive && styles.drawerItemTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </DrawerContentScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.footerButton}
          onPress={async () => {
            props.navigation.closeDrawer();
            await logout();
            // Navigation will be handled by the auth state change
          }}
        >
          <Ionicons name="log-out-outline" size={24} color={colors.textPrimary} />
          <Text style={styles.footerButtonText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  logoImage: {
    width: 40,
    height: 40,
  },
  logoTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
  },
  userName: {
    ...typography.body,
    color: colors.textPrimary,
    opacity: 0.9,
    marginTop: spacing.xs,
  },
  itemsContainer: {
    paddingVertical: spacing.md,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginHorizontal: spacing.sm,
    marginVertical: spacing.xs,
    borderRadius: 12,
  },
  drawerItemActive: {
    backgroundColor: colors.primary + '20', // Light yellow background spanning full width
  },
  drawerItemIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  drawerItemImage: {
    width: 24,
    height: 24,
  },
  drawerItemText: {
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 16,
    flexShrink: 1,
    flex: 1,
  },
  drawerItemTextActive: {
    color: colors.primary,
    fontWeight: typography.fontWeight.bold,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  footerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  footerButtonText: {
    ...typography.body,
    color: colors.textPrimary,
    marginLeft: spacing.md,
    fontSize: 16,
  },
});

