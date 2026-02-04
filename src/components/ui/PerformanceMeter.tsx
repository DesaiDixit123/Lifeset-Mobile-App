import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

const { width } = Dimensions.get('window');
const METER_SIZE = width * 0.7;
const CENTER_X = METER_SIZE / 2;
const CENTER_Y = METER_SIZE / 2;
const RADIUS = METER_SIZE * 0.35;
const NEEDLE_LENGTH = RADIUS * 0.8;

interface PerformanceMeterProps {
  daysCompleted: number; // 0-7
  maxDays?: number;
}

export default function PerformanceMeter({ daysCompleted, maxDays = 7 }: PerformanceMeterProps) {
  // Calculate needle angle (0-7 days maps to 0-180 degrees)
  // 0 days = -90 degrees (left), 7 days = 90 degrees (right)
  const angle = ((daysCompleted / maxDays) * 180) - 90; // -90 to 90 degrees
  const angleRad = (angle * Math.PI) / 180;

  // Calculate needle endpoint
  const needleEndX = CENTER_X + NEEDLE_LENGTH * Math.cos(angleRad);
  const needleEndY = CENTER_Y + NEEDLE_LENGTH * Math.sin(angleRad);

  // Determine zone color
  const getZoneColor = () => {
    if (daysCompleted === maxDays) return colors.success; // Green (7/7)
    if (daysCompleted >= 5) return colors.success; // Green (5-6)
    if (daysCompleted >= 3) return colors.warning; // Yellow (3-4)
    return colors.error; // Red (0-2)
  };

  const zoneColor = getZoneColor();

  // Zone labels
  const getZoneLabel = () => {
    if (daysCompleted === maxDays) return 'Excellent';
    if (daysCompleted >= 5) return 'Great';
    if (daysCompleted >= 3) return 'Good';
    if (daysCompleted >= 1) return 'Needs Improvement';
    return 'No Activity';
  };

  return (
    <View style={styles.container}>
      <View style={styles.meterContainer}>
        <Svg width={METER_SIZE} height={METER_SIZE} viewBox={`0 0 ${METER_SIZE} ${METER_SIZE}`}>
          {/* Background Arc - Full semicircle */}
          <Circle
            cx={CENTER_X}
            cy={CENTER_Y}
            r={RADIUS}
            fill="none"
            stroke={colors.gray200}
            strokeWidth={20}
            strokeLinecap="round"
            strokeDasharray={`${Math.PI * RADIUS} ${Math.PI * RADIUS}`}
            transform={`rotate(-90 ${CENTER_X} ${CENTER_Y})`}
            origin={`${CENTER_X}, ${CENTER_Y}`}
          />

          {/* Colored Arc based on days completed */}
          {daysCompleted > 0 && (
            <Circle
              cx={CENTER_X}
              cy={CENTER_Y}
              r={RADIUS}
              fill="none"
              stroke={zoneColor}
              strokeWidth={20}
              strokeLinecap="round"
              strokeDasharray={`${(daysCompleted / maxDays) * Math.PI * RADIUS} ${Math.PI * RADIUS}`}
              transform={`rotate(-90 ${CENTER_X} ${CENTER_Y})`}
              origin={`${CENTER_X}, ${CENTER_Y}`}
            />
          )}

          {/* Needle */}
          <Line
            x1={CENTER_X}
            y1={CENTER_Y}
            x2={needleEndX}
            y2={needleEndY}
            stroke={colors.textPrimary}
            strokeWidth={4}
            strokeLinecap="round"
          />

          {/* Center dot */}
          <Circle cx={CENTER_X} cy={CENTER_Y} r={8} fill={colors.textPrimary} />
        </Svg>

        {/* Days Completed Text - Positioned below the needle to avoid overlap */}
        <View style={styles.daysContainer}>
          <Text style={styles.daysValue}>{daysCompleted}</Text>
          <Text style={styles.daysLabel}>/ {maxDays} Days</Text>
        </View>
      </View>

      {/* Zone Label */}
      <Text style={[styles.zoneLabel, { color: zoneColor }]}>
        {getZoneLabel()}
      </Text>

      {/* Description */}
      <Text style={styles.description}>
        {daysCompleted === maxDays
          ? 'Strong consistency and daily learning discipline!'
          : daysCompleted >= 3
          ? 'Moderate but inconsistent engagement.'
          : 'No learning activity in the past week.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  meterContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  daysContainer: {
    position: 'absolute',
    top: '65%', // Move below the needle to avoid overlap
    left: '50%',
    transform: [{ translateX: -40 }, { translateY: -15 }],
    alignItems: 'center',
    zIndex: 1, // Ensure text is above the SVG
  },
  daysValue: {
    ...typography.h1,
    fontSize: 36,
    color: colors.textPrimary,
    fontWeight: typography.fontWeight.bold,
    includeFontPadding: false,
    textAlignVertical: 'center',
    minHeight: 44,
    lineHeight: 44,
    paddingTop: spacing.xs,
  },
  daysLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  zoneLabel: {
    ...typography.h4,
    fontWeight: typography.fontWeight.bold,
    marginBottom: spacing.sm,
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
});

