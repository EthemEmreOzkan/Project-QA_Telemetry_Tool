import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import {
  formatDuration,
  formatSessionDate,
} from '../services/sessionFormatter';
import type { QASession } from '../types/session';

interface SessionListItemProps {
  session: QASession;
  onPress: (sessionId: string) => void;
  onDeletePress: (session: QASession) => void;
}

function SessionListItemComponent({
  session,
  onPress,
  onDeletePress,
}: SessionListItemProps) {
  const isWin = session.result === 'WIN';

  return (
    <Pressable
      onPress={() => onPress(session.id)}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View
        style={[
          styles.leftIndicator,
          isWin ? styles.winIndicator : styles.loseIndicator,
        ]}
      />

      <View style={styles.body}>
        <View style={styles.headerRow}>
          <View style={styles.titleBlock}>
            <Text style={styles.gameName} numberOfLines={1}>
              {session.gameName}
            </Text>
            <Text style={styles.levelName} numberOfLines={1}>
              {session.levelName}
            </Text>
          </View>

          <View style={styles.badgeGroup}>
            <View
              style={[
                styles.resultBadge,
                isWin ? styles.winBadge : styles.loseBadge,
              ]}>
              <Text
                style={[
                  styles.resultBadgeText,
                  isWin ? styles.winBadgeText : styles.loseBadgeText,
                ]}>
                {session.result}
              </Text>
            </View>

            <View
              style={[
                styles.syncBadge,
                session.isSynced ? styles.syncedBadge : styles.pendingBadge,
              ]}>
              <Text
                style={[
                  styles.syncBadgeText,
                  session.isSynced
                    ? styles.syncedBadgeText
                    : styles.pendingBadgeText,
                ]}>
                {session.isSynced
                  ? STRINGS.sessions.syncedBadge
                  : STRINGS.sessions.pendingBadge}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.telemetryStrip}>
          <View style={styles.metricChip}>
            <Text style={styles.metricChipValue}>
              {formatDuration(session.durationSec)}
            </Text>
          </View>

          <View style={styles.metricChip}>
            <Text style={styles.metricChipFps}>
              {session.avgFps > 0 ? session.avgFps.toFixed(1) : '—'} {STRINGS.dashboard.fpsUnit}
            </Text>
          </View>

          <View style={styles.metricChip}>
            <Text
              style={[
                styles.metricChipValue,
                session.droppedFrames > 0 && styles.metricChipWarning,
              ]}>
              {session.avgFps > 0 ? session.droppedFrames : '—'} drop
            </Text>
          </View>

          <View style={styles.metricChip}>
            <Text style={styles.metricChipValue}>
              {session.avgTempC.toFixed(1)}
              {STRINGS.dashboard.tempUnit}
            </Text>
          </View>
        </View>

        {session.qaNotes ? (
          <Text style={styles.notesPreview} numberOfLines={2}>
            {session.qaNotes}
          </Text>
        ) : null}

        <View style={styles.footerRow}>
          <Text style={styles.dateText}>
            {formatSessionDate(session.createdAt)}
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={() => onDeletePress(session)}
            style={({ pressed }) => [
              styles.deleteButton,
              pressed && styles.deleteButtonPressed,
            ]}>
            <Text style={styles.deleteButtonText}>
              {STRINGS.sessions.deleteButton}
            </Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    overflow: 'hidden',
  },
  cardPressed: {
    backgroundColor: COLORS.surfaceElevated,
    borderColor: COLORS.borderAccent,
  },
  leftIndicator: {
    width: 4,
  },
  winIndicator: {
    backgroundColor: COLORS.success,
  },
  loseIndicator: {
    backgroundColor: COLORS.danger,
  },
  body: {
    flex: 1,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  gameName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  levelName: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.accent,
    fontWeight: '600',
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  resultBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADII.full,
    borderWidth: 1,
  },
  winBadge: {
    backgroundColor: COLORS.successMuted,
    borderColor: COLORS.success,
  },
  loseBadge: {
    backgroundColor: COLORS.dangerMuted,
    borderColor: COLORS.danger,
  },
  resultBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  winBadgeText: {
    color: COLORS.success,
  },
  loseBadgeText: {
    color: COLORS.danger,
  },
  syncBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADII.full,
    borderWidth: 1,
  },
  syncedBadge: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accent,
  },
  pendingBadge: {
    backgroundColor: COLORS.warningMuted,
    borderColor: COLORS.warning,
  },
  syncBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  syncedBadgeText: {
    color: COLORS.accent,
  },
  pendingBadgeText: {
    color: COLORS.warning,
  },
  telemetryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  metricChip: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },
  metricChipValue: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textPrimary,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  metricChipFps: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.accent,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricChipWarning: {
    color: COLORS.warning,
  },
  notesPreview: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    fontVariant: ['tabular-nums'],
  },
  deleteButton: {
    minWidth: LAYOUT.minTouchTarget,
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerMuted,
  },
  deleteButtonPressed: {
    opacity: 0.78,
  },
  deleteButtonText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.danger,
  },
});

const SessionListItem = memo(SessionListItemComponent);

export default SessionListItem;
