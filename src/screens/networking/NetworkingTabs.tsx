import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { globalApiClient } from '../../services/api/client';
import { useAuthStore } from '../../store/authStore';
import DemoVideoButton from '../../components/ui/DemoVideoButton';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import InvitesTab from './tabs/InvitesTab';
import ChatTab from './tabs/ChatTab';
import ExploreTab from './tabs/ExploreTab';
import MyNetworkTab from './tabs/MyNetworkTab';

type TabType = 'Explore' | 'Chat' | 'MyNetwork';

export default function NetworkingTabs({ navigation }: any) {
  const [activeTab, setActiveTab] = useState<TabType>('Explore');
  const navigationHook = useNavigation();
  const { user } = useAuthStore();

  // Fetch pending invitation requests count
  const { data: requestsData } = useQuery({
    queryKey: ['connection-requests', user?.id],
    queryFn: async () => {
      const response = await globalApiClient.get('/network/requests');
      const data = response.data.data || response.data;
      return {
        received: data.received || [],
        sent: data.sent || [],
      };
    },
    enabled: !!user?.id,
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const pendingInvitesCount = (requestsData?.received || []).length;

  // Open drawer menu
  const openDrawer = useCallback(() => {
    try {
      if (navigationHook && navigationHook.dispatch) {
        navigationHook.dispatch(DrawerActions.openDrawer());
        return;
      }
      if (navigation && navigation.dispatch) {
        navigation.dispatch(DrawerActions.openDrawer());
        return;
      }
    } catch (error: any) {
      console.error('Error opening drawer:', error);
    }
  }, [navigation, navigationHook]);

  // Navigate to Invites screen
  const navigateToInvites = useCallback(() => {
    const parentNav = navigation.getParent();
    if (parentNav) {
      parentNav.navigate('InvitesScreen');
    } else {
      navigation.navigate('InvitesScreen');
    }
  }, [navigation]);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'Explore':
        return <ExploreTab navigation={navigation} />;
      case 'Chat':
        return <ChatTab navigation={navigation} />;
      case 'MyNetwork':
        return <MyNetworkTab navigation={navigation} />;
      default:
        return <ExploreTab navigation={navigation} />;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={openDrawer}
          activeOpacity={0.7}
        >
          <Image 
            source={require('../../../assets/icons/menu.png')}
            style={{ width: 28, height: 28, tintColor: colors.textPrimary }}
            resizeMode="contain"
          />
        </TouchableOpacity>
        
        <View style={styles.logoContainer} pointerEvents="none">
          <Image
            source={require('../../../assets/icons/logo.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>
        
        <View style={styles.headerRight}>
          <DemoVideoButton feature="networking" featureName="Networking" />
          <TouchableOpacity
            style={styles.invitesButton}
            onPress={navigateToInvites}
            activeOpacity={0.7}
          >
            <View style={styles.iconContainer}>
              <Ionicons name="mail-outline" size={24} color={colors.textPrimary} />
              {pendingInvitesCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {pendingInvitesCount > 99 ? '99+' : pendingInvitesCount}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tab Content */}
      <View style={styles.content}>
        {renderTabContent()}
      </View>

      {/* Bottom Navbar */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={[styles.navItem, activeTab === 'Explore' && styles.activeNavItem]}
          onPress={() => setActiveTab('Explore')}
          activeOpacity={0.7}
        >
          <Image 
            source={require('../../../assets/icons/explore.png')}
            style={{ 
              width: 24, 
              height: 24,
              opacity: activeTab === 'Explore' ? 1 : 0.6
            }}
            resizeMode="contain"
          />
          <Text style={[styles.navLabel, activeTab === 'Explore' && styles.activeNavLabel]}>
            Explore
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.navItem, activeTab === 'Chat' && styles.activeNavItem]}
          onPress={() => {
            console.log('Chat tab pressed, current tab:', activeTab);
            setActiveTab('Chat');
          }}
          activeOpacity={0.7}
        >
          <Image 
            source={require('../../../assets/icons/chat.png')}
            style={{ 
              width: 24, 
              height: 24,
              opacity: activeTab === 'Chat' ? 1 : 0.6
            }}
            resizeMode="contain"
          />
          <Text style={[styles.navLabel, activeTab === 'Chat' && styles.activeNavLabel]}>
            Chat
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.navItem, activeTab === 'MyNetwork' && styles.activeNavItem]}
          onPress={() => setActiveTab('MyNetwork')}
          activeOpacity={0.7}
        >
          <View style={styles.iconContainer}>
            <Image 
              source={require('../../../assets/icons/my-network.png')}
              style={{ 
                width: 24, 
                height: 24,
                opacity: activeTab === 'MyNetwork' ? 1 : 0.6
              }}
              resizeMode="contain"
            />
            {pendingInvitesCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {pendingInvitesCount > 99 ? '99+' : pendingInvitesCount}
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.navLabel, activeTab === 'MyNetwork' && styles.activeNavLabel]}>
            My Network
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    elevation: 2,
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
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
    gap: spacing.xs,
    zIndex: 10,
    elevation: 10,
  },
  invitesButton: {
    padding: spacing.xs,
    width: 40,
    alignItems: 'flex-end',
  },
  iconContainer: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -8,
    backgroundColor: colors.error,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  badgeText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: 'bold',
    color: colors.white,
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
