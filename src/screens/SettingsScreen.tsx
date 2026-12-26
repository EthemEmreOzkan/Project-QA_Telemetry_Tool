import { useEffect, useState } from 'react';
import {
  Alert, Image, Linking, Platform, Pressable, ScrollView, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { screen as s } from '../config/screenStyles';
import { STRINGS } from '../config/strings';
import { COLORS } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { useSessions } from '../context/SessionContext';
import { openShizuku } from '../native/overlayBridge';
import { useOverlayControl } from '../hooks/useOverlayControl';

const labels = STRINGS.dashboard;

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const { appSettings, updateAppSettings } = useSessions();
  const overlay = useOverlayControl();
  const [sheet, setSheet] = useState(appSettings.googleSheetId);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<boolean | null>(null);

  useEffect(() => {
    setSheet(appSettings.googleSheetId);
  }, [appSettings.googleSheetId]);

  async function save() {
    setSaving(true);
    try {
      const saved = await updateAppSettings({ ...appSettings, googleSheetId: sheet });
      setSheet(saved.googleSheetId);
      setResult(true);
    } catch {
      setResult(false);
    } finally {
      setSaving(false);
    }
  }

  async function openGuide() {
    try {
      await Linking.openURL(labels.setupLink);
    } catch {
      Alert.alert(STRINGS.overview.guideError);
    }
  }

  async function connect() {
    try {
      if (overlay.fpsAccess === 'permission') {
        await overlay.requestAccess();
      } else if (overlay.fpsAccess === 'missing') {
        await Linking.openURL(labels.storeLink).catch(() =>
          Linking.openURL(labels.downloadLink),
        );
      } else if (!(await openShizuku())) {
        await openGuide();
      }
    } catch {
      await openGuide();
    }
  }

  const setupAction = {
    missing: labels.store,
    offline: labels.openManager,
    permission: labels.authorize,
    ready: '',
  };

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>{STRINGS.tabs.settings}</Text>
        <View style={[s.card, s.row]}>
          {user?.photoUrl ? <Image source={{ uri: user.photoUrl }} style={s.avatar} /> : null}
          <View style={s.grow}>
            <Text style={s.text}>{user?.displayName || STRINGS.overview.account}</Text>
            <Text style={s.label}>{user?.email}</Text>
          </View>
          <Pressable onPress={signOut} style={s.secondary}>
            <Text style={s.error}>{labels.signOutButton}</Text>
          </Pressable>
        </View>
        <Text style={s.heading}>{STRINGS.overview.connections}</Text>
        <View style={s.card}>
          <Text style={s.text}>{labels.fpsAccess[overlay.fpsAccess]}</Text>
          <Text style={s.label}>{labels.fpsHint[overlay.fpsAccess]}</Text>
          {overlay.fpsAccess === 'offline' && Number(Platform.Version) >= 30
            ? labels.setupSteps.map((step, index) => (
                <Text key={step} style={s.label}>{index + 1}. {step}</Text>
              ))
            : null}
          {overlay.fpsAccess !== 'ready' ? (
            <>
              {Number(Platform.Version) < 30 ? (
                <Text style={s.label}>{labels.olderAndroid}</Text>
              ) : null}
              <Text style={s.label}>{labels.securityHint}</Text>
              <Pressable accessibilityRole="button" style={s.button} onPress={connect}>
                <Text style={s.buttonLabel}>{setupAction[overlay.fpsAccess]}</Text>
              </Pressable>
              <Pressable accessibilityRole="link" style={s.secondary} onPress={openGuide}>
                <Text style={s.text}>{labels.setup}</Text>
              </Pressable>
            </>
          ) : null}
          <Text style={s.label}>{STRINGS.overview.target}</Text>
          <Pressable style={s.secondary} onPress={overlay.openPermissionSettings}>
            <Text style={s.text}>
              {overlay.hasPermission ? labels.overlayPermissionGranted : labels.openOverlaySettingsButton} ›
            </Text>
          </Pressable>
          {overlay.overlayError ? <Text style={s.error}>{overlay.overlayError}</Text> : null}
        </View>
        <Text style={s.heading}>{labels.configSectionTitle}</Text>
        <View style={s.card}>
          <Text style={s.label}>{labels.sheetIdLabel}</Text>
          <TextInput style={s.input} value={sheet} editable={!saving} autoCorrect={false}
            autoCapitalize="none" placeholder={labels.sheetIdPlaceholder}
            placeholderTextColor={COLORS.textMuted}
            onChangeText={text => { setSheet(text); setResult(null); }} />
          {result !== null ? (
            <Text style={result ? s.success : s.error}>
              {result ? labels.settingsSavedMessage : labels.settingsSaveError}
            </Text>
          ) : null}
          <Pressable style={s.button} disabled={saving} onPress={save}>
            <Text style={s.buttonLabel}>{labels.saveSettingsButton}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
