import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import FastImage from 'react-native-fast-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { CARD_BORDER_RADIUS } from '../../theme/layout';
import { globalApiClient } from '../../services/api/client';

type FeedItem = {
  id: string;
  type: 'content' | 'ad';
  data?: any;
};

interface AdCardProps {
  item: FeedItem;
  onImpression?: (adCampaignId: string) => void;
}

export default function AdCard({ item, onImpression }: AdCardProps) {
  const adCampaign = item.data;

  // Track impression when ad becomes visible
  useEffect(() => {
    if (adCampaign?.id && onImpression) {
      onImpression(adCampaign.id);
    }
  }, [adCampaign?.id, onImpression]);

  const handleButtonPress = async () => {
    if (adCampaign?.buttonLink) {
      try {
        const canOpen = await Linking.canOpenURL(adCampaign.buttonLink);
        if (canOpen) {
          await Linking.openURL(adCampaign.buttonLink);
        }
      } catch (error) {
        if (__DEV__) {
          console.error('Error opening ad link:', error);
        }
      }
    }
  };

  const getButtonText = () => {
    switch (adCampaign?.buttonType) {
      case 'interested':
        return 'I\'m Interested';
      case 'readMore':
        return 'Read More';
      case 'download':
        return 'Download';
      default:
        return 'Learn More';
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.adContainer}>
        <View style={styles.adBadge}>
          <Text style={styles.adBadgeText}>AD</Text>
        </View>
        
        {adCampaign?.imageUrl && (
          <FastImage
            source={{ uri: adCampaign.imageUrl, priority: FastImage.priority.normal }}
            style={styles.adImage}
            resizeMode={FastImage.resizeMode.cover}
          />
        )}

        <View style={styles.adContent}>
          {!adCampaign?.imageUrl && (
            <Ionicons name="megaphone" size={48} color={colors.primary} />
          )}
          
          {adCampaign?.title && (
            <Text style={styles.adTitle}>{adCampaign.title}</Text>
          )}
          
          {adCampaign?.supportingText && (
            <Text style={styles.adDescription}>{adCampaign.supportingText}</Text>
          )}
          
          {adCampaign?.threeLineText && (
            <Text style={styles.adThreeLineText}>{adCampaign.threeLineText}</Text>
          )}

          {!adCampaign?.title && !adCampaign?.supportingText && !adCampaign?.threeLineText && (
            <Text style={styles.adDescription}>
              Discover opportunities tailored for you
            </Text>
          )}

          <TouchableOpacity style={styles.adButton} onPress={handleButtonPress}>
            <Text style={styles.adButtonText}>{getButtonText()}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  adContainer: {
    width: '90%',
    backgroundColor: colors.surface,
    borderRadius: CARD_BORDER_RADIUS,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  adBadge: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
    borderRadius: 4,
    zIndex: 10,
  },
  adBadgeText: {
    ...typography.small,
    color: colors.textInverse,
    fontWeight: typography.fontWeight.bold,
    fontSize: 10,
  },
  adImage: {
    width: '100%',
    height: 200,
  },
  adContent: {
    alignItems: 'center',
    padding: spacing.xl,
  },
  adTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  adDescription: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  adThreeLineText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 22,
  },
  adButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 8,
    marginTop: spacing.sm,
  },
  adButtonText: {
    ...typography.bodyBold,
    color: colors.textInverse,
  },
});
