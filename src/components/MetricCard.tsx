import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BORDER_RADII, COLORS, FONT_SIZES, SPACING } from '../config/theme';

export type MetricTone = 'default' | 'success' | 'warning' | 'danger';

interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  subtitle?: string;
  tone?: MetricTone;
  progress?: number;
}

function getToneTextStyle(tone: MetricTone) {
  switch (tone) {
    case 'success':
      return styles.toneSuccessText;
    case 'warning':
      return styles.toneWarningText;
    case 'danger':
      return styles.toneDangerText;
    default:
      return styles.toneDefaultText;
  }
}

function getToneBarStyle(tone: MetricTone) {
  switch (tone) {
    case 'success':
      return styles.toneSuccessBar;
    case 'warning':
      return styles.toneWarningBar;
    case 'danger':
      return styles.toneDangerBar;
    default:
      return styles.toneDefaultBar;
  }
}

function MetricCard({
  label,
  value,
  unit,
  subtitle,
  tone = 'default',
  progress,
}: MetricCardProps) {
  const toneTextStyle = getToneTextStyle(tone);
  const toneBarStyle = getToneBarStyle(tone);

  const progressFillStyle = useMemo(() => {
    if (progress === undefined) {
      return null;
    }
    const clamped = Math.min(1, Math.max(0, progress));
    const widthPercent = `${Math.round(clamped * 100)}%` as const;
    return [styles.progressFill, toneBarStyle, { width: widthPercent }];
  }, [progress, toneBarStyle]);

  return (
    <View style={styles.card}>
      <View style={[styles.topAccentBar, toneBarStyle]} />

      <View style={styles.content}>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>

        <View style={styles.valueRow}>
          <Text style={[styles.value, toneTextStyle]}>{value}</Text>
          {unit ? <Text style={styles.unit}>{unit}</Text> : null}
        </View>

        {progressFillStyle ? (
          <View style={styles.progressTrack}>
            <View style={progressFillStyle} />
          </View>
        ) : null}

        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 140,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    overflow: 'hidden',
  },
  topAccentBar: {
    height: 3,
    width: '100%',
  },
  content: {
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  label: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.xs,
    marginTop: 2,
  },
  value: {
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  toneDefaultText: {
    color: COLORS.accent,
  },
  toneSuccessText: {
    color: COLORS.success,
  },
  toneWarningText: {
    color: COLORS.warning,
  },
  toneDangerText: {
    color: COLORS.danger,
  },
  toneDefaultBar: {
    backgroundColor: COLORS.accent,
  },
  toneSuccessBar: {
    backgroundColor: COLORS.success,
  },
  toneWarningBar: {
    backgroundColor: COLORS.warning,
  },
  toneDangerBar: {
    backgroundColor: COLORS.danger,
  },
  unit: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    fontWeight: '700',
  },
  progressTrack: {
    height: 4,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
    marginTop: SPACING.xs,
  },
  progressFill: {
    height: '100%',
    borderRadius: BORDER_RADII.full,
  },
  subtitle: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
});

export default MetricCard;
