import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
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
import type { CreateSessionInput, QASession } from '../types/session';

type SessionsScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, typeof ROUTES.SESSIONS>,
  NativeStackScreenProps<AppStackParamList>
>;

function keyExtractor(item: QASession): string {
  return item.id;
}

function ItemSeparator() {
  return <View style={styles.separator} />;
}

function SessionsScreen({ navigation }: SessionsScreenProps) {
  const { getAccessToken } = useAuth();
  const {
    sessions,
    appSettings,
    isLoading,
    error,
    refreshSessions,
    addSession,
    removeSession,
    markSessionsAsSynced,
  } = useSessions();

  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccessMessage, setSyncSuccessMessage] = useState<string | null>(
    null,
  );

  const pendingSessions = useMemo(
    () => sessions.filter(session => !session.isSynced),
    [sessions],
  );

  const filteredSessions = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    if (!normalizedQuery) {
      return sessions;
    }

    return sessions.filter(session =>
      session.gameName.toLowerCase().includes(normalizedQuery),
    );
  }, [sessions, searchQuery]);

  const handleSessionPress = useCallback(
    (sessionId: string) => {
      navigation.navigate(ROUTES.SESSION_DETAIL, { sessionId });
    },
    [navigation],
  );

  const handleDeletePress = useCallback(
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

  const renderSessionItem: ListRenderItem<QASession> = useCallback(
    ({ item }) => (
      <SessionListItem
        session={item}
        onPress={handleSessionPress}
        onDeletePress={handleDeletePress}
      />
    ),
    [handleSessionPress, handleDeletePress],
  );

  async function handleAddSessionSubmit(input: CreateSessionInput) {
    await addSession(input);
    setSyncSuccessMessage(null);
  }

  async function handleSyncPendingPress() {
    if (isSyncing) {
      return;
    }

    if (pendingSessions.length === 0) {
      setSyncError(STRINGS.sheets.noPendingSessions);
      return;
    }

    if (!appSettings.googleSheetId.trim()) {
      setSyncError(STRINGS.sheets.missingSheetIdError);
      return;
    }

    setIsSyncing(true);
    setSyncError(null);
    setSyncSuccessMessage(null);

    try {
      const accessToken = await getAccessToken();
      const result = await syncSessionsToSheet({
        spreadsheetId: appSettings.googleSheetId,
        accessToken,
        sessions,
      });

      await markSessionsAsSynced(pendingSessions.map(item => item.id));
      setSyncSuccessMessage(
        `${result.syncedCount} ${STRINGS.sheets.syncSuccessSuffix}`,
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

  function renderBody() {
    if (isLoading) {
      return (
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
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

    if (filteredSessions.length === 0) {
      const hasSearchQuery = searchQuery.trim().length > 0;

      return (
        <View style={styles.centeredState}>
          <Text style={styles.emptyTitle}>
            {hasSearchQuery
              ? STRINGS.sessions.noSearchMatchTitle
              : STRINGS.sessions.emptyTitle}
          </Text>
          <Text style={styles.stateDescription}>
            {hasSearchQuery
              ? STRINGS.sessions.noSearchMatchDescription
              : STRINGS.sessions.emptyDescription}
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={filteredSessions}
        keyExtractor={keyExtractor}
        renderItem={renderSessionItem}
        ItemSeparatorComponent={ItemSeparator}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      />
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <View style={styles.toolbar}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={STRINGS.sessions.searchPlaceholder}
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          style={styles.searchInput}
        />

        <Pressable
          accessibilityLabel={STRINGS.sessions.addButtonAccessibility}
          accessibilityRole="button"
          onPress={() => setIsAddModalVisible(true)}
          style={({ pressed }) => [
            styles.addButton,
            pressed && styles.addButtonPressed,
          ]}>
          <Text style={styles.addButtonText}>+</Text>
        </Pressable>
      </View>

      <View style={styles.syncBar}>
        <Text style={styles.syncStatusText}>
          {pendingSessions.length > 0
            ? `${pendingSessions.length} ${STRINGS.sessions.pendingCountSuffix}`
            : STRINGS.sessions.allSyncedText}
        </Text>

        <Pressable
          accessibilityRole="button"
          disabled={isSyncing || pendingSessions.length === 0}
          onPress={handleSyncPendingPress}
          style={({ pressed }) => [
            styles.syncButton,
            pendingSessions.length === 0 && styles.syncButtonDisabled,
            pressed && styles.syncButtonPressed,
          ]}>
          {isSyncing ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <Text style={styles.syncButtonText}>
              {STRINGS.sessions.syncButton}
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
            onPress={handleSyncPendingPress}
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

      {renderBody()}

      <AddSessionModal
        visible={isAddModalVisible}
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
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.lg,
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
  addButton: {
    width: LAYOUT.minTouchTarget,
    height: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  addButtonText: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '700',
    color: COLORS.white,
    lineHeight: 30,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  separator: {
    height: SPACING.md,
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
    marginBottom: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    gap: SPACING.sm,
  },
  syncStatusText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  syncButton: {
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  syncButtonDisabled: {
    opacity: 0.45,
  },
  syncButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.white,
  },
  syncBannerError: {
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    padding: SPACING.md,
    borderRadius: BORDER_RADII.sm,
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
    marginBottom: SPACING.md,
    padding: SPACING.md,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.successMuted,
  },
  syncSuccessText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.white,
    fontWeight: '600',
  },
});

export default SessionsScreen;
