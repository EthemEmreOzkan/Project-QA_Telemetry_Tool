import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MetricCard from '../components/MetricCard';
import type { MetricTone } from '../components/MetricCard';
import OverlayProjectPickerModal from '../components/OverlayProjectPickerModal';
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
import { UNASSIGNED_PROJECT_NAME } from '../types/project';
import type { CreateProjectInput, QAProject } from '../types/project';
import type { ThermalStatus } from '../types/telemetry';

const FPS_GAUGE_MAX = 90;
const TEMP_GAUGE_MIN_C = 25;
const TEMP_GAUGE_SPAN_C = 25;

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

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return 'QA';
  }
  return trimmed.slice(0, 2).toUpperCase();
}

function DashboardScreen() {
  const { user, signOut } = useAuth();
  const { sessions, projects, appSettings, addProject, updateAppSettings } =
    useSessions();
  const [googleSheetId, setGoogleSheetId] = useState(appSettings.googleSheetId);
  const [activeIslandProject, setActiveIslandProject] = useState(
    appSettings.gameName || UNASSIGNED_PROJECT_NAME,
  );
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [isProjectPickerVisible, setIsProjectPickerVisible] = useState(false);

  const pickerProjects = useMemo<QAProject[]>(() => {
    const byName = new Map<string, QAProject>();

    for (const project of projects) {
      byName.set(project.name.trim().toLowerCase(), project);
    }

    for (const session of sessions) {
      const normalized = session.gameName.trim();
      const key = normalized.toLowerCase();
      if (
        !normalized ||
        key === UNASSIGNED_PROJECT_NAME.toLowerCase() ||
        byName.has(key)
      ) {
        continue;
      }

      byName.set(key, {
        id: `session-project-${key}`,
        name: normalized,
        googleSheetId: '',
        createdAt: session.createdAt,
      });
    }

    return Array.from(byName.values());
  }, [projects, sessions]);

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
    setGoogleSheetId(appSettings.googleSheetId);
  }, [appSettings.googleSheetId]);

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
        gameName: activeIslandProject,
        googleSheetId,
      });
      setGoogleSheetId(saved.googleSheetId);
      setSettingsFeedback(STRINGS.dashboard.settingsSavedMessage);
    } catch {
      setSettingsError(STRINGS.dashboard.settingsSaveError);
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function handleIslandActionPress() {
    if (isOverlayRunning) {
      await toggleOverlay(false, '');
      return;
    }

    if (!hasOverlayPermission) {
      await toggleOverlay(true, activeIslandProject);
      return;
    }

    setIsProjectPickerVisible(true);
  }

  async function handlePickerSelectProject(selectedName: string) {
    setIsProjectPickerVisible(false);
    setActiveIslandProject(selectedName);
    await toggleOverlay(true, selectedName);
  }

  async function handlePickerCreateProject(input: CreateProjectInput) {
    const created = await addProject(input);
    setIsProjectPickerVisible(false);
    setActiveIslandProject(created.name);
    await toggleOverlay(true, created.name);
  }

  const thermalStatus: ThermalStatus = telemetry?.thermalStatus ?? 'NONE';
  const fpsDisplay = telemetry
    ? telemetry.fps.toFixed(0)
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

  const fpsProgress = telemetry ? telemetry.fps / FPS_GAUGE_MAX : undefined;
  const tempProgress = telemetry
    ? (telemetry.batteryTempC - TEMP_GAUGE_MIN_C) / TEMP_GAUGE_SPAN_C
    : undefined;
  const ramProgress =
    telemetry && telemetry.totalRamMb > 0
      ? telemetry.usedRamMb / telemetry.totalRamMb
      : undefined;
  const headroomProgress =
    telemetry && telemetry.thermalHeadroom !== null
      ? telemetry.thermalHeadroom
      : undefined;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexContainer}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}>
          <View style={styles.pilotBar}>
            <View style={styles.avatarWrapper}>
              {user?.photoUrl ? (
                <Image
                  source={{ uri: user.photoUrl }}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarFallbackText}>
                    {getInitials(user?.displayName ?? '')}
                  </Text>
                </View>
              )}
              <View style={styles.onlineDot} />
            </View>

            <View style={styles.userInfo}>
              <Text style={styles.userName} numberOfLines={1}>
                {user?.displayName ?? ''}
              </Text>
              <Text style={styles.userEmail} numberOfLines={1}>
                {user?.email ?? ''}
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

          <View
            style={[
              styles.islandHeroCard,
              isOverlayRunning && styles.islandHeroCardActive,
            ]}>
            <View
              style={[
                styles.islandTopAccent,
                isOverlayRunning && styles.islandTopAccentActive,
              ]}
            />

            <View style={styles.islandBody}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>
                  {STRINGS.dashboard.overlaySectionTitle}
                </Text>
                <View
                  style={[
                    styles.permissionBadge,
                    hasOverlayPermission
                      ? styles.permissionGrantedBadge
                      : styles.permissionRequiredBadge,
                  ]}>
                  <Text
                    style={[
                      styles.permissionBadgeText,
                      hasOverlayPermission
                        ? styles.permissionGrantedText
                        : styles.permissionRequiredText,
                    ]}>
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

              <View style={styles.modeBlock}>
                <Text style={styles.label}>
                  {STRINGS.dashboard.islandModeLabel}
                </Text>
                <View style={styles.segmentedRow}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isOverlayRunning || isOverlayToggling}
                    onPress={() => setIsGameFpsModeEnabled(true)}
                    style={[
                      styles.segmentOption,
                      isGameFpsModeEnabled && styles.segmentOptionActive,
                    ]}>
                    <Text
                      style={[
                        styles.segmentOptionText,
                        isGameFpsModeEnabled && styles.segmentOptionTextActive,
                      ]}>
                      {STRINGS.dashboard.islandModeGameFps}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    disabled={isOverlayRunning || isOverlayToggling}
                    onPress={() => setIsGameFpsModeEnabled(false)}
                    style={[
                      styles.segmentOption,
                      !isGameFpsModeEnabled && styles.segmentOptionActive,
                    ]}>
                    <Text
                      style={[
                        styles.segmentOptionText,
                        !isGameFpsModeEnabled && styles.segmentOptionTextActive,
                      ]}>
                      {STRINGS.dashboard.islandModeLight}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.modeHint}>
                  {isGameFpsModeEnabled
                    ? STRINGS.dashboard.islandModeGameHint
                    : STRINGS.dashboard.islandModeLightHint}
                </Text>
              </View>

              {isOverlayRunning ? (
                <View style={styles.activeIslandBanner}>
                  <View style={styles.liveDot} />
                  <Text style={styles.activeIslandText} numberOfLines={1}>
                    {STRINGS.dashboard.islandActivePrefix} {activeIslandProject}
                  </Text>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                disabled={isOverlayToggling}
                onPress={handleIslandActionPress}
                style={({ pressed }) => [
                  isOverlayRunning
                    ? styles.stopIslandButton
                    : styles.startIslandButton,
                  pressed && styles.actionPressed,
                ]}>
                {isOverlayToggling ? (
                  <ActivityIndicator color={COLORS.white} size="small" />
                ) : (
                  <Text
                    style={
                      isOverlayRunning
                        ? styles.stopIslandButtonText
                        : styles.startIslandButtonText
                    }>
                    {isOverlayRunning
                      ? STRINGS.dashboard.islandStopButton
                      : STRINGS.dashboard.islandStartButton}
                  </Text>
                )}
              </Pressable>

              {overlayError ? (
                <Text style={styles.errorText}>{overlayError}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.telemetrySection}>
            <View style={styles.telemetryHeaderRow}>
              <Text style={styles.sectionTitle}>
                {STRINGS.dashboard.telemetrySectionTitle}
              </Text>

              <View style={styles.headerBadges}>
                {isTelemetryActive ? (
                  <View style={styles.liveBadge}>
                    <View style={styles.liveDot} />
                    <Text style={styles.liveBadgeText}>
                      {STRINGS.dashboard.telemetryLiveBadge}
                    </Text>
                  </View>
                ) : null}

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
            </View>

            {telemetryError ? (
              <View style={styles.telemetryErrorBox}>
                <Text style={styles.telemetryErrorText}>{telemetryError}</Text>
              </View>
            ) : null}

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.dashboard.fpsLabel}
                value={fpsDisplay}
                unit={STRINGS.dashboard.hzUnit}
                subtitle={fpsSubtitle}
                progress={fpsProgress}
                tone={telemetry ? getFpsTone(telemetry.fps) : 'default'}
              />
              <MetricCard
                label={STRINGS.dashboard.tempLabel}
                value={tempDisplay}
                unit={STRINGS.dashboard.tempUnit}
                subtitle={`${STRINGS.dashboard.thermalBadgeLabel}: ${getThermalLabel(thermalStatus)}`}
                progress={tempProgress}
                tone={telemetry ? getThermalTone(thermalStatus) : 'default'}
              />
            </View>

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.dashboard.ramLabel}
                value={usedRamDisplay}
                unit={STRINGS.dashboard.ramUnit}
                subtitle={ramSubtitle}
                progress={ramProgress}
              />
              <MetricCard
                label={STRINGS.dashboard.thermalHeadroomLabel}
                value={headroomDisplay}
                subtitle={headroomSubtitle}
                progress={headroomProgress}
                tone={getHeadroomTone(telemetry?.thermalHeadroom ?? null)}
              />
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              {STRINGS.dashboard.configSectionTitle}
            </Text>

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
        </ScrollView>
      </KeyboardAvoidingView>

      <OverlayProjectPickerModal
        visible={isProjectPickerVisible}
        projects={pickerProjects}
        onClose={() => setIsProjectPickerVisible(false)}
        onSelectProject={handlePickerSelectProject}
        onCreateAndStart={handlePickerCreateProject}
      />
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
  pilotBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: BORDER_RADII.full,
    borderWidth: 2,
    borderColor: COLORS.accent,
  },
  avatarFallback: {
    width: 44,
    height: 44,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 2,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '800',
    color: COLORS.accent,
  },
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 11,
    height: 11,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  userEmail: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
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
    backgroundColor: COLORS.surfaceHighlight,
  },
  signOutText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  islandHeroCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderAccent,
    borderRadius: BORDER_RADII.lg,
    overflow: 'hidden',
  },
  islandHeroCardActive: {
    borderColor: COLORS.success,
  },
  islandTopAccent: {
    height: 3,
    backgroundColor: COLORS.accent,
  },
  islandTopAccentActive: {
    backgroundColor: COLORS.success,
  },
  islandBody: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  modeBlock: {
    gap: SPACING.xs,
  },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 3,
    gap: 4,
  },
  segmentOption: {
    flex: 1,
    minHeight: LAYOUT.minTouchTarget - 4,
    borderRadius: BORDER_RADII.sm - 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
  },
  segmentOptionActive: {
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  segmentOptionText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  segmentOptionTextActive: {
    color: COLORS.accent,
  },
  modeHint: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  activeIslandBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.successMuted,
    borderWidth: 1,
    borderColor: COLORS.success,
  },
  activeIslandText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.success,
  },
  startIslandButton: {
    minHeight: LAYOUT.minTouchTarget + 4,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  startIslandButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.4,
  },
  stopIslandButton: {
    minHeight: LAYOUT.minTouchTarget + 4,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  stopIslandButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '800',
    color: COLORS.danger,
    letterSpacing: 0.4,
  },
  actionPressed: {
    opacity: 0.85,
  },
  telemetrySection: {
    gap: SPACING.sm,
  },
  telemetryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.successMuted,
    borderWidth: 1,
    borderColor: COLORS.success,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.success,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.success,
    letterSpacing: 0.6,
  },
  thermalBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADII.full,
    borderWidth: 1,
  },
  thermalBadgeNone: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accent,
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
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.6,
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
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.md,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.3,
  },
  permissionBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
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
    fontSize: 11,
    fontWeight: '700',
  },
  permissionGrantedText: {
    color: COLORS.success,
  },
  permissionRequiredText: {
    color: COLORS.warning,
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
    color: COLORS.warning,
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  label: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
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
    fontWeight: '600',
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.danger,
    fontWeight: '600',
  },
});

export default DashboardScreen;
