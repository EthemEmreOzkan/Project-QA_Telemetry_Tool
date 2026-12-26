import { StyleSheet } from 'react-native';
import { COLORS } from './theme';

export const screen = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, gap: 14, paddingBottom: 38 },
  title: { fontSize: 32, fontWeight: '700', letterSpacing: -1, color: COLORS.white },
  heading: { fontSize: 21, fontWeight: '600', letterSpacing: -0.5, color: COLORS.white, marginTop: 10 },
  name: { fontSize: 24, fontWeight: '600', letterSpacing: -0.6, color: COLORS.white },
  text: { fontSize: 15, color: COLORS.textPrimary, fontWeight: '500' },
  label: { fontSize: 13, lineHeight: 19, color: COLORS.textSecondary },
  error: { color: COLORS.danger },
  success: { color: COLORS.success },
  card: { padding: 18, gap: 12, backgroundColor: COLORS.surface, borderRadius: 22 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  grow: { flex: 1 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 16 },
  buttonLabel: { color: COLORS.background, fontSize: 16, fontWeight: '600' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surfaceElevated, borderRadius: 14, paddingHorizontal: 14 },
  selected: { backgroundColor: COLORS.white },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  input: { backgroundColor: COLORS.surfaceElevated, borderRadius: 14, minHeight: 48, paddingHorizontal: 14, color: COLORS.white },
  trend: { height: 34, gap: 2, flexDirection: 'row', alignItems: 'flex-end' },
  bar: { flex: 1, borderRadius: 3, maxWidth: 9, backgroundColor: COLORS.textSecondary },
});
