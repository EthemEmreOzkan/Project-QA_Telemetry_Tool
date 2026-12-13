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
  const { isSigningIn, authError, signInWithGoogle } = useAuth();

  async function handleGoogleSignInPress() {
    await signInWithGoogle();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.brandSection}>
          <View style={styles.emblemOuterRing}>
            <View style={styles.emblemInnerCore}>
              <Text style={styles.emblemText}>QA</Text>
            </View>
          </View>

          <View style={styles.hudTag}>
            <View style={styles.hudDot} />
            <Text style={styles.hudTagText}>{STRINGS.login.badge}</Text>
          </View>

          <Text style={styles.appName}>{STRINGS.app.name}</Text>
          <Text style={styles.appSubtitle}>{STRINGS.app.subtitle}</Text>

          <View style={styles.pillRow}>
            <View style={styles.featurePill}>
              <Text style={styles.featurePillText}>
                {STRINGS.login.pillFps}
              </Text>
            </View>
            <View style={styles.featurePill}>
              <Text style={styles.featurePillText}>
                {STRINGS.login.pillThermal}
              </Text>
            </View>
            <View style={styles.featurePill}>
              <Text style={styles.featurePillText}>
                {STRINGS.login.pillSheets}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardTopAccent} />

          <View style={styles.cardContent}>
            <Text style={styles.headline}>{STRINGS.login.headline}</Text>
            <Text style={styles.description}>{STRINGS.login.description}</Text>

            {authError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{authError}</Text>
              </View>
            ) : null}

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
                <View style={styles.buttonRow}>
                  <ActivityIndicator color={COLORS.white} size="small" />
                  <Text style={styles.googleButtonText}>
                    {STRINGS.login.signingIn}
                  </Text>
                </View>
              ) : (
                <View style={styles.buttonRow}>
                  <View style={styles.googleBadge}>
                    <Text style={styles.googleBadgeText}>G</Text>
                  </View>
                  <Text style={styles.googleButtonText}>
                    {STRINGS.login.googleSignInButton}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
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
    gap: SPACING.xl,
  },
  brandSection: {
    alignItems: 'center',
    gap: SPACING.sm,
  },
  emblemOuterRing: {
    width: 84,
    height: 84,
    borderRadius: BORDER_RADII.full,
    borderWidth: 2,
    borderColor: COLORS.accent,
    backgroundColor: COLORS.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  emblemInnerCore: {
    width: 62,
    height: 62,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemText: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '900',
    color: COLORS.accent,
    letterSpacing: 1.5,
  },
  hudTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderAccent,
  },
  hudDot: {
    width: 7,
    height: 7,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.success,
  },
  hudTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.accent,
    letterSpacing: 1.2,
  },
  appName: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
    letterSpacing: 0.4,
  },
  appSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  featurePill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  featurePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 0.8,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderAccent,
    borderRadius: BORDER_RADII.lg,
    overflow: 'hidden',
  },
  cardTopAccent: {
    height: 3,
    backgroundColor: COLORS.accent,
  },
  cardContent: {
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  headline: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  description: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 21,
  },
  errorBox: {
    backgroundColor: COLORS.dangerMuted,
    borderWidth: 1,
    borderColor: COLORS.danger,
    borderRadius: BORDER_RADII.sm,
    padding: SPACING.md,
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.white,
    fontWeight: '500',
  },
  googleButton: {
    minHeight: LAYOUT.minTouchTarget + 6,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    marginTop: SPACING.xs,
  },
  googleButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  googleButtonDisabled: {
    opacity: 0.72,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  googleBadge: {
    width: 24,
    height: 24,
    borderRadius: BORDER_RADII.full,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBadgeText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '900',
    color: COLORS.primaryPressed,
  },
  googleButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.white,
  },
});

export default LoginScreen;
