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
import { formatSessionDate } from '../services/sessionFormatter';

export interface ProjectFolderSummary {
  key: string;
  projectId: string | null;
  name: string;
  sessionCount: number;
  winRate: number;
  avgFps: number;
  totalDrops: number;
  pendingCount: number;
  lastUpdatedAt: string | null;
}

interface ProjectFolderCardProps {
  folder: ProjectFolderSummary;
  onPress: (folderName: string) => void;
  onDeletePress?: (projectId: string, projectName: string) => void;
}

function ProjectFolderCardComponent({
  folder,
  onPress,
  onDeletePress,
}: ProjectFolderCardProps) {
  const hasRuns = folder.sessionCount > 0;
  const projectId = folder.projectId;

  return (
    <Pressable
      onPress={() => onPress(folder.name)}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.body}>
        <View style={styles.headerRow}>
          <View style={styles.folderIconBox}>
            <Text style={styles.folderIconText}>
              {folder.name.slice(0, 2).toLocaleUpperCase('tr-TR')}
            </Text>
          </View>

          <View style={styles.titleBlock}>
            <Text style={styles.folderName} numberOfLines={1}>
              {folder.name}
            </Text>
            <Text style={styles.subtitle}>
              {hasRuns
                ? `${folder.sessionCount} ${STRINGS.sessions.folderSessionCountSuffix}`
                : STRINGS.sessions.folderNoRunsYet}
            </Text>
          </View>

          {folder.pendingCount > 0 ? (
            <View style={styles.pendingPill}>
              <Text style={styles.pendingPillText}>
                {folder.pendingCount} {STRINGS.sessions.pendingBadge}
              </Text>
            </View>
          ) : null}

          <Text style={styles.chevron}>›</Text>
        </View>

        {hasRuns ? (
          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Text style={styles.statSuccess}>{folder.winRate}% Win</Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statAccent}>
                {folder.avgFps > 0 ? folder.avgFps.toFixed(1) : '—'} {STRINGS.dashboard.fpsUnit}
              </Text>
            </View>
            <View style={styles.statChip}>
              <Text
                style={[
                  styles.statText,
                  folder.totalDrops > 0 && styles.statWarning,
                ]}>
                {folder.avgFps > 0 ? folder.totalDrops : '—'} drop
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.footerRow}>
          <Text style={styles.dateText}>
            {folder.lastUpdatedAt
              ? formatSessionDate(folder.lastUpdatedAt)
              : STRINGS.sessions.folderNoRunsYet}
          </Text>

          {projectId && onDeletePress ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onDeletePress(projectId, folder.name)}
              style={({ pressed }) => [
                styles.deleteButton,
                pressed && styles.deleteButtonPressed,
              ]}>
              <Text style={styles.deleteButtonText}>
                {STRINGS.sessions.deleteButton}
              </Text>
            </Pressable>
          ) : null}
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
    borderColor: COLORS.accent,
  },
  body: {
    flex: 1,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  folderIconBox: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  folderIconText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.accent,
    letterSpacing: 0.6,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  folderName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  pendingPill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.warningMuted,
    borderWidth: 1,
    borderColor: COLORS.warning,
  },
  pendingPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.warning,
  },
  chevron: {
    fontSize: FONT_SIZES.xl,
    color: COLORS.textMuted,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  statChip: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },
  statText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statSuccess: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.success,
    fontVariant: ['tabular-nums'],
  },
  statAccent: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.accent,
    fontVariant: ['tabular-nums'],
  },
  statWarning: {
    color: COLORS.warning,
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
    opacity: 0.8,
  },
  deleteButtonText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.danger,
  },
});

const ProjectFolderCard = memo(ProjectFolderCardComponent);

export default ProjectFolderCard;
