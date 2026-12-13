import { useMemo, useState } from 'react';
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
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import { UNASSIGNED_PROJECT_NAME } from '../types/project';
import type { CreateProjectInput, QAProject } from '../types/project';

interface OverlayProjectPickerModalProps {
  visible: boolean;
  projects: QAProject[];
  onClose: () => void;
  onSelectProject: (projectName: string) => Promise<void>;
  onCreateAndStart: (input: CreateProjectInput) => Promise<void>;
}

function OverlayProjectPickerModal({
  visible,
  projects,
  onClose,
  onSelectProject,
  onCreateAndStart,
}: OverlayProjectPickerModalProps) {
  const insets = useSafeAreaInsets();
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectSheetId, setNewProjectSheetId] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sheetStyle = useMemo(
    () => [
      styles.sheet,
      { paddingBottom: Math.max(insets.bottom, SPACING.lg) + SPACING.sm },
    ],
    [insets.bottom],
  );

  function resetState() {
    setIsCreatingNew(false);
    setNewProjectName('');
    setNewProjectSheetId('');
    setErrorMessage(null);
  }

  function handleClosePress() {
    if (isSubmitting) {
      return;
    }
    resetState();
    onClose();
  }

  async function handleSelectExisting(projectName: string) {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onSelectProject(projectName);
      resetState();
    } catch {
      setErrorMessage(STRINGS.dashboard.overlayStartError);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCreateSubmit() {
    if (isSubmitting) {
      return;
    }

    const trimmed = newProjectName.trim();
    if (!trimmed) {
      setErrorMessage(STRINGS.sessions.projectNameRequiredError);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onCreateAndStart({
        name: trimmed,
        googleSheetId: newProjectSheetId,
      });
      resetState();
    } catch {
      setErrorMessage(STRINGS.sessions.projectCreateError);
    } finally {
      setIsSubmitting(false);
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

          <View style={styles.headerBlock}>
            <Text style={styles.title}>{STRINGS.overlayPicker.title}</Text>
            <Text style={styles.subtitle}>
              {STRINGS.overlayPicker.subtitle}
            </Text>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}>
            <Text style={styles.sectionLabel}>
              {STRINGS.overlayPicker.existingProjectsTitle}
            </Text>

            {projects.length === 0 ? (
              <Text style={styles.emptyHint}>
                {STRINGS.overlayPicker.noProjectsYet}
              </Text>
            ) : (
              <View style={styles.projectList}>
                {projects.map(project => (
                  <Pressable
                    key={project.id}
                    accessibilityRole="button"
                    disabled={isSubmitting}
                    onPress={() => handleSelectExisting(project.name)}
                    style={({ pressed }) => [
                      styles.projectRow,
                      pressed && styles.projectRowPressed,
                    ]}>
                    <View style={styles.folderBadge}>
                      <Text style={styles.folderBadgeText}>DIR</Text>
                    </View>
                    <Text style={styles.projectName} numberOfLines={1}>
                      {project.name}
                    </Text>
                    <Text style={styles.launchArrow}>▶</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() => {
                setIsCreatingNew(prev => !prev);
                setErrorMessage(null);
              }}
              style={({ pressed }) => [
                styles.newProjectToggleButton,
                isCreatingNew && styles.newProjectToggleActive,
                pressed && styles.buttonPressed,
              ]}>
              <Text style={styles.newProjectToggleText}>
                {STRINGS.overlayPicker.newProjectToggle}
              </Text>
            </Pressable>

            {isCreatingNew ? (
              <View style={styles.createForm}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {STRINGS.sessions.projectNameLabel}
                  </Text>
                  <TextInput
                    value={newProjectName}
                    onChangeText={setNewProjectName}
                    placeholder={STRINGS.sessions.projectNamePlaceholder}
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="words"
                    editable={!isSubmitting}
                    style={styles.input}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>
                    {STRINGS.sessions.projectSheetOverrideLabel}
                  </Text>
                  <TextInput
                    value={newProjectSheetId}
                    onChangeText={setNewProjectSheetId}
                    placeholder={
                      STRINGS.sessions.projectSheetOverridePlaceholder
                    }
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!isSubmitting}
                    style={styles.input}
                  />
                </View>

                <Pressable
                  accessibilityRole="button"
                  disabled={isSubmitting}
                  onPress={handleCreateSubmit}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && styles.primaryButtonPressed,
                  ]}>
                  {isSubmitting ? (
                    <ActivityIndicator color={COLORS.white} size="small" />
                  ) : (
                    <Text style={styles.primaryButtonText}>
                      {STRINGS.overlayPicker.createAndStartButton}
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : null}

            {errorMessage ? (
              <Text style={styles.errorText}>{errorMessage}</Text>
            ) : null}
          </ScrollView>

          <View style={styles.footerActions}>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() => handleSelectExisting(UNASSIGNED_PROJECT_NAME)}
              style={({ pressed }) => [
                styles.unassignedButton,
                pressed && styles.buttonPressed,
              ]}>
              <Text style={styles.unassignedButtonText}>
                {STRINGS.overlayPicker.startWithoutProjectButton}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={handleClosePress}
              style={({ pressed }) => [
                styles.cancelButton,
                pressed && styles.buttonPressed,
              ]}>
              <Text style={styles.cancelButtonText}>
                {STRINGS.addSessionModal.cancelButton}
              </Text>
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
    maxHeight: '86%',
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
  headerBlock: {
    gap: 2,
  },
  title: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  scrollContent: {
    gap: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  emptyHint: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
  },
  projectList: {
    gap: SPACING.xs,
  },
  projectRow: {
    minHeight: LAYOUT.minTouchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  projectRowPressed: {
    backgroundColor: COLORS.surfaceHighlight,
    borderColor: COLORS.accent,
  },
  folderBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  folderBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.accent,
    letterSpacing: 0.5,
  },
  projectName: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  launchArrow: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.accent,
    fontWeight: '800',
  },
  newProjectToggleButton: {
    minHeight: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.borderAccent,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  newProjectToggleActive: {
    borderColor: COLORS.accent,
  },
  newProjectToggleText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.accent,
  },
  createForm: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  fieldLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  input: {
    minHeight: LAYOUT.minTouchTarget,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    paddingHorizontal: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  primaryButton: {
    minHeight: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  primaryButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  primaryButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '800',
    color: COLORS.white,
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.danger,
    fontWeight: '600',
  },
  footerActions: {
    gap: SPACING.xs,
  },
  unassignedButton: {
    minHeight: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  unassignedButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  cancelButton: {
    minHeight: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  buttonPressed: {
    opacity: 0.82,
  },
});

export default OverlayProjectPickerModal;
