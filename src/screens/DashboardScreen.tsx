import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import OverlayProjectPickerModal from '../components/OverlayProjectPickerModal';
import TrendCard from '../components/TrendCard';
import { screen as s } from '../config/screenStyles';
import { STRINGS } from '../config/strings';
import { useSessions } from '../context/SessionContext';
import { useOverlayControl } from '../hooks/useOverlayControl';
import { useTelemetry } from '../hooks/useTelemetry';
import { ROUTES } from '../navigation/routes';
import type { AppStackParamList, MainTabParamList } from '../navigation/routes';
import { formatDuration, formatSessionDate } from '../services/sessionFormatter';
import { UNASSIGNED_PROJECT_NAME } from '../types/project';
import type { CreateProjectInput, QAProject } from '../types/project';
import type { ThermalStatus } from '../types/telemetry';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, typeof ROUTES.DASHBOARD>,
  NativeStackScreenProps<AppStackParamList>
>;
const copy = STRINGS.overview;
const labels = STRINGS.dashboard;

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

export default function DashboardScreen({ navigation }: Props) {
  const { sessions, projects, appSettings, updateAppSettings, addProject } = useSessions();
  const overlay = useOverlayControl();
  const { snapshot, history, error } = useTelemetry();
  const [picker, setPicker] = useState(false);
  const last = sessions[0];
  const current = appSettings.gameName || last?.gameName;
  const currentProject = projects.find(item => item.name === current);
  const hasSheet = Boolean(currentProject?.googleSheetId || appSettings.googleSheetId);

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

  async function start(name: string) {
    await updateAppSettings({ ...appSettings, gameName: name });
    setPicker(false);
    await overlay.toggleOverlay(true, name);
  }

  async function create(input: CreateProjectInput) {
    const created = await addProject(input);
    await start(created.name);
  }

  function handleTest() {
    if (overlay.isRunning) {
      Alert.alert(copy.stopTitle, copy.stopBody, [
        { text: STRINGS.sessions.cancelButton, style: 'cancel' },
        { text: labels.islandStopButton, style: 'destructive',
          onPress: () => overlay.toggleOverlay(false, '') },
      ]);
    } else if (!overlay.hasPermission) {
      overlay.openPermissionSettings();
    } else {
      setPicker(true);
    }
  }

  const action = overlay.isRunning
    ? labels.islandStopButton
    : overlay.hasPermission ? labels.islandStartButton : labels.openOverlaySettingsButton;

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>{copy.title}</Text>
        <View style={s.card}>
          <Text style={s.label}>
            {overlay.isRunning ? labels.islandActivePrefix : copy.lastProject}
          </Text>
          <Text style={s.name} numberOfLines={1}>{current || copy.newProject}</Text>
          <Pressable
            accessibilityRole="button"
            disabled={overlay.isToggling}
            onPress={handleTest}
            style={overlay.isRunning ? s.secondary : s.button}>
            <Text style={overlay.isRunning ? s.error : s.buttonLabel}>{action}</Text>
          </Pressable>
          {overlay.overlayError ? <Text style={s.error}>{overlay.overlayError}</Text> : null}
          <Pressable style={s.row} onPress={() => navigation.navigate(ROUTES.SETTINGS)}>
            <Text style={[s.label, s.grow, overlay.fpsAccess === 'ready' && s.success]}>
              {labels.fpsAccess[overlay.fpsAccess]}
            </Text>
            <Text style={s.label}>{hasSheet ? copy.sheetsOn : copy.sheetsOff} ›</Text>
          </Pressable>
        </View>
        {overlay.fpsAccess !== 'ready' ? (
          <Pressable
            accessibilityRole="button"
            style={s.card}
            onPress={() => navigation.navigate(ROUTES.SETTINGS)}>
            <Text style={s.text}>{labels.setupTitle} ›</Text>
            <Text style={s.label}>{labels.optionalFps}</Text>
          </Pressable>
        ) : null}
        <Text style={s.heading}>{copy.last}</Text>
        {last ? (
          <Pressable style={s.card} onPress={() => navigation.navigate(ROUTES.SESSION_DETAIL, { sessionId: last.id })}>
            <View style={s.row}>
              <Text numberOfLines={1} style={[s.text, s.grow]}>
                {last.gameName} · {last.levelName}
              </Text>
              <Text style={last.result === 'WIN' ? s.success : s.error}>{last.result}</Text>
            </View>
            <Text style={s.label}>
              {formatSessionDate(last.createdAt)}  ·  {formatDuration(last.durationSec)}  ·  {last.avgFps || '—'} {labels.fpsUnit}
            </Text>
          </Pressable>
        ) : <Text style={s.label}>{copy.pending}</Text>}
        <View style={s.row}>
          <Text style={s.heading}>{copy.device}</Text>
          <Text style={s.label}>{snapshot ? getThermalLabel(snapshot.thermalStatus) : '—'}</Text>
        </View>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <View style={s.row}>
          <TrendCard label={labels.fpsLabel} value={snapshot?.fps.toFixed(0) ?? '—'}
            unit={labels.hzUnit} values={history.map(item => item.fps)} />
          <TrendCard label={labels.tempLabel} value={snapshot?.batteryTempC.toFixed(1) ?? '—'}
            unit={labels.tempUnit} values={history.map(item => item.batteryTempC)} />
        </View>
        <View style={s.row}>
          <TrendCard label={labels.ramLabel} value={snapshot?.usedRamMb.toFixed(0) ?? '—'}
            unit={labels.ramUnit} values={history.map(item => item.usedRamMb)} />
          <TrendCard label={labels.thermalHeadroomLabel}
            value={snapshot?.thermalHeadroom?.toFixed(2) ?? '—'}
            values={history.flatMap(item => item.thermalHeadroom === null ? [] : [item.thermalHeadroom])} />
        </View>
        {snapshot ? (
          <Text style={s.label}>
            {labels.availableRamPrefix} {snapshot.availableRamMb} / {snapshot.totalRamMb} {labels.ramUnit}
            {'  ·  '}{labels.droppedFramesPrefix} {snapshot.droppedFrames}
          </Text>
        ) : null}
      </ScrollView>
      <OverlayProjectPickerModal visible={picker} projects={pickerProjects}
        onClose={() => setPicker(false)} onSelectProject={start} onCreateAndStart={create} />
    </SafeAreaView>
  );
}
