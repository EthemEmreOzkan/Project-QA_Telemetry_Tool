import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ListRenderItem } from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AddSessionModal from '../components/AddSessionModal';
import CreateProjectModal from '../components/CreateProjectModal';
import ProjectFolderCard from '../components/ProjectFolderCard';
import type { ProjectFolderSummary } from '../components/ProjectFolderCard';
import SessionListItem from '../components/SessionListItem';
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useSessions } from '../context/SessionContext';
import { ROUTES } from '../navigation/routes';
import type { AppStackParamList, MainTabParamList } from '../navigation/routes';
import { syncSessionsToSheet } from '../services/googleSheetsService';
import { UNASSIGNED_PROJECT_NAME } from '../types/project';
import type { CreateProjectInput } from '../types/project';
import type { CreateSessionInput, QASession } from '../types/session';

type SessionsScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, typeof ROUTES.SESSIONS>,
  NativeStackScreenProps<AppStackParamList>
>;

type SessionFilter = 'ALL' | 'WIN' | 'LOSE' | 'PENDING';

const FILTER_OPTIONS: { key: SessionFilter; label: string }[] = [
  { key: 'ALL', label: STRINGS.sessions.filterAll },
  { key: 'WIN', label: STRINGS.sessions.filterWin },
  { key: 'LOSE', label: STRINGS.sessions.filterLose },
  { key: 'PENDING', label: STRINGS.sessions.filterPending },
];

function sessionKeyExtractor(item: QASession): string {
  return item.id;
}

function folderKeyExtractor(item: ProjectFolderSummary): string {
  return item.key;
}

function ItemSeparator() {
  return <View style={styles.separator} />;
}

function normalizeProjectName(rawName: string): string {
  const trimmed = rawName.trim();
  return trimmed.length > 0 ? trimmed : UNASSIGNED_PROJECT_NAME;
}

