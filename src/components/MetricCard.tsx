import { StyleSheet, Text, View } from 'react-native';
import { BORDER_RADII, COLORS, FONT_SIZES, SPACING } from '../config/theme';

export type MetricTone = 'default' | 'success' | 'warning' | 'danger';

interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  subtitle?: string;
  tone?: MetricTone;
}

function getToneStyle(tone: MetricTone) {
  switch (tone) {
    case 'success':
      return styles.toneSuccess;
    case 'warning':
      return styles.toneWarning;
    case 'danger':
      return styles.toneDanger;
    default:
      return styles.toneDefault;
  }
}

function MetricCard({
  label,
  value,
  unit,
  subtitle,
  tone = 'default',
}: MetricCardProps) {
  const toneStyle = getToneStyle(tone);

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.valueRow}>
        <Text style={[styles.value, toneStyle]}>{value}</Text>
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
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
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  label: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.xs,
  },
  value: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
  },
  toneDefault: {
    color: COLORS.textPrimary,
  },
  toneSuccess: {
    color: COLORS.success,
  },
  toneWarning: {
    color: COLORS.warning,
  },
  toneDanger: {
    color: COLORS.danger,
  },
  unit: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  subtitle: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
  },
});

export default MetricCard;
