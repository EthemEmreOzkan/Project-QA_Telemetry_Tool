import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MetricCard from '../components/MetricCard';
import type { MetricTone } from '../components/MetricCard';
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
import { useOverlayControl } from '../hooks/useOverlayControl';
import { useTelemetry } from '../hooks/useTelemetry';
import type { ThermalStatus } from '../types/telemetry';

function getThermalLabel(status: ThermalStatus): string {
  switch (status) {
    case 'LIGHT':
      return STRINGS.dashboard.thermalLight;
    case 'MODERATE':
      return STRINGS.dashboard.thermalModerate;
    case 'SEVERE':
      return STRINGS.dashboard.thermalSevere;
    case 'CRITICAL':
      return STRINGS.dashboard.thermalCritical;
    default:
      return STRINGS.dashboard.thermalNone;
  }
}

function getThermalTone(status: ThermalStatus): MetricTone {
  switch (status) {
    case 'LIGHT':
    case 'MODERATE':
      return 'warning';
    case 'SEVERE':
    case 'CRITICAL':
      return 'danger';
    default:
      return 'success';
  }
}

function getThermalBadgeStyle(status: ThermalStatus) {
  switch (status) {
    case 'LIGHT':
    case 'MODERATE':
      return styles.thermalBadgeWarning;
    case 'SEVERE':
    case 'CRITICAL':
      return styles.thermalBadgeDanger;
    default:
      return styles.thermalBadgeNone;
  }
}

function getFpsTone(fps: number): MetricTone {
  if (fps >= 55) {
    return 'success';
  }
  if (fps >= 45) {
    return 'warning';
  }
  return 'danger';
}

function getHeadroomTone(headroom: number | null): MetricTone {
  if (headroom === null) {
    return 'default';
  }
  if (headroom >= 0.95) {
    return 'danger';
  }
  if (headroom >= 0.7) {
    return 'warning';
  }
  return 'success';
}

