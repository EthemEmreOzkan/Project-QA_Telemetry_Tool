import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DEFAULT_MANUAL_TELEMETRY,
  VALIDATION_LIMITS,
} from '../config/constants';
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import type { CreateSessionInput, SessionResult } from '../types/session';
import ResultToggle from './ResultToggle';

interface AddSessionModalProps {
  visible: boolean;
  defaultGameName?: string;
  onClose: () => void;
  onSubmit: (input: CreateSessionInput) => Promise<void>;
}

function AddSessionModal({
  visible,
  defaultGameName = '',
  onClose,
  onSubmit,
}: AddSessionModalProps) {
  const insets = useSafeAreaInsets();
  const [gameName, setGameName] = useState(defaultGameName);
  const [levelName, setLevelName] = useState('');
  const [result, setResult] = useState<SessionResult>('WIN');
  const [durationText, setDurationText] = useState('');
  const [qaNotes, setQaNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setGameName(defaultGameName);
    }
  }, [visible, defaultGameName]);

  const sheetStyle = useMemo(
    () => [
      styles.sheet,
      { paddingBottom: Math.max(insets.bottom, SPACING.lg) + SPACING.sm },
    ],
    [insets.bottom],
  );

  function resetForm() {
    setGameName('');
    setLevelName('');
    setResult('WIN');
    setDurationText('');
    setQaNotes('');
    setValidationError(null);
  }

  function handleClosePress() {
    if (isSaving) {
      return;
    }

    resetForm();
    onClose();
  }

  function validateForm(): number | null {
    if (!gameName.trim()) {
      setValidationError(STRINGS.addSessionModal.validationGameNameRequired);
      return null;
    }

    if (!levelName.trim()) {
      setValidationError(STRINGS.addSessionModal.validationLevelNameRequired);
      return null;
    }

    const parsedDuration = Number(durationText.trim());
    const isDurationValid =
      Number.isInteger(parsedDuration) &&
      parsedDuration >= VALIDATION_LIMITS.MIN_DURATION_SEC &&
      parsedDuration <= VALIDATION_LIMITS.MAX_DURATION_SEC;

    if (!isDurationValid) {
      setValidationError(STRINGS.addSessionModal.validationDurationInvalid);
      return null;
    }

    setValidationError(null);
    return parsedDuration;
  }

  async function handleSavePress() {
    if (isSaving) {
      return;
    }

    const durationSec = validateForm();
    if (durationSec === null) {
      return;
    }

    setIsSaving(true);

    try {
      await onSubmit({
        gameName,
        levelName,
        result,
        durationSec,
        avgFps: DEFAULT_MANUAL_TELEMETRY.AVG_FPS,
        droppedFrames: DEFAULT_MANUAL_TELEMETRY.DROPPED_FRAMES,
        avgTempC: DEFAULT_MANUAL_TELEMETRY.AVG_TEMP_C,
        maxTempC: DEFAULT_MANUAL_TELEMETRY.MAX_TEMP_C,
        avgRamMb: DEFAULT_MANUAL_TELEMETRY.AVG_RAM_MB,
        qaNotes,
      });

      resetForm();
      onClose();
    } catch {
      setValidationError(STRINGS.addSessionModal.saveError);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal
      animationType="slide"
      transparent
      visible={visible}
      onRequestClose={handleClosePress}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}>
        <View style={sheetStyle}>
          <View style={styles.dragHandle} />
          <Text style={styles.title}>{STRINGS.addSessionModal.title}</Text>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.formContent}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.addSessionModal.gameNameLabel}
              </Text>
              <TextInput
                value={gameName}
                onChangeText={setGameName}
                placeholder={STRINGS.addSessionModal.gameNamePlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="words"
                editable={!isSaving}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.addSessionModal.levelNameLabel}
              </Text>
              <TextInput
                value={levelName}
                onChangeText={setLevelName}
                placeholder={STRINGS.addSessionModal.levelNamePlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="sentences"
                editable={!isSaving}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.addSessionModal.resultLabel}
              </Text>
              <ResultToggle
                value={result}
                onChange={setResult}
                disabled={isSaving}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.addSessionModal.durationLabel}
              </Text>
              <TextInput
                value={durationText}
                onChangeText={setDurationText}
                placeholder={STRINGS.addSessionModal.durationPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                keyboardType="numeric"
                editable={!isSaving}
                style={styles.input}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {STRINGS.addSessionModal.notesLabel}
              </Text>
              <TextInput
                value={qaNotes}
                onChangeText={setQaNotes}
                placeholder={STRINGS.addSessionModal.notesPlaceholder}
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="sentences"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                editable={!isSaving}
                style={[styles.input, styles.notesInput]}
              />
            </View>

            {validationError ? (
              <Text style={styles.errorText}>{validationError}</Text>
            ) : null}
          </ScrollView>

          <View style={styles.actionsRow}>
            <Pressable
              disabled={isSaving}
              onPress={handleClosePress}
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && styles.buttonPressed,
              ]}>
              <Text style={styles.secondaryButtonText}>
                {STRINGS.addSessionModal.cancelButton}
              </Text>
            </Pressable>

            <Pressable
              disabled={isSaving}
              onPress={handleSavePress}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.primaryButtonPressed,
              ]}>
              {isSaving ? (
                <ActivityIndicator color={COLORS.white} size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {STRINGS.addSessionModal.saveButton}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: COLORS.overlayBackdrop,
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: BORDER_RADII.lg,
    borderTopRightRadius: BORDER_RADII.lg,
    borderTopWidth: 1,
    borderColor: COLORS.borderAccent,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  dragHandle: {
    width: 44,
    height: 4,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.borderAccent,
    alignSelf: 'center',
  },
  title: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  formContent: {
    gap: SPACING.md,
    paddingBottom: SPACING.sm,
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
    minHeight: 88,
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.danger,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  secondaryButton: {
    flex: 1,
    minHeight: LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  secondaryButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  primaryButton: {
    flex: 1,
    minHeight: LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
  },
  primaryButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  primaryButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
  buttonPressed: {
    opacity: 0.85,
  },
});

export default AddSessionModal;
