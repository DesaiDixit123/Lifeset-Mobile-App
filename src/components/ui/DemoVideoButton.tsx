/**
 * Demo Video Button Component
 * A reusable button that shows a demo video icon and opens the video modal
 */

import React, { useState } from 'react';
import { TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { getDemoVideoUrl, DemoVideoFeature } from '../../services/demoVideos';
import DemoVideoModal from './DemoVideoModal';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

interface DemoVideoButtonProps {
  feature: DemoVideoFeature;
  featureName?: string;
  style?: any;
  size?: number;
  color?: string;
}

export default function DemoVideoButton({
  feature,
  featureName,
  style,
  size = 24,
  color = colors.textPrimary,
}: DemoVideoButtonProps) {
  const [modalVisible, setModalVisible] = useState(false);

  // Fetch demo video URL for this feature
  const { data: videoUrl, isLoading } = useQuery({
    queryKey: ['demo-video', feature],
    queryFn: () => getDemoVideoUrl(feature),
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: 1,
  });

  const handlePress = () => {
    if (videoUrl) {
      setModalVisible(true);
    }
  };

  // Always render the button, but show it in a disabled state if no video URL
  const hasVideo = !!videoUrl;
  const isDisabled = isLoading || !hasVideo;

  return (
    <>
      <TouchableOpacity
        style={[
          styles.button, 
          style,
          isDisabled && styles.buttonDisabled
        ]}
        onPress={handlePress}
        activeOpacity={0.7}
        disabled={isDisabled}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color={color} />
        ) : (
          <Ionicons 
            name="videocam" 
            size={size} 
            color={isDisabled ? colors.textSecondary : color} 
          />
        )}
      </TouchableOpacity>

      {hasVideo && (
        <DemoVideoModal
          visible={modalVisible}
          videoUrl={videoUrl}
          onClose={() => setModalVisible(false)}
          featureName={featureName}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    padding: spacing.xs,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
});
