import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import MetricCard from '../components/MetricCard';
import ResultToggle from '../components/ResultToggle';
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
import type { AppStackParamList } from '../navigation/routes';
import { syncSessionsToSheet } from '../services/googleSheetsService';
import {
  formatDuration,
  formatSessionDate,
} from '../services/sessionFormatter';
import type { SessionResult } from '../types/session';

type SessionDetailScreenProps = NativeStackScreenProps<
  AppStackParamList,
  typeof ROUTES.SESSION_DETAIL
>;

function SessionDetailScreen({ route, navigation }: SessionDetailScreenProps) {
  const { sessionId } = route.params;
  const { getAccessToken } = useAuth();
  const {
    sessions,
    appSettings,
    getSessionById,
    editSession,
    removeSession,
    markSessionsAsSynced,
  } = useSessions();
  const session = getSessionById(sessionId);

  const [levelName, setLevelName] = useState(session?.levelName ?? '');
  const [result, setResult] = useState<SessionResult>(session?.result ?? 'WIN');
  const [qaNotes, setQaNotes] = useState(session?.qaNotes ?? '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  if (!session) {
    return (
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.safeArea}>
        <View style={styles.notFoundContainer}>
          <Text style={styles.notFoundTitle}>
            {STRINGS.sessionDetail.notFoundTitle}
          </Text>
          <Text style={styles.notFoundDescription}>
            {STRINGS.sessionDetail.notFoundDescription}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.primaryButton,
              styles.notFoundButton,
              pressed && styles.primaryButtonPressed,
            ]}>
            <Text style={styles.primaryButtonText}>
              {STRINGS.sessionDetail.goBackButton}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const currentSessionId = session.id;

  async function handleSavePress() {
    if (isSaving || isSyncing) {
      return;
    }

    if (!levelName.trim()) {
      setErrorMessage(STRINGS.sessionDetail.validationLevelNameRequired);
      return;
    }

    setErrorMessage(null);
    setSyncMessage(null);
    setIsSaving(true);

    try {
      await editSession(currentSessionId, {
        levelName,
        result,
        qaNotes,
      });
      navigation.goBack();
    } catch {
      setErrorMessage(STRINGS.sessionDetail.updateError);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSyncSinglePress() {
    if (isSaving || isSyncing) {
      return;
    }

    if (!appSettings.googleSheetId.trim()) {
      setErrorMessage(STRINGS.sheets.missingSheetIdError);
      return;
    }

    setErrorMessage(null);
    setSyncMessage(null);
    setIsSyncing(true);

    try {
      const accessToken = await getAccessToken();
      const result = await syncSessionsToSheet({
        spreadsheetId: appSettings.googleSheetId,
        accessToken,
        sessions,
      });
      const pendingIds = sessions
        .filter(item => !item.isSynced)
        .map(item => item.id);
      await markSessionsAsSynced(
        pendingIds.length > 0 ? pendingIds : [currentSessionId],
      );
      setSyncMessage(`${result.syncedCount} ${STRINGS.sheets.syncSuccessSuffix}`);
    } catch (syncFailure) {
      const message =
        syncFailure instanceof Error
          ? syncFailure.message
          : STRINGS.sheets.genericError;
      setErrorMessage(message);
    } finally {
      setIsSyncing(false);
    }
  }

  function handleDeletePress() {
    Alert.alert(
      STRINGS.sessions.deleteAlertTitle,
      STRINGS.sessions.deleteAlertMessage,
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
              await removeSession(currentSessionId);
              navigation.goBack();
            } catch {
              setErrorMessage(STRINGS.sessionDetail.deleteError);
            }
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexContainer}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}>
          <View style={styles.metaCard}>
            <Text style={styles.gameTitle}>{session.gameName}</Text>
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>
                {STRINGS.sessionDetail.createdAtLabel}:{' '}
                {formatSessionDate(session.createdAt)}
              </Text>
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

          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>
              {STRINGS.sessionDetail.telemetrySummaryTitle}
            </Text>

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.sessionDetail.durationLabel}
                value={formatDuration(session.durationSec)}
              />
              <MetricCard
                label={STRINGS.sessionDetail.avgFpsLabel}
                value={session.avgFps.toFixed(1)}
                unit={STRINGS.dashboard.fpsUnit}
                tone="success"
              />
            </View>

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.sessionDetail.avgTempLabel}
                value={session.avgTempC.toFixed(1)}
                unit={STRINGS.dashboard.tempUnit}
              />
              <MetricCard
                label={STRINGS.sessionDetail.maxTempLabel}
                value={session.maxTempC.toFixed(1)}
                unit={STRINGS.dashboard.tempUnit}
                tone="warning"
              />
            </View>

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.sessionDetail.avgRamLabel}
                value={`${session.avgRamMb}`}
                unit={STRINGS.dashboard.ramUnit}
              />
              <MetricCard
                label={STRINGS.sessionDetail.dropsLabel}
                value={`${session.droppedFrames}`}
                tone={session.droppedFrames > 0 ? 'warning' : 'success'}
              />
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>
              {STRINGS.sessionDetail.editSectionTitle}
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.sessionDetail.levelNameLabel}
              </Text>
              <TextInput
                value={levelName}
                onChangeText={setLevelName}
                placeholder={STRINGS.sessionDetail.levelNamePlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="sentences"
                editable={!isSaving}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.sessionDetail.resultLabel}
              </Text>
              <ResultToggle
                value={result}
                onChange={setResult}
                disabled={isSaving}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.sessionDetail.qaNotesLabel}
              </Text>
              <TextInput
                value={qaNotes}
                onChangeText={setQaNotes}
                placeholder={STRINGS.sessionDetail.qaNotesPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="sentences"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                editable={!isSaving}
                style={[styles.input, styles.notesInput]}
              />
            </View>

            {errorMessage ? (
              <Text style={styles.errorText}>{errorMessage}</Text>
            ) : null}

            {syncMessage ? (
              <Text style={styles.successText}>{syncMessage}</Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={isSaving || isSyncing}
              onPress={handleSavePress}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.primaryButtonPressed,
              ]}>
              {isSaving ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {STRINGS.sessionDetail.saveChangesButton}
                </Text>
              )}
            </Pressable>

            {!session.isSynced ? (
              <Pressable
                accessibilityRole="button"
                disabled={isSaving || isSyncing}
                onPress={handleSyncSinglePress}
                style={({ pressed }) => [
                  styles.syncButton,
                  pressed && styles.syncButtonPressed,
                ]}>
                {isSyncing ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text style={styles.syncButtonText}>
                    {STRINGS.sessionDetail.syncSingleButton}
                  </Text>
                )}
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={isSaving || isSyncing}
              onPress={handleDeletePress}
              style={({ pressed }) => [
                styles.dangerButton,
                pressed && styles.dangerButtonPressed,
              ]}>
              <Text style={styles.dangerButtonText}>
                {STRINGS.sessionDetail.deleteSessionButton}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flexContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    gap: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  metaCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  gameTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  metaLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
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
  sectionBlock: {
    gap: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  input: {
    minHeight: LAYOUT.minTouchTarget,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  notesInput: {
    minHeight: 104,
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.danger,
    fontWeight: '500',
  },
  primaryButton: {
    minHeight: LAYOUT.minTouchTarget + 2,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  primaryButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  primaryButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
  dangerButton: {
    minHeight: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  dangerButtonPressed: {
    backgroundColor: COLORS.dangerMuted,
  },
  dangerButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.danger,
  },
  notFoundContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
  },
  notFoundTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  notFoundDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  notFoundButton: {
    marginTop: SPACING.sm,
  },
  successText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.success,
    fontWeight: '500',
  },
  syncButton: {
    minHeight: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.successMuted,
    borderWidth: 1,
    borderColor: COLORS.success,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  syncButtonPressed: {
    opacity: 0.85,
  },
  syncButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
});

export default SessionDetailScreen;
