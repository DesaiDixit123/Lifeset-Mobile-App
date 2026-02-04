import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Dimensions,
  TouchableOpacity,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, DrawerActions, useNavigationContainerRef, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import Icon from '../../components/ui/Icon';
import Text from '../../components/ui/Text';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { SCREEN_PADDING, CARD_BORDER_RADIUS } from '../../theme/layout';
import ReferralCarousel from '../../components/referral/ReferralCarousel';

const { width } = Dimensions.get('window');

interface SectionItem {
  title: string;
  screen: string;
  icon?: string;
  iconLibrary?: 'Ionicons' | 'MaterialIcons' | 'FontAwesome5' | 'MaterialCommunityIcons';
  iconColor: string;
  iconImage?: any; // For local image assets
  iconBackgroundColor?: string; // Optional custom background color for icon
}

export default function DashboardScreen({ navigation }: any) {
  const { user } = useAuthStore();
  const navigationHook = useNavigation();
  const navigationRef = useNavigationContainerRef();
  const [isFocused, setIsFocused] = useState(true);
  
  // Helper function to open drawer
  // DashboardScreen is a Drawer.Screen, so navigation should be the drawer navigator
  const openDrawer = useCallback(() => {
    console.log('🔍 [DRAWER] Menu button pressed');
    
    try {
      // Method 1: Dispatch DrawerActions (works from any navigator in the hierarchy)
      // Try with useNavigation hook first
      if (navigationHook && navigationHook.dispatch) {
        console.log('✅ [DRAWER] Using navigationHook.dispatch(DrawerActions.openDrawer())');
        navigationHook.dispatch(DrawerActions.openDrawer());
        return;
      }
      
      // Method 2: Try with prop navigation
      if (navigation && navigation.dispatch) {
        console.log('✅ [DRAWER] Using navigation.dispatch(DrawerActions.openDrawer())');
        navigation.dispatch(DrawerActions.openDrawer());
        return;
      }
      
      // Method 3: Direct openDrawer (DashboardScreen is Drawer.Screen, so navigation is drawer navigator)
      if (navigation && typeof (navigation as any).openDrawer === 'function') {
        console.log('✅ [DRAWER] Using navigation.openDrawer()');
        (navigation as any).openDrawer();
        return;
      }
      
      // Method 4: Use navigation ref as fallback
      if (navigationRef && navigationRef.dispatch) {
        console.log('✅ [DRAWER] Using navigationRef.dispatch(DrawerActions.openDrawer())');
        navigationRef.dispatch(DrawerActions.openDrawer());
        return;
      }
      
      // Method 5: Try to get parent drawer navigator
      const parentNavigator = navigationHook?.getParent?.();
      if (parentNavigator && typeof (parentNavigator as any).openDrawer === 'function') {
        console.log('✅ [DRAWER] Using parent navigator.openDrawer()');
        (parentNavigator as any).openDrawer();
        return;
      }
      
      console.error('❌ [DRAWER] Failed - no navigation available');
    } catch (error: any) {
      console.error('❌ [DRAWER] Error:', error.message || error);
    }
  }, [navigation, navigationHook, navigationRef]);

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      setIsFocused(false);
      // Force re-render by toggling state
      setTimeout(() => {
        setIsFocused(true);
      }, 50);
      return () => {
        setIsFocused(false);
      };
    }, [])
  );

  // My Space Section Items
  const mySpaceItems: SectionItem[] = [
    {
      title: 'My Profile',
      screen: 'Profile',
      iconImage: require('../../../assets/icons/profile_icon.png'),
      iconColor: colors.primary,
    },
    {
      title: 'My Card',
      screen: 'MyCard',
      iconImage: require('../../../assets/icons/my_card_icon.png'),
      iconColor: colors.primary,
    },
    {
      title: 'My Bookmarks',
      screen: 'MyBookmarks',
      iconImage: require('../../../assets/icons/bookmark.png'),
      iconColor: colors.primary,
    },
    {
      title: 'College Feeds',
      screen: 'ComingSoon',
      iconImage: require('../../../assets/college_feeds.jpg'),
      iconColor: '#FF6B6B',
    },
    {
      title: 'Networking',
      screen: 'Networking',
      iconImage: require('../../../assets/icons/networking_11628372.png'),
      iconColor: '#FF6B6B',
    },
  ];

  // Learn & Grow Section Items
  const learnGrowItems: SectionItem[] = [
    {
      title: 'Daily Digest',
      screen: 'DailyDigest',
      iconImage: require('../../../assets/icons/dailydigest.png'),
      iconColor: colors.primary,
    },
    {
      title: 'Current Affairs',
      screen: 'CurrentAffairs',
      iconImage: require('../../../assets/icons/current_affairs.png'),
      iconColor: colors.primary,
    },
    {
      title: 'General Knowledge',
      screen: 'GeneralKnowledge',
      iconImage: require('../../../assets/icons/GK_icon.png'),
      iconColor: '#FF9500',
    },
    {
      title: 'Know Yourself',
      screen: 'KnowYourself',
      iconImage: require('../../../assets/icons/knowyourself_icon.png'),
      iconColor: '#AF52DE',
    },
    {
      title: 'MCQ',
      screen: 'MCQ',
      iconImage: require('../../../assets/icons/mcq_icon.png'),
      iconColor: colors.primary,
    },
  ];

  // Opportunities & Events Section Items
  const opportunitiesItems: SectionItem[] = [
    {
      title: 'Govt Vacancies',
      screen: 'GovtVacancies',
      iconImage: require('../../../assets/icons/govt_vacancies.png'),
      iconColor: '#8B4513',
    },
    {
      title: 'College Events',
      screen: 'CollegeEvents',
      iconImage: require('../../../assets/icons/college evnts icon.png'),
      iconColor: '#FF6B6B',
    },
    {
      title: 'Explore Institutes',
      screen: 'ComingSoon',
      iconImage: require('../../../assets/icons/institutes_icon.png'),
      iconColor: '#FF69B4',
    },
  ];

  // Career & Work Section Items
  const careerWorkItems: SectionItem[] = [
    {
      title: 'Freelancer',
      screen: 'Freelancing',
      iconImage: require('../../../assets/icons/freelance_icon.jpg'),
      iconColor: colors.primary,
      iconBackgroundColor: '#FFFFFF', // White background for freelancer icon
    },
    {
      title: 'Internships',
      screen: 'Internships',
      iconImage: require('../../../assets/icons/internship_icon.png'),
      iconColor: '#4ECDC4',
    },
    {
      title: 'Fresher Jobs',
      screen: 'Jobs',
      iconImage: require('../../../assets/icons/job_icon.png'),
      iconColor: '#FF9500',
    },
  ];

  // Fetch weekly performance meter data
  const { data: weeklyPerformance } = useQuery({
    queryKey: ['weekly-performance-meter', user?.id],
    queryFn: async () => {
      try {
        const response = await globalApiClient.get('/performance/weekly-meter', {
          params: { userId: user?.id },
        });
        return response.data.data || response.data || { daysCompleted: 0, days: [] };
      } catch (error: any) {
        return { daysCompleted: 0, days: [] };
      }
    },
    enabled: !!user?.id,
    retry: 1,
  });

  const daysCompleted = weeklyPerformance?.daysCompleted || 0;
  const progressPercentage = Math.round((daysCompleted / 7) * 100);

  const formatIconText = (title: string) => {
    // Specific formatting for certain titles
    if (title === 'My Bookmarks') {
      return { lines: ['My', 'Bookmarks'], singleLine: false };
    } else if (title === 'General Knowledge') {
      return { lines: ['General', 'Knowledge'], singleLine: false };
    }
    // Default: allow wrapping (all other titles will wrap naturally)
    return { lines: [title], singleLine: false };
  };

  const renderSectionItem = (item: SectionItem, isLearnGrow = false, isMySpace = false) => {
    const formattedText = formatIconText(item.title);
    
    return (
      <View
        key={`${item.title}-${isFocused}`}
        style={isLearnGrow ? styles.learnGrowItem : isMySpace ? styles.mySpaceItem : styles.sectionItem}
      >
        <TouchableOpacity
          onPress={() => navigation.navigate(item.screen)}
          activeOpacity={0.7}
          style={styles.sectionItemTouchable}
        >
          <View style={[isLearnGrow ? styles.learnGrowItemIcon : styles.sectionItemIcon, { backgroundColor: item.iconBackgroundColor || (item.iconColor + '20') }]}>
            {item.iconImage ? (
              <Image
                source={item.iconImage}
                style={isLearnGrow ? [styles.sectionItemImage, { width: 45, height: 45 }] : [styles.sectionItemImage, { width: 35, height: 35 }]}
                resizeMode="contain"
              />
            ) : (
              <Icon
                config={{ name: item.icon!, library: item.iconLibrary! }}
                size={isLearnGrow ? 28 : 24}
                color={item.iconColor}
              />
            )}
          </View>
          {formattedText.lines.length > 1 ? (
            <View style={styles.iconTextContainer}>
              {formattedText.lines.map((line, index) => (
                <Text 
                  key={index}
                  style={styles.sectionItemText}
                  numberOfLines={1}
                >
                  {line}
                </Text>
              ))}
            </View>
          ) : (
            <Text 
              style={styles.sectionItemText}
              numberOfLines={2}
              adjustsFontSizeToFit={true}
              minimumFontScale={0.75}
            >
              {formattedText.lines[0]}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.menuButton}
            activeOpacity={0.7}
            onPress={openDrawer}
          >
            <Image 
              source={require('../../../assets/icons/menu.png')}
              style={{ width: 28, height: 28, tintColor: colors.textPrimary }}
              resizeMode="contain"
            />
          </TouchableOpacity>
          <View style={styles.logoContainer} pointerEvents="none">
            <Image
              source={require('../../../assets/app_icon.jpeg')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          <View style={styles.headerRight}>
            {/* Performance Icon */}
            <TouchableOpacity
              style={styles.performanceGaugeButton}
              onPress={() => navigation.navigate('ComingSoon')}
              activeOpacity={0.7}
            >
              <Image
                source={require('../../../assets/icons/Performance.png')}
                style={styles.performanceIcon}
                resizeMode="contain"
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.notificationButton}
              onPress={() => navigation.navigate('Notifications')}
              activeOpacity={0.7}
            >
              <Image
                source={require('../../../assets/icons/notification.jpg')}
                style={styles.notificationIcon}
                resizeMode="contain"
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* My Space Section */}
        <View style={[styles.section, styles.mySpaceSection, { marginTop: 0 }]}>
          <Text style={styles.sectionTitle}>My Space</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalScrollContent}
            style={styles.horizontalScrollView}
          >
            {mySpaceItems.map((item, index) => (
              <View key={index} style={styles.sliderItem}>
                {renderSectionItem(item, false, true)}
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Update Your Freelancer Profile Button */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.freelancerButton}
            onPress={() => navigation.navigate('Profile')}
            activeOpacity={0.8}
          >
            <Ionicons name="checkmark-circle" size={20} color={colors.black} />
            <Text style={styles.freelancerButtonText}>Update Your Freelancer Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Learn & Grow Section */}
        <View style={[styles.section, styles.learnGrowSection]}>
          <Text style={styles.sectionTitle}>Learn & Grow</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalScrollContent}
            style={styles.horizontalScrollView}
          >
            {learnGrowItems.map((item, index) => (
              <View key={index} style={styles.sliderItem}>
                {renderSectionItem(item, true)}
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Performance Card */}
        <View style={styles.performanceCardContainer}>
          <TouchableOpacity
            style={styles.performanceCard}
            activeOpacity={0.9}
            onPress={() => navigation.navigate('ComingSoon')}
          >
            <LinearGradient
              colors={['#FFD700', '#FFA500']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.performanceCardGradient}
            >
              <View style={styles.performanceCardContent}>
                <View style={styles.performanceCardLeft}>
                  <View style={styles.performanceCardIconContainer}>
                    <Image 
                      source={require('../../../assets/icons/Performance.png')}
                      style={{ width: 28, height: 28 }}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={styles.performanceCardTextContainer}>
                    <Text style={styles.performanceCardTitle}>Performance</Text>
                    <Text style={styles.performanceCardSubtitle}>{daysCompleted}/7 days this week</Text>
                  </View>
                </View>
                <View style={styles.performanceCardMeter}>
                  <View style={styles.performanceMeterContainer}>
                    <View style={styles.performanceMeterBackground}>
                      <View 
                        style={[
                          styles.performanceMeterFill, 
                          { width: `${progressPercentage}%` }
                        ]} 
                      />
                    </View>
                    <Text style={styles.performanceMeterText}>{daysCompleted}/7</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.white} />
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Referral Carousel */}
        <View style={styles.referralCardContainer}>
          <ReferralCarousel onPress={() => navigation.navigate('ComingSoon')} />
        </View>

        {/* Opportunities & Events Section */}
        <View style={[styles.section, styles.opportunitiesSection]}>
          <Text style={styles.sectionTitle}>Opportunities & Events</Text>
          <View style={styles.sectionItemsRow}>
            {opportunitiesItems.map((item) => renderSectionItem(item))}
          </View>
        </View>

        {/* Job Buttons - Below Opportunities & Events */}
        <View style={styles.jobButtonsContainer}>
          <TouchableOpacity
            style={[styles.jobButton, styles.appliedJobsButton]}
            onPress={() => navigation.navigate('AppliedJobs')}
            activeOpacity={0.8}
          >
            <Text style={styles.appliedJobsButtonText}>Applied Jobs</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.jobButton, styles.freelancerJobsButton]}
            onPress={() => navigation.navigate('Freelancing')}
            activeOpacity={0.8}
          >
            <Text style={styles.freelancerJobsButtonText}>Freelancer Jobs</Text>
          </TouchableOpacity>
        </View>

        {/* Career & Work Section */}
        <View style={[styles.section, styles.careerWorkSection]}>
          <Text style={styles.sectionTitle}>Career & Work</Text>
          <View style={styles.sectionItemsRow}>
            {careerWorkItems.map((item) => renderSectionItem(item))}
          </View>
        </View>

        <View style={styles.bottomSpacing} />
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
  scrollContent: {
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
    backgroundColor: colors.surface,
    position: 'relative',
  },
  menuButton: {
    padding: spacing.xs,
    width: 40,
    zIndex: 10,
    elevation: 10,
  },
  logoContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
    pointerEvents: 'none',
  },
  logoImage: {
    width: 70,
    height: 70,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginLeft: 'auto',
    zIndex: 1,
  },
  performanceGaugeButton: {
    padding: spacing.xs,
  },
  performanceIcon: {
    width: 28,
    height: 28,
  },
  notificationButton: {
    padding: spacing.xs,
  },
  notificationIcon: {
    width: 24,
    height: 24,
  },
  section: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: spacing.lg,
    marginTop: spacing.md,
  },
  sectionTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.md,
    fontSize: 18,
  },
  mySpaceSection: {
    backgroundColor: '#FFF9E6', // Light yellow
  },
  learnGrowSection: {
    backgroundColor: '#F5F5F5', // Light gray
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    marginHorizontal: -spacing.xs,
  },
  performanceCardContainer: {
    paddingHorizontal: 0, // Remove horizontal padding to eliminate left gap
    marginTop: spacing.md,
  },
  performanceCard: {
    width: '100%',
    borderRadius: 16, // Keep rounded corners
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    overflow: 'hidden',
  },
  performanceCardGradient: {
    borderRadius: 16, // Match performanceCard border radius
  },
  performanceCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    paddingHorizontal: SCREEN_PADDING, // Add horizontal padding inside the card content
  },
  performanceCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  performanceCardIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  performanceCardTextContainer: {
    flex: 1,
  },
  performanceCardTitle: {
    ...typography.h4,
    color: colors.white,
    fontWeight: typography.fontWeight.bold,
    fontSize: 18,
    marginBottom: spacing.xs / 2,
  },
  performanceCardSubtitle: {
    ...typography.caption,
    color: colors.white,
    fontSize: 12,
    opacity: 0.95,
  },
  performanceCardMeter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  performanceMeterContainer: {
    alignItems: 'flex-end',
    minWidth: 60,
  },
  performanceMeterBackground: {
    width: 60,
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: spacing.xs / 2,
  },
  performanceMeterFill: {
    height: '100%',
    backgroundColor: colors.white,
    borderRadius: 4,
  },
  performanceMeterText: {
    ...typography.caption,
    color: colors.white,
    fontSize: 11,
    fontWeight: typography.fontWeight.semiBold,
  },
  referralCardContainer: {
    paddingHorizontal: 0, // Remove horizontal padding to eliminate left gap
    marginTop: spacing.md,
  },
  referralCard: {
    width: '100%',
    height: 200,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  referralCardImage: {
    width: '100%',
    height: '100%',
  },
  opportunitiesSection: {
    backgroundColor: '#FFF9E6', // Light yellow
  },
  careerWorkSection: {
    backgroundColor: '#F5F5F5', // Light gray - same as Learn & Grow
  },
  sectionItemsRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.sm,
  },
  horizontalScrollView: {
    marginHorizontal: -SCREEN_PADDING,
    paddingHorizontal: SCREEN_PADDING,
  },
  horizontalScrollContent: {
    paddingRight: SCREEN_PADDING,
    paddingVertical: spacing.xs,
  },
  sliderItem: {
    width: 90,
    marginRight: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  mySpaceItem: {
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.lg,
    flexShrink: 0,
  },
  sectionItem: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '33.33%',
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.lg,
    minWidth: 80,
  },
  sectionItemTouchable: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  learnGrowItem: {
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.lg,
    flexShrink: 0,
  },
  sectionItemIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  learnGrowItemIcon: {
    width: 55,
    height: 55,
    borderRadius: 27.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  sectionItemImage: {
    width: 45,
    height: 45,
    maxWidth: '90%',
    maxHeight: '90%',
  },
  iconTextContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  sectionItemText: {
    ...typography.caption,
    color: colors.black,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 16,
    marginTop: 2,
    flexShrink: 1,
    width: '100%',
    fontWeight: typography.fontWeight.medium,
  },
  buttonContainer: {
    paddingHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
  },
  freelancerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    gap: spacing.sm,
  },
  freelancerButtonText: {
    ...typography.bodyBold,
    color: colors.black,
    fontSize: 14,
  },
  jobButtonsContainer: {
    flexDirection: 'row',
    paddingHorizontal: SCREEN_PADDING,
    marginTop: spacing.md,
    gap: spacing.md,
  },
  jobButton: {
    flex: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appliedJobsButton: {
    backgroundColor: colors.black,
  },
  appliedJobsButtonText: {
    ...typography.bodyBold,
    color: colors.white,
    fontSize: 14,
  },
  freelancerJobsButton: {
    backgroundColor: colors.primary,
  },
  freelancerJobsButtonText: {
    ...typography.bodyBold,
    color: colors.black,
    fontSize: 14,
  },
  bottomSpacing: {
    height: spacing.xl,
  },
});
