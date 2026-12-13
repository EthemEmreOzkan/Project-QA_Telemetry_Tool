import { useState } from 'react';
import {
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
import { useMockTelemetry } from '../hooks/useMockTelemetry';
import type { ThermalStatus } from '../types/telemetry';

function getThermalLabel(status: ThermalStatus): string {
  switch (status) {
    case 'HOT':
      return STRINGS.dashboard.thermalHot;
    case 'WARM':
      return STRINGS.dashboard.thermalWarm;
    default:
      return STRINGS.dashboard.thermalNormal;
  }
}

function getThermalTone(status: ThermalStatus): MetricTone {
  switch (status) {
    case 'HOT':
      return 'danger';
    case 'WARM':
      return 'warning';
    default:
      return 'success';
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

function DashboardScreen() {
  const { user, signOut } = useAuth();
  const [gameName, setGameName] = useState('');
  const [googleSheetId, setGoogleSheetId] = useState('');
  const [isOverlayActive, setIsOverlayActive] = useState(false);

  const telemetry = useMockTelemetry(isOverlayActive);

  function handleSignOutPress() {
    signOut();
  }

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
                onChangeText={setGameName}
                placeholder={STRINGS.dashboard.gameNamePlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="words"
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.dashboard.sheetIdLabel}
              </Text>
              <TextInput
                value={googleSheetId}
                onChangeText={setGoogleSheetId}
                placeholder={STRINGS.dashboard.sheetIdPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              {STRINGS.dashboard.overlaySectionTitle}
            </Text>

            <View style={styles.switchRow}>
              <View style={styles.switchTextBlock}>
                <Text style={styles.switchLabel}>
                  {STRINGS.dashboard.overlayToggleLabel}
                </Text>
                <Text style={styles.switchStatus}>
                  {isOverlayActive
                    ? STRINGS.dashboard.overlayStatusActive
                    : STRINGS.dashboard.overlayStatusInactive}
                </Text>
              </View>

              <Switch
                value={isOverlayActive}
                onValueChange={setIsOverlayActive}
                trackColor={{
                  false: COLORS.border,
                  true: COLORS.primary,
                }}
                thumbColor={COLORS.white}
              />
            </View>
          </View>

          <View style={styles.telemetrySection}>
            <View style={styles.telemetryHeaderRow}>
              <Text style={styles.sectionTitle}>
                {STRINGS.dashboard.telemetrySectionTitle}
              </Text>
              {isOverlayActive ? (
                <Text style={styles.sampleCountText}>
                  {STRINGS.dashboard.elapsedSamplesPrefix}{' '}
                  {telemetry.sampleCount}
                </Text>
              ) : null}
            </View>

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.dashboard.fpsLabel}
                value={telemetry.fps.toFixed(1)}
                unit={STRINGS.dashboard.fpsUnit}
                tone={getFpsTone(telemetry.fps)}
              />
              <MetricCard
                label={STRINGS.dashboard.tempLabel}
                value={telemetry.tempC.toFixed(1)}
                unit={STRINGS.dashboard.tempUnit}
                subtitle={`${STRINGS.dashboard.thermalStatusPrefix} ${getThermalLabel(telemetry.thermalStatus)}`}
                tone={getThermalTone(telemetry.thermalStatus)}
              />
            </View>

            <View style={styles.metricsRow}>
              <MetricCard
                label={STRINGS.dashboard.ramLabel}
                value={`${telemetry.ramMb}`}
                unit={STRINGS.dashboard.ramUnit}
                subtitle={`/ ${telemetry.totalRamMb} ${STRINGS.dashboard.ramUnit}`}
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
  telemetrySection: {
    gap: SPACING.md,
  },
  telemetryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sampleCountText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.primary,
    fontWeight: '600',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
});

export default DashboardScreen;
