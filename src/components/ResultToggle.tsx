import { Pressable, StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import type { SessionResult } from '../types/session';

interface ResultToggleProps {
  value: SessionResult;
  onChange: (nextValue: SessionResult) => void;
  disabled?: boolean;
}

function ResultToggle({
  value,
  onChange,
  disabled = false,
}: ResultToggleProps) {
  const isWin = value === 'WIN';
  const isLose = value === 'LOSE';

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: isWin, disabled }}
        disabled={disabled}
        onPress={() => onChange('WIN')}
        style={({ pressed }) => [
          styles.option,
          isWin && styles.winOptionActive,
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.optionText, isWin && styles.activeText]}>
          {STRINGS.results.win}
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: isLose, disabled }}
        disabled={disabled}
        onPress={() => onChange('LOSE')}
        style={({ pressed }) => [
          styles.option,
          isLose && styles.loseOptionActive,
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.optionText, isLose && styles.activeText]}>
          {STRINGS.results.lose}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  option: {
    flex: 1,
    minHeight: LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  winOptionActive: {
    backgroundColor: COLORS.successMuted,
    borderColor: COLORS.success,
  },
  loseOptionActive: {
    backgroundColor: COLORS.dangerMuted,
    borderColor: COLORS.danger,
  },
  pressed: {
    opacity: 0.85,
  },
  optionText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  activeText: {
    color: COLORS.white,
  },
});

export default ResultToggle;
