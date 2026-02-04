import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Linking } from 'react-native';
import { globalApiClient } from '../../services/api/client';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { Ionicons } from '@expo/vector-icons';

interface AdCampaign {
  id: string;
  title?: string;
  imageUrl?: string;
  supportingText?: string;
  threeLineText?: string;
  buttonType?: string; // interested, readMore, download
  buttonLink?: string;
}

interface AdBannerProps {
  adCampaignId?: string;
  adCampaign?: AdCampaign;
  style?: any;
}

export default function AdBanner({ adCampaignId, adCampaign: providedCampaign, style }: AdBannerProps) {
  const [adCampaign, setAdCampaign] = useState<AdCampaign | null>(providedCampaign || null);
  const [loading, setLoading] = useState(!providedCampaign && !!adCampaignId);
  const [error, setError] = useState<string | null>(null);
  const [impressionTracked, setImpressionTracked] = useState(false);

  useEffect(() => {
    // Fetch ad campaign if adCampaignId is provided and no campaign was passed
    if (adCampaignId && !providedCampaign) {
      fetchAdCampaign();
    } else if (providedCampaign) {
      setAdCampaign(providedCampaign);
    }
  }, [adCampaignId, providedCampaign]);

  const trackImpression = useCallback(async () => {
    if (!adCampaign?.id || impressionTracked) return;
    
    try {
      // Use a timeout to prevent hanging requests
      await Promise.race([
        globalApiClient.post('/ads/campaigns/impression', {
          adCampaignId: adCampaign.id,
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 5000)),
      ]);
      setImpressionTracked(true);
    } catch (error: any) {
      // Silently fail - impression tracking is not critical for ad display
      if (__DEV__) {
        console.log('Ad impression tracking failed (non-critical):', error?.message || error);
      }
      // Still mark as tracked to prevent retries
      setImpressionTracked(true);
    }
  }, [adCampaign?.id, impressionTracked]);

  useEffect(() => {
    // Track impression when ad is displayed
    if (adCampaign && !impressionTracked) {
      trackImpression();
    }
  }, [adCampaign, impressionTracked, trackImpression]);

  const fetchAdCampaign = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Fetch active ad campaigns
      const response = await globalApiClient.get('/ads/campaigns/active');
      const campaigns = response.data.data || response.data || [];
      
      if (Array.isArray(campaigns) && campaigns.length > 0) {
        // If adCampaignId is provided, find that specific campaign
        // Otherwise, pick a random one
        let selectedCampaign: AdCampaign;
        if (adCampaignId) {
          selectedCampaign = campaigns.find((c: AdCampaign) => c.id === adCampaignId) || campaigns[0];
        } else {
          // Random selection for variety
          selectedCampaign = campaigns[Math.floor(Math.random() * campaigns.length)];
        }
        
        setAdCampaign(selectedCampaign);
      } else {
        setError('No ads available');
      }
    } catch (error: any) {
      console.error('Error fetching ad campaign:', error);
      setError('Failed to load ad');
    } finally {
      setLoading(false);
    }
  };

  const handleButtonPress = async () => {
    if (!adCampaign?.buttonLink) return;
    
    try {
      const url = adCampaign.buttonLink;
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      }
    } catch (error) {
      console.error('Error opening ad link:', error);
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

  const getButtonIcon = () => {
    switch (adCampaign?.buttonType) {
      case 'download':
        return 'download-outline';
      case 'readMore':
        return 'arrow-forward-outline';
      default:
        return 'arrow-forward-outline';
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.placeholder, style]}>
        <Text style={styles.placeholderText}>Loading ad...</Text>
      </View>
    );
  }

  if (error || !adCampaign) {
    return null; // Don't show anything if no ad is available
  }

  return (
    <View style={[styles.container, style]}>
      <View style={styles.adCard}>
        {/* Ad Image */}
        {adCampaign.imageUrl && (
          <Image
            source={{ uri: adCampaign.imageUrl }}
            style={styles.adImage}
            resizeMode="cover"
          />
        )}
        
        {/* Ad Content */}
        <View style={styles.adContent}>
          {adCampaign.title && (
            <Text style={styles.adTitle} numberOfLines={2}>
              {adCampaign.title}
            </Text>
          )}
          
          {adCampaign.supportingText && (
            <Text style={styles.adSupportingText} numberOfLines={2}>
              {adCampaign.supportingText}
            </Text>
          )}
          
          {adCampaign.threeLineText && (
            <Text style={styles.adThreeLineText} numberOfLines={3}>
              {adCampaign.threeLineText}
            </Text>
          )}
          
          {/* Ad Button */}
          {adCampaign.buttonLink && (
            <TouchableOpacity
              style={styles.adButton}
              onPress={handleButtonPress}
              activeOpacity={0.7}
            >
              <Text style={styles.adButtonText}>{getButtonText()}</Text>
              <Ionicons
                name={getButtonIcon() as any}
                size={16}
                color={colors.primary}
                style={styles.adButtonIcon}
              />
            </TouchableOpacity>
          )}
        </View>
        
        {/* Ad Label */}
        <View style={styles.adLabel}>
          <Text style={styles.adLabelText}>Ad</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  adCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  adImage: {
    width: '100%',
    height: 180,
    backgroundColor: colors.gray100,
  },
  adContent: {
    padding: spacing.md,
  },
  adTitle: {
    ...typography.h4,
    fontSize: 18,
    fontWeight: typography.fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  adSupportingText: {
    ...typography.body,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    lineHeight: 20,
  },
  adThreeLineText: {
    ...typography.body,
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
    lineHeight: 18,
  },
  adButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    backgroundColor: colors.primary + '15',
    marginTop: spacing.xs,
  },
  adButtonText: {
    ...typography.body,
    fontSize: 14,
    fontWeight: typography.fontWeight.semiBold,
    color: colors.primary,
    marginRight: spacing.xs,
  },
  adButtonIcon: {
    marginLeft: spacing.xs / 2,
  },
  adLabel: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    backgroundColor: colors.gray200,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 4,
  },
  adLabelText: {
    ...typography.small,
    fontSize: 10,
    fontWeight: typography.fontWeight.medium,
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  placeholder: {
    height: 100,
    backgroundColor: colors.gray100,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    ...typography.body,
    fontSize: 12,
    color: colors.textTertiary,
  },
});