function DashboardScreen() {
  const { user, signOut } = useAuth();
  const { appSettings, updateAppSettings } = useSessions();
  const [gameName, setGameName] = useState(appSettings.gameName);
  const [googleSheetId, setGoogleSheetId] = useState(appSettings.googleSheetId);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const {
    hasPermission: hasOverlayPermission,
    isRunning: isOverlayRunning,
    isToggling: isOverlayToggling,
    isGameFpsModeEnabled,
    overlayError,
    setIsGameFpsModeEnabled,
    openPermissionSettings,
    toggleOverlay,
  } = useOverlayControl();

  const {
    snapshot: telemetry,
    isActive: isTelemetryActive,
    error: telemetryError,
  } = useTelemetry();

  useEffect(() => {
    setGameName(appSettings.gameName);
    setGoogleSheetId(appSettings.googleSheetId);
  }, [appSettings.gameName, appSettings.googleSheetId]);

  async function handleSignOutPress() {
    await signOut();
  }

  async function handleSaveSettingsPress() {
    if (isSavingSettings) {
      return;
    }

    setIsSavingSettings(true);
    setSettingsFeedback(null);
    setSettingsError(null);

    try {
      const saved = await updateAppSettings({
        gameName,
        googleSheetId,
      });
      setGameName(saved.gameName);
      setGoogleSheetId(saved.googleSheetId);
      setSettingsFeedback(STRINGS.dashboard.settingsSavedMessage);
    } catch {
      setSettingsError(STRINGS.dashboard.settingsSaveError);
    } finally {
      setIsSavingSettings(false);
    }
  }

  const thermalStatus: ThermalStatus = telemetry?.thermalStatus ?? 'NONE';
  const fpsDisplay = telemetry
    ? telemetry.fps.toFixed(1)
    : STRINGS.dashboard.telemetryWaitingValue;
  const tempDisplay = telemetry
    ? telemetry.batteryTempC.toFixed(1)
    : STRINGS.dashboard.telemetryWaitingValue;
  const usedRamDisplay = telemetry
    ? `${telemetry.usedRamMb}`
    : STRINGS.dashboard.telemetryWaitingValue;
  const ramSubtitle = telemetry
    ? `${STRINGS.dashboard.availableRamPrefix} ${telemetry.availableRamMb} / ${telemetry.totalRamMb} ${STRINGS.dashboard.ramUnit}`
    : undefined;
  const fpsSubtitle = telemetry
    ? `${STRINGS.dashboard.droppedFramesPrefix} ${telemetry.droppedFrames}`
    : undefined;
  const headroomDisplay =
    telemetry && telemetry.thermalHeadroom !== null
      ? telemetry.thermalHeadroom.toFixed(2)
      : STRINGS.dashboard.telemetryWaitingValue;
  const headroomSubtitle =
    telemetry && telemetry.thermalHeadroom === null
      ? STRINGS.dashboard.thermalHeadroomUnsupported
      : undefined;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexContainer}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}>
          <View style={styles.userBar}>
            <View style={styles.userInfo}>
              <Text style={styles.userLabel}>
                {STRINGS.dashboard.greetingPrefix}
              </Text>
              <Text style={styles.userName} numberOfLines={1}>
                {user?.displayName ?? ''} ({user?.email ?? ''})
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={handleSignOutPress}
              style={({ pressed }) => [
                styles.signOutButton,
                pressed && styles.signOutButtonPressed,
              ]}>
              <Text style={styles.signOutText}>
                {STRINGS.dashboard.signOutButton}
              </Text>
            </Pressable>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              {STRINGS.dashboard.configSectionTitle}
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.dashboard.gameNameLabel}
              </Text>
              <TextInput
                value={gameName}
                onChangeText={text => {
                  setGameName(text);
                  setSettingsFeedback(null);
                }}
                placeholder={STRINGS.dashboard.gameNamePlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="words"
                editable={!isSavingSettings}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.dashboard.sheetIdLabel}
              </Text>
              <TextInput
                value={googleSheetId}
                onChangeText={text => {
                  setGoogleSheetId(text);
                  setSettingsFeedback(null);
                }}
                placeholder={STRINGS.dashboard.sheetIdPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isSavingSettings}
                style={styles.input}
              />
            </View>

            {settingsError ? (
              <Text style={styles.errorText}>{settingsError}</Text>
            ) : null}

            {settingsFeedback ? (
              <Text style={styles.successText}>{settingsFeedback}</Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={isSavingSettings}
              onPress={handleSaveSettingsPress}
              style={({ pressed }) => [
                styles.saveSettingsButton,
                pressed && styles.saveSettingsButtonPressed,
              ]}>
              {isSavingSettings ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.saveSettingsButtonText}>
                  {STRINGS.dashboard.saveSettingsButton}
                </Text>
              )}
            </Pressable>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              {STRINGS.dashboard.overlaySectionTitle}
            </Text>

            <View style={styles.permissionRow}>
              <Text style={styles.permissionLabel}>
                {STRINGS.dashboard.overlayPermissionLabel}
              </Text>
              <View
                style={[
                  styles.permissionBadge,
                  hasOverlayPermission
                    ? styles.permissionGrantedBadge
                    : styles.permissionRequiredBadge,
                ]}>
                <Text style={styles.permissionBadgeText}>
                  {hasOverlayPermission
                    ? STRINGS.dashboard.overlayPermissionGranted
                    : STRINGS.dashboard.overlayPermissionRequired}
                </Text>
              </View>
            </View>

            {!hasOverlayPermission ? (
              <Pressable
                accessibilityRole="button"
                onPress={openPermissionSettings}
                style={({ pressed }) => [
                  styles.permissionButton,
                  pressed && styles.permissionButtonPressed,
                ]}>
                <Text style={styles.permissionButtonText}>
                  {STRINGS.dashboard.openOverlaySettingsButton}
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.switchRow}>
              <View style={styles.switchTextBlock}>
                <Text style={styles.switchLabel}>
                  {STRINGS.dashboard.gameFpsModeLabel}
                </Text>
                <Text style={styles.switchStatus}>
                  {STRINGS.dashboard.gameFpsModeDescription}
                </Text>
              </View>

              <Switch
                value={isGameFpsModeEnabled}
                disabled={isOverlayRunning || isOverlayToggling}
                onValueChange={setIsGameFpsModeEnabled}
                trackColor={{
                  false: COLORS.border,
                  true: COLORS.primary,
                }}
                thumbColor={COLORS.white}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchTextBlock}>
                <Text style={styles.switchLabel}>
                  {STRINGS.dashboard.overlayToggleLabel}
                </Text>
                <Text style={styles.switchStatus}>
                  {isOverlayRunning
                    ? STRINGS.dashboard.overlayStatusActive
                    : STRINGS.dashboard.overlayStatusInactive}
                </Text>
              </View>

              <Switch
                value={isOverlayRunning}
                disabled={isOverlayToggling}
                onValueChange={nextValue => {
                  toggleOverlay(nextValue, gameName || appSettings.gameName);
                }}
                trackColor={{
                  false: COLORS.border,
                  true: COLORS.primary,
                }}
                thumbColor={COLORS.white}
              />
            </View>

            {overlayError ? (
              <Text style={styles.errorText}>{overlayError}</Text>
            ) : null}
          </View>

          <View style={styles.telemetrySection}>
            <View style={styles.telemetryHeaderRow}>
              <Text style={styles.sectionTitle}>
                {STRINGS.dashboard.telemetrySectionTitle}
              </Text>
              {isTelemetryActive ? (
                <View style={styles.liveBadge}>
                  <Text style={styles.liveBadgeText}>
                    {STRINGS.dashboard.telemetryLiveBadge}
                  </Text>
                </View>
              ) : null}
            </View>

            {telemetryError ? (
              <View style={styles.telemetryErrorBox}>
                <Text style={styles.telemetryErrorText}>{telemetryError}</Text>
              </View>
            ) : null}

            <View style={styles.thermalRow}>
              <Text style={styles.thermalLabel}>
                {STRINGS.dashboard.thermalBadgeLabel}
              </Text>
              <View
                style={[
                  styles.thermalBadge,
                  getThermalBadgeStyle(thermalStatus),
                ]}>
                <Text style={styles.thermalBadgeText}>
                  {getThermalLabel(thermalStatus)}
                </Text>
              </View>
            </View>

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.dashboard.fpsLabel}
                value={fpsDisplay}
                unit={STRINGS.dashboard.fpsUnit}
                subtitle={fpsSubtitle}
                tone={telemetry ? getFpsTone(telemetry.fps) : 'default'}
              />
              <MetricCard
                label={STRINGS.dashboard.tempLabel}
                value={tempDisplay}
                unit={STRINGS.dashboard.tempUnit}
                tone={telemetry ? getThermalTone(thermalStatus) : 'default'}
              />
            </View>

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.dashboard.ramLabel}
                value={usedRamDisplay}
                unit={STRINGS.dashboard.ramUnit}
                subtitle={ramSubtitle}
              />
              <MetricCard
                label={STRINGS.dashboard.thermalHeadroomLabel}
                value={headroomDisplay}
                subtitle={headroomSubtitle}
                tone={getHeadroomTone(telemetry?.thermalHeadroom ?? null)}
              />
            </View>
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
  userBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  userInfo: {
    flex: 1,
    gap: SPACING.xs,
  },
  userLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
  },
  userName: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  signOutButton: {
    minWidth: LAYOUT.minTouchTarget,
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  signOutButtonPressed: {
    opacity: 0.8,
  },
  signOutText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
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
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  switchTextBlock: {
    flex: 1,
    gap: SPACING.xs,
  },
  switchLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  switchStatus: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  permissionLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  permissionBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADII.full,
    borderWidth: 1,
  },
  permissionGrantedBadge: {
    backgroundColor: COLORS.successMuted,
    borderColor: COLORS.success,
  },
  permissionRequiredBadge: {
    backgroundColor: COLORS.warningMuted,
    borderColor: COLORS.warning,
  },
  permissionBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.white,
  },
  permissionButton: {
    minHeight: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.warning,
    backgroundColor: COLORS.warningMuted,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  permissionButtonPressed: {
    opacity: 0.85,
  },
  permissionButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.white,
  },
  telemetrySection: {
    gap: SPACING.md,
  },
  telemetryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  liveBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.successMuted,
    borderWidth: 1,
    borderColor: COLORS.success,
  },
  liveBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.white,
  },
  telemetryErrorBox: {
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: COLORS.danger,
    borderRadius: BORDER_RADII.sm,
    padding: SPACING.md,
  },
  telemetryErrorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.white,
  },
  thermalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  thermalLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  thermalBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADII.full,
    borderWidth: 1,
  },
  thermalBadgeNone: {
    backgroundColor: COLORS.successMuted,
    borderColor: COLORS.success,
  },
  thermalBadgeWarning: {
    backgroundColor: COLORS.warningMuted,
    borderColor: COLORS.warning,
  },
  thermalBadgeDanger: {
    backgroundColor: COLORS.dangerMuted,
    borderColor: COLORS.danger,
  },
  thermalBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.white,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  saveSettingsButton: {
    minHeight: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  saveSettingsButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  saveSettingsButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
  successText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.success,
    fontWeight: '500',
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.danger,
    fontWeight: '500',
  },
});

export default DashboardScreen;
