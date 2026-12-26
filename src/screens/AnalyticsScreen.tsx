import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TrendCard from '../components/TrendCard';
import { screen as s } from '../config/screenStyles';
import { STRINGS } from '../config/strings';
import { useSessions } from '../context/SessionContext';
import { summarizeSessions } from '../services/sessionAnalytics';
import { formatDuration } from '../services/sessionFormatter';

const copy = STRINGS.overview;

export default function AnalyticsScreen() {
  const { sessions, projects } = useSessions();
  const [selected, setSelected] = useState<string | null>(null);
  const names = useMemo(
    () => [...new Set([...projects.map(p => p.name), ...sessions.map(item => item.gameName)])],
    [projects, sessions],
  );
  const active = selected && names.includes(selected) ? selected : null;
  const stats = useMemo(
    () => summarizeSessions(active
      ? sessions.filter(item => item.gameName === active)
      : sessions),
    [active, sessions],
  );

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>{STRINGS.tabs.analytics}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
          {[null, ...names].map(name => (
            <Pressable
              key={name === null ? 'all' : 'project-' + name}
              accessibilityRole="button"
              accessibilityState={{ selected: active === name }}
              onPress={() => setSelected(name)}
              style={[s.secondary, active === name && s.selected]}>
              <Text style={active === name ? s.buttonLabel : s.text}>{name ?? copy.all}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {stats.count === 0 ? <Text style={s.label}>{copy.pending}</Text> : (
          <>
            <View style={s.row}>
              <TrendCard label={copy.attempts} value={String(stats.count)} />
              <TrendCard label={copy.winRate} value={String(stats.winRate)} unit="%" />
            </View>
            <View style={s.row}>
              <TrendCard label={copy.avgDuration} value={formatDuration(stats.averageDuration)} />
              <TrendCard label={STRINGS.sessionDetail.avgFpsLabel} value={stats.averageFps} />
            </View>
            <Text style={s.heading}>{copy.history}</Text>
            {stats.history.length ? (
              <View style={s.row}>
                <TrendCard label={copy.measured} value={String(stats.history.length)}
                  unit={copy.attempts} values={stats.history} />
              </View>
            ) : <Text style={s.label}>{copy.noFps}</Text>}
            <Text style={s.heading}>{copy.difficulty}</Text>
            <View style={s.card}>
              {stats.hardest.length ? stats.hardest.map(([label, count]) => (
                <View key={label} style={s.row}>
                  <Text style={[s.text, s.grow]}>{label}</Text>
                  <Text style={s.error}>{count} {copy.loss}</Text>
                </View>
              )) : <Text style={s.label}>{copy.noLosses}</Text>}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
