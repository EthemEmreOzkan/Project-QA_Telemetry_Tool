import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import { useAuth } from '../context/AuthContext';

function LoginScreen() {
  const { isSigningIn, authError, signInWithMockGoogle } = useAuth();

  async function handleGoogleSignInPress() {
    await signInWithMockGoogle();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.brandSection}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>QA</Text>
          </View>
          <Text style={styles.appName}>{STRINGS.app.name}</Text>
          <Text style={styles.appSubtitle}>{STRINGS.app.subtitle}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.headline}>{STRINGS.login.headline}</Text>
          <Text style={styles.description}>{STRINGS.login.description}</Text>

          {authError ? <Text style={styles.errorText}>{authError}</Text> : null}

          <Pressable
            accessibilityRole="button"
            disabled={isSigningIn}
            onPress={handleGoogleSignInPress}
            style={({ pressed }) => [
              styles.googleButton,
              pressed && styles.googleButtonPressed,
              isSigningIn && styles.googleButtonDisabled,
            ]}>
            {isSigningIn ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={COLORS.white} size="small" />
                <Text style={styles.googleButtonText}>
                  {STRINGS.login.signingIn}
                </Text>
              </View>
            ) : (
              <Text style={styles.googleButtonText}>
                {STRINGS.login.googleSignInButton}
              </Text>
            )}
          </Pressable>

          <Text style={styles.mockNote}>{STRINGS.login.mockNote}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    gap: SPACING.xxl,
  },
  brandSection: {
    alignItems: 'center',
    gap: SPACING.sm,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: BORDER_RADII.lg,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '800',
    color: COLORS.white,
  },
  appName: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  appSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.lg,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  headline: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  description: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.danger,
    fontWeight: '500',
  },
  googleButton: {
    minHeight: LAYOUT.minTouchTarget + 4,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    marginTop: SPACING.sm,
  },
  googleButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  googleButtonDisabled: {
    opacity: 0.75,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  googleButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
  mockNote: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
});

export default LoginScreen;
