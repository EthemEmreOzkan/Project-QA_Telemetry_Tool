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
            <Text style={styles.badgeText}>{session.result}</Text>
          </View>

          <View
            style={[
              styles.syncBadge,
              session.isSynced ? styles.syncedBadge : styles.pendingBadge,
            ]}>
            <Text style={styles.syncBadgeText}>
              {session.isSynced
                ? STRINGS.sessions.syncedBadge
                : STRINGS.sessions.pendingBadge}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.metricsRow}>
        <Text style={styles.metricText}>
          {formatDuration(session.durationSec)}
        </Text>
        <Text style={styles.metricSeparator}>•</Text>
        <Text style={styles.metricText}>
          {session.avgFps.toFixed(1)} {STRINGS.dashboard.fpsUnit}
        </Text>
        <Text style={styles.metricSeparator}>•</Text>
        <Text style={styles.metricText}>{session.droppedFrames} drop</Text>
        <Text style={styles.metricSeparator}>•</Text>
        <Text style={styles.metricText}>
          {session.avgTempC.toFixed(1)} {STRINGS.dashboard.tempUnit}
        </Text>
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  cardPressed: {
    backgroundColor: COLORS.surfaceElevated,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  titleBlock: {
    flex: 1,
    gap: SPACING.xs,
  },
  gameName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  levelName: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  resultBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADII.full,
  },
  winBadge: {
    backgroundColor: COLORS.successMuted,
  },
  loseBadge: {
    backgroundColor: COLORS.dangerMuted,
  },
  badgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.white,
  },
  syncBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADII.full,
  },
  syncedBadge: {
    backgroundColor: COLORS.primary,
  },
  pendingBadge: {
    backgroundColor: COLORS.warningMuted,
  },
  syncBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.white,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  metricText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  metricSeparator: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
  },
  notesPreview: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.xs,
  },
  dateText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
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
  },
  deleteButtonPressed: {
    backgroundColor: COLORS.dangerMuted,
  },
  deleteButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.danger,
  },
});

const SessionListItem = memo(SessionListItemComponent);

export default SessionListItem;