function SessionsScreen({ navigation }: SessionsScreenProps) {
  const { getAccessToken } = useAuth();
  const {
    sessions,
    projects,
    appSettings,
    isLoading,
    error,
    refreshSessions,
    addProject,
    removeProject,
    addSession,
    removeSession,
    markSessionsAsSynced,
  } = useSessions();

  const [selectedProjectName, setSelectedProjectName] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<SessionFilter>('ALL');
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [isCreateProjectVisible, setIsCreateProjectVisible] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(
    null,
  );

  const projectFolders = useMemo<ProjectFolderSummary[]>(() => {
    const folderMap = new Map<
      string,
      {
        projectId: string | null;
        name: string;
        sessions: QASession[];
        createdAt: string | null;
      }
    >();

    for (const project of projects) {
      const key = project.name.trim().toLowerCase();
      folderMap.set(key, {
        projectId: project.id,
        name: project.name.trim(),
        sessions: [],
        createdAt: project.createdAt,
      });
    }

    for (const session of sessions) {
      const normalizedName = normalizeProjectName(session.gameName);
      const key = normalizedName.toLowerCase();
      const existing = folderMap.get(key);
      if (existing) {
        existing.sessions.push(session);
      } else {
        folderMap.set(key, {
          projectId: null,
          name: normalizedName,
          sessions: [session],
          createdAt: session.createdAt,
        });
      }
    }

    const summaries: ProjectFolderSummary[] = [];
    for (const [key, entry] of folderMap.entries()) {
      const count = entry.sessions.length;
      const wins = entry.sessions.filter(item => item.result === 'WIN').length;
      const winRate = count > 0 ? Math.round((wins / count) * 100) : 0;
      const measured = entry.sessions.filter(item => item.avgFps > 0);
      const avgFps = measured.length
        ? measured.reduce((sum, item) => sum + item.avgFps, 0) / measured.length
        : 0;
      const totalDrops = entry.sessions.reduce(
        (sum, item) => sum + item.droppedFrames,
        0,
      );
      const pendingCount = entry.sessions.filter(item => !item.isSynced).length;
      const lastUpdatedAt =
        count > 0 ? entry.sessions[0].createdAt : entry.createdAt;

      summaries.push({
        key,
        projectId: entry.projectId,
        name: entry.name,
        sessionCount: count,
        winRate,
        avgFps,
        totalDrops,
        pendingCount,
        lastUpdatedAt,
      });
    }

    return summaries.sort((a, b) =>
      (b.lastUpdatedAt ?? '').localeCompare(a.lastUpdatedAt ?? ''),
    );
  }, [projects, sessions]);

  const filteredFolders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return projectFolders;
    }
    return projectFolders.filter(folder =>
      folder.name.toLowerCase().includes(query),
    );
  }, [projectFolders, searchQuery]);

  const activeProjectSessions = useMemo(() => {
    if (!selectedProjectName) {
      return [];
    }
    const targetKey = selectedProjectName.trim().toLowerCase();
    return sessions.filter(
      session =>
        normalizeProjectName(session.gameName).toLowerCase() === targetKey,
    );
  }, [sessions, selectedProjectName]);

  const activeProjectPendingSessions = useMemo(
    () => activeProjectSessions.filter(item => !item.isSynced),
    [activeProjectSessions],
  );

  const filteredProjectSessions = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return activeProjectSessions.filter(session => {
      if (activeFilter === 'WIN' && session.result !== 'WIN') {
        return false;
      }
      if (activeFilter === 'LOSE' && session.result !== 'LOSE') {
        return false;
      }
      if (activeFilter === 'PENDING' && session.isSynced) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        session.levelName.toLowerCase().includes(normalizedQuery) ||
        session.qaNotes.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [activeProjectSessions, searchQuery, activeFilter]);

  const globalSummary = useMemo(() => {
    const totalSessions = sessions.length;
    const wins = sessions.filter(item => item.result === 'WIN').length;
    const winRate =
      totalSessions > 0 ? Math.round((wins / totalSessions) * 100) : 0;

    return {
      projectCount: projectFolders.length,
      totalSessions,
      winRate,
    };
  }, [sessions, projectFolders.length]);

  const handleOpenFolder = useCallback((folderName: string) => {
    setSelectedProjectName(folderName);
    setSearchQuery('');
    setActiveFilter('ALL');
    setSyncError(null);
    setSyncSuccessMessage(null);
  }, []);

  const handleBackToFolders = useCallback(() => {
    setSelectedProjectName(null);
    setSearchQuery('');
    setActiveFilter('ALL');
    setSyncError(null);
    setSyncSuccessMessage(null);
  }, []);

  const handleDeleteFolderPress = useCallback(
    (projectId: string, projectName: string) => {
      Alert.alert(
        STRINGS.sessions.deleteProjectTitle,
        `${projectName}\n\n${STRINGS.sessions.deleteProjectMessage}`,
        [
          { text: STRINGS.sessions.cancelButton, style: 'cancel' },
          {
            text: STRINGS.sessions.confirmDeleteButton,
            style: 'destructive',
            onPress: async () => {
              await removeProject(projectId);
            },
          },
        ],
      );
    },
    [removeProject],
  );

  const handleSessionPress = useCallback(
    (sessionId: string) => {
      navigation.navigate(ROUTES.SESSION_DETAIL, { sessionId });
    },
    [navigation],
  );

  const handleDeleteSessionPress = useCallback(
    (session: QASession) => {
      Alert.alert(
        STRINGS.sessions.deleteAlertTitle,
        `${session.gameName} — ${session.levelName}\n\n${STRINGS.sessions.deleteAlertMessage}`,
        [
          {
            text: STRINGS.sessions.cancelButton,
            style: 'cancel',
          },
          {
            text: STRINGS.sessions.confirmDeleteButton,
            style: 'destructive',
            onPress: async () => {
              try {
                await removeSession(session.id);
              } catch {
                Alert.alert(
                  STRINGS.sessions.deleteAlertTitle,
                  STRINGS.sessionDetail.deleteError,
                );
              }
            },
          },
        ],
      );
    },
    [removeSession],
  );

  const renderFolderItem: ListRenderItem<ProjectFolderSummary> = useCallback(
    ({ item }) => (
      <ProjectFolderCard
        folder={item}
        onPress={handleOpenFolder}
        onDeletePress={handleDeleteFolderPress}
      />
    ),
    [handleOpenFolder, handleDeleteFolderPress],
  );

  const renderSessionItem: ListRenderItem<QASession> = useCallback(
    ({ item }) => (
      <SessionListItem
        session={item}
        onPress={handleSessionPress}
        onDeletePress={handleDeleteSessionPress}
      />
    ),
    [handleSessionPress, handleDeleteSessionPress],
  );

  async function handleCreateProjectSubmit(input: CreateProjectInput) {
    await addProject(input);
  }

  async function handleAddSessionSubmit(input: CreateSessionInput) {
    await addSession(input);
    setSyncSuccessMessage(null);
  }

  async function handlePullToRefresh() {
    setIsRefreshing(true);
    try {
      await refreshSessions();
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleSyncActiveProjectPress() {
    if (isSyncing || !selectedProjectName) {
      return;
    }

    if (activeProjectSessions.length === 0) {
      setSyncError(STRINGS.sheets.noPendingSessions);
      return;
    }

    const matchedProject = projects.find(
      item =>
        item.name.trim().toLowerCase() ===
        selectedProjectName.trim().toLowerCase(),
    );
    const targetSheetId =
      matchedProject?.googleSheetId.trim() || appSettings.googleSheetId.trim();

    if (!targetSheetId) {
      setSyncError(STRINGS.sheets.missingSheetIdError);
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    setSyncSuccessMessage(null);

    try {
      const accessToken = await getAccessToken();
      const result = await syncSessionsToSheet({
        spreadsheetId: targetSheetId,
        accessToken,
        sessions: activeProjectSessions,
        projectName: selectedProjectName,
      });

      const pendingIds = activeProjectPendingSessions.map(item => item.id);
      if (pendingIds.length > 0) {
        await markSessionsAsSynced(pendingIds);
      }

      setSyncSuccessMessage(
        `"${result.sheetTitle}" -> ${result.syncedCount} ${STRINGS.sheets.syncSuccessSuffix}`,
      );
    } catch (syncFailure) {
      const message =
        syncFailure instanceof Error
          ? syncFailure.message
          : STRINGS.sheets.genericError;
      setSyncError(message);
    } finally {
      setIsSyncing(false);
    }
  }

  function renderLoadingOrError() {
    if (isLoading && !isRefreshing) {
      return (
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={styles.stateDescription}>
            {STRINGS.sessions.loadingText}
          </Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={refreshSessions}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.retryButtonPressed,
            ]}>
            <Text style={styles.retryButtonText}>
              {STRINGS.sessions.retryButton}
            </Text>
          </Pressable>
        </View>
      );
    }

    return null;
  }

  function renderFolderListBody() {
    const blockingState = renderLoadingOrError();
    if (blockingState) {
      return blockingState;
    }

    if (filteredFolders.length === 0) {
      const isSearching = searchQuery.trim().length > 0;
      return (
        <View style={styles.centeredState}>
          <Text style={styles.emptyTitle}>
            {isSearching
              ? STRINGS.sessions.noSearchMatchTitle
              : STRINGS.sessions.emptyProjectsTitle}
          </Text>
          <Text style={styles.stateDescription}>
            {isSearching
              ? STRINGS.sessions.noSearchMatchDescription
              : STRINGS.sessions.emptyProjectsDescription}
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={filteredFolders}
        keyExtractor={folderKeyExtractor}
        renderItem={renderFolderItem}
        ItemSeparatorComponent={ItemSeparator}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handlePullToRefresh}
            tintColor={COLORS.accent}
            colors={[COLORS.accent]}
            progressBackgroundColor={COLORS.surface}
          />
        }
      />
    );
  }

  function renderProjectSessionsBody() {
    const blockingState = renderLoadingOrError();
    if (blockingState) {
      return blockingState;
    }

    if (filteredProjectSessions.length === 0) {
      const isFiltered =
        searchQuery.trim().length > 0 || activeFilter !== 'ALL';
      return (
        <View style={styles.centeredState}>
          <Text style={styles.emptyTitle}>
            {isFiltered
              ? STRINGS.sessions.noSearchMatchTitle
              : STRINGS.sessions.emptyTitle}
          </Text>
          <Text style={styles.stateDescription}>
            {isFiltered
              ? STRINGS.sessions.noSearchMatchDescription
              : STRINGS.sessions.emptyDescription}
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={filteredProjectSessions}
        keyExtractor={sessionKeyExtractor}
        renderItem={renderSessionItem}
        ItemSeparatorComponent={ItemSeparator}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handlePullToRefresh}
            tintColor={COLORS.accent}
            colors={[COLORS.accent]}
            progressBackgroundColor={COLORS.surface}
          />
        }
      />
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      {selectedProjectName === null ? (
        <>
          <Text style={styles.pageTitle}>{STRINGS.tabs.sessions}</Text>
          <View style={styles.summaryRow}>
            <View style={styles.summaryTile}>
              <Text style={styles.summaryValue}>
                {globalSummary.projectCount}
              </Text>
              <Text style={styles.summaryLabel}>
                {STRINGS.sessions.summaryProjectsLabel}
              </Text>
            </View>

            <View style={styles.summaryTile}>
              <Text style={styles.summaryValue}>
                {globalSummary.totalSessions}
              </Text>
              <Text style={styles.summaryLabel}>
                {STRINGS.sessions.summaryTotalLabel}
              </Text>
            </View>

            <View style={styles.summaryTile}>
              <Text style={[styles.summaryValue, styles.summaryValueSuccess]}>
                {globalSummary.winRate}%
              </Text>
              <Text style={styles.summaryLabel}>
                {STRINGS.sessions.summaryWinRateLabel}
              </Text>
            </View>
          </View>

          <View style={styles.toolbar}>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={STRINGS.sessions.projectsSearchPlaceholder}
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              style={styles.searchInput}
            />

            <Pressable
              accessibilityRole="button"
              onPress={() => setIsCreateProjectVisible(true)}
              style={({ pressed }) => [
                styles.newProjectButton,
                pressed && styles.primaryButtonPressed,
              ]}>
              <Text style={styles.newProjectButtonText}>
                {STRINGS.sessions.newProjectButton}
              </Text>
            </Pressable>
          </View>

          {renderFolderListBody()}
        </>
      ) : (
        <>
          <View style={styles.folderTopBar}>
            <Pressable
              accessibilityRole="button"
              onPress={handleBackToFolders}
              style={({ pressed }) => [
                styles.backPill,
                pressed && styles.backPillPressed,
              ]}>
              <Text style={styles.backPillText}>
                {STRINGS.sessions.backToProjectsButton}
              </Text>
            </Pressable>

            <Text style={styles.activeFolderTitle} numberOfLines={1}>
              {selectedProjectName}
            </Text>

            <Pressable
              accessibilityLabel={STRINGS.sessions.addButtonAccessibility}
              accessibilityRole="button"
              onPress={() => setIsAddModalVisible(true)}
              style={({ pressed }) => [
                styles.addButton,
                pressed && styles.primaryButtonPressed,
              ]}>
              <Text style={styles.addButtonText}>+</Text>
            </Pressable>
          </View>

          <View style={styles.filterRow}>
            {FILTER_OPTIONS.map(option => {
              const isSelected = activeFilter === option.key;
              return (
                <Pressable
                  key={option.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setActiveFilter(option.key)}
                  style={[
                    styles.filterChip,
                    isSelected && styles.filterChipActive,
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && styles.filterChipTextActive,
                    ]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.syncBar}>
            <Text style={styles.syncStatusText}>
              {activeProjectPendingSessions.length > 0
                ? `${activeProjectPendingSessions.length} ${STRINGS.sessions.pendingCountSuffix}`
                : STRINGS.sessions.allSyncedText}
            </Text>

            <Pressable
              accessibilityRole="button"
              disabled={isSyncing || activeProjectSessions.length === 0}
              onPress={handleSyncActiveProjectPress}
              style={({ pressed }) => [
                styles.syncButton,
                activeProjectSessions.length === 0 && styles.syncButtonDisabled,
                pressed && styles.primaryButtonPressed,
              ]}>
              {isSyncing ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.syncButtonText}>
                  {STRINGS.sessions.projectSyncButton}
                </Text>
              )}
            </Pressable>
          </View>

          {syncError ? (
            <View style={styles.syncBannerError}>
              <Text style={styles.syncErrorText}>{syncError}</Text>
              <Pressable
                accessibilityRole="button"
                disabled={isSyncing}
                onPress={handleSyncActiveProjectPress}
                style={styles.syncRetryLink}>
                <Text style={styles.syncRetryText}>
                  {STRINGS.sessions.retryButton}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {syncSuccessMessage ? (
            <View style={styles.syncBannerSuccess}>
              <Text style={styles.syncSuccessText}>{syncSuccessMessage}</Text>
            </View>
          ) : null}

          {renderProjectSessionsBody()}
        </>
      )}

      <CreateProjectModal
        visible={isCreateProjectVisible}
        existingNames={projectFolders.map(folder => folder.name)}
        onClose={() => setIsCreateProjectVisible(false)}
        onSubmit={handleCreateProjectSubmit}
      />

      <AddSessionModal
        visible={isAddModalVisible}
        defaultGameName={selectedProjectName ?? ''}
        onClose={() => setIsAddModalVisible(false)}
        onSubmit={handleAddSessionSubmit}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  pageTitle: {
    paddingTop: 20,
    paddingHorizontal: 20,
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -1,
    color: COLORS.white,
  },
  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    gap: SPACING.sm,
  },
  summaryTile: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: COLORS.accent,
    fontVariant: ['tabular-nums'],
  },
  summaryValueSuccess: {
    color: COLORS.success,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: LAYOUT.minTouchTarget,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    paddingHorizontal: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  newProjectButton: {
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newProjectButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '800',
    color: COLORS.white,
  },
  folderTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  backPill: {
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPillPressed: {
    backgroundColor: COLORS.surfaceHighlight,
  },
  backPillText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.accent,
  },
  activeFolderTitle: {
    flex: 1,
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  addButton: {
    width: LAYOUT.minTouchTarget,
    height: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  addButtonText: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '700',
    color: COLORS.white,
    lineHeight: 30,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  filterChip: {
    minHeight: 34,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accent,
  },
  filterChipText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    color: COLORS.accent,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  separator: {
    height: SPACING.sm,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
  },
  emptyTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.danger,
    textAlign: 'center',
  },
  stateDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
  },
  retryButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  retryButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.white,
  },
  syncBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderAccent,
    borderRadius: BORDER_RADII.sm,
    gap: SPACING.sm,
  },
  syncStatusText: {
    flex: 1,
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  syncButton: {
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncButtonDisabled: {
    opacity: 0.4,
  },
  syncButtonText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.4,
  },
  syncBannerError: {
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerMuted,
    gap: SPACING.xs,
  },
  syncErrorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.white,
  },
  syncRetryLink: {
    alignSelf: 'flex-start',
    minHeight: LAYOUT.minTouchTarget,
    justifyContent: 'center',
  },
  syncRetryText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.white,
    textDecorationLine: 'underline',
  },
  syncBannerSuccess: {
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
    padding: SPACING.md,
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.success,
    backgroundColor: COLORS.successMuted,
  },
  syncSuccessText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.white,
    fontWeight: '600',
  },
});

export default SessionsScreen;
