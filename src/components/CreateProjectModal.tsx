import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import type { CreateProjectInput } from '../types/project';

interface CreateProjectModalProps {
  visible: boolean;
  existingNames: string[];
  onClose: () => void;
  onSubmit: (input: CreateProjectInput) => Promise<void>;
}

function CreateProjectModal({
  visible,
  existingNames,
  onClose,
  onSubmit,
}: CreateProjectModalProps) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [googleSheetId, setGoogleSheetId] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const sheetStyle = useMemo(
    () => [
      styles.sheet,
      { paddingBottom: Math.max(insets.bottom, SPACING.lg) + SPACING.sm },
    ],
    [insets.bottom],
  );

  function resetForm() {
    setName('');
    setGoogleSheetId('');
    setErrorMessage(null);
  }

  function handleClosePress() {
    if (isSaving) {
      return;
    }
    resetForm();
    onClose();
  }

  async function handleSavePress() {
    if (isSaving) {
      return;
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage(STRINGS.sessions.projectNameRequiredError);
      return;
    }

    const exists = existingNames.some(
      existing => existing.trim().toLowerCase() === trimmedName.toLowerCase(),
    );
    if (exists) {
      setErrorMessage(STRINGS.sessions.projectAlreadyExistsError);
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);

    try {
      await onSubmit({
        name: trimmedName,
        googleSheetId,
      });
      resetForm();
      onClose();
    } catch {
      setErrorMessage(STRINGS.sessions.projectCreateError);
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
          <Text style={styles.title}>
            {STRINGS.sessions.createProjectModalTitle}
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              {STRINGS.sessions.projectNameLabel}
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={STRINGS.sessions.projectNamePlaceholder}
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="words"
              editable={!isSaving}
              style={styles.input}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              {STRINGS.sessions.projectSheetOverrideLabel}
            </Text>
            <TextInput
              value={googleSheetId}
              onChangeText={setGoogleSheetId}
              placeholder={STRINGS.sessions.projectSheetOverridePlaceholder}
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isSaving}
              style={styles.input}
            />
          </View>

          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}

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
    fontWeight: '800',
    color: COLORS.textPrimary,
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
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.danger,
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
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

export default CreateProjectModal;
