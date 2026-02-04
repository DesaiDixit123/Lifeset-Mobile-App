import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  TouchableOpacityProps,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'accent' | 'outline' | 'ghost' | 'secondary' | 'success' | 'error';
  size?: 'small' | 'medium' | 'large';
  style?: ViewStyle;
  textStyle?: TextStyle;
  leftIcon?: React.ReactNode;
}

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

export default function Button({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  size = 'medium',
  style,
  textStyle,
  leftIcon,
  ...touchableProps
}: ButtonProps) {
  const scale = useSharedValue(1);
  
  const getBackgroundColor = () => {
    if (disabled || loading) return colors.gray300;
    switch (variant) {
      case 'primary':
        return colors.primary; // Yellow primary
      case 'secondary':
        return colors.black; // Black secondary
      case 'accent':
        return colors.primary; // Yellow accent
      case 'success':
        return colors.success;
      case 'error':
        return colors.error;
      case 'outline':
      case 'ghost':
        return 'transparent';
      default:
        return colors.primary; // Yellow primary
    }
  };
  
  const getTextColor = () => {
    if (disabled || loading) return colors.gray600;
    switch (variant) {
      case 'primary':
      case 'accent':
        return colors.black; // Black text on yellow
      case 'secondary':
      case 'success':
      case 'error':
        return colors.textInverse; // White text on dark
      case 'outline':
        return colors.primary; // Yellow text on outline
      case 'ghost':
        return colors.textPrimary; // Black text
      default:
        return colors.black; // Black text on yellow
    }
  };
  
  const getBorderColor = () => {
    if (disabled || loading) return colors.gray300;
    return variant === 'outline' ? colors.primary : 'transparent'; // Yellow border for outline
  };
  
  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return { height: 40, paddingHorizontal: spacing.lg, borderRadius: 20 };
      case 'large':
        return { height: 60, paddingHorizontal: spacing.xl, borderRadius: 30 };
      default:
        return { height: 52, paddingHorizontal: spacing.xl, borderRadius: 26 };
    }
  };
  
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  
  const handlePressIn = () => {
    if (!disabled && !loading) {
      scale.value = withSpring(0.96);
    }
  };
  
  const handlePressOut = () => {
    scale.value = withSpring(1);
  };
  
  return (
    <AnimatedTouchable
      style={[animatedStyle, style]}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled || loading}
      activeOpacity={0.8}
      {...touchableProps}
    >
      <View
        style={[
          styles.button,
          getSizeStyles(),
          {
            backgroundColor: getBackgroundColor(),
            borderColor: getBorderColor(),
            borderWidth: variant === 'outline' ? 1.5 : 0,
          },
          (disabled || loading) && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={getTextColor()} size="small" />
        ) : (
          <View style={styles.buttonContent}>
            {leftIcon && <View style={styles.leftIconContainer}>{leftIcon}</View>}
            <Text style={[styles.text, { color: getTextColor() }, textStyle]}>
              {title}
            </Text>
          </View>
        )}
      </View>
    </AnimatedTouchable>
  );
}

const styles = StyleSheet.create({
  button: {
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftIconContainer: {
    marginRight: spacing.xs,
  },
  text: {
    ...typography.button,
    fontWeight: '600',
    textAlign: 'center',
  },
  disabled: {
    opacity: 0.6,
  },
});

