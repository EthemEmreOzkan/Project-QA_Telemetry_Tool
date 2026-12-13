import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ListRenderItem } from 'react-native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import AddSessionModal from '../components/AddSessionModal';
import SessionListItem from '../components/SessionListItem';
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import { useSessions } from '../context/SessionContext';
import { ROUTES } from '../navigation/routes';
import type { AppStackParamList, MainTabParamList } from '../navigation/routes';
import type { CreateSessionInput, QASession } from '../types/session';

type SessionsScreenProps = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, typeof ROUTES.SESSIONS>,
  NativeStackScreenProps<AppStackParamList>
>;

function keyExtractor(item: QASession): string {
  return item.id;
}

function ItemSeparator() {
  return <View style={styles.separator} />;
}

function SessionsScreen({ navigation }: SessionsScreenProps) {
  const {
    sessions,
    isLoading,
    error,
    refreshSessions,
    addSession,
    removeSession,
  } = useSessions();

  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);

  const filteredSessions = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    if (!normalizedQuery) {
      return sessions;
    }

    return sessions.filter(session =>
      session.gameName.toLowerCase().includes(normalizedQuery),
    );
  }, [sessions, searchQuery]);

  const handleSessionPress = useCallback(
    (sessionId: string) => {
      navigation.navigate(ROUTES.SESSION_DETAIL, { sessionId });
    },
    [navigation],
  );

  const handleDeletePress = useCallback(
    (session: QASession) => {
      Alert.alert(
        STRINGS.sessions.deleteAlertTitle,
        `${session.gameName} — ${session.levelName}\n\n${STRINGS.sessions.deleteAlertMessage}`,
        [
          {
            text: STRINGS.sessions.cancelButton,
            style: 'cancel',
          },
          {
            text: STRINGS.sessions.confirmDeleteButton,
            style: 'destructive',
            onPress: async () => {
              try {
                await removeSession(session.id);
              } catch {
                Alert.alert(
                  STRINGS.sessions.deleteAlertTitle,
                  STRINGS.sessionDetail.deleteError,
                );
              }
            },
          },
        ],
      );
    },
    [removeSession],
  );

  const renderSessionItem: ListRenderItem<QASession> = useCallback(
    ({ item }) => (
      <SessionListItem
        session={item}
        onPress={handleSessionPress}
        onDeletePress={handleDeletePress}
      />
    ),
    [handleSessionPress, handleDeletePress],
  );

  async function handleAddSessionSubmit(input: CreateSessionInput) {
    await addSession(input);
  }

  function renderBody() {
    if (isLoading) {
      return (
        <View style={styles.centeredState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.stateDescription}>
            {STRINGS.sessions.loadingText}
          </Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.centeredState}>
          <Text style={styles.errorTitle}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={refreshSessions}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.retryButtonPressed,
            ]}>
            <Text style={styles.retryButtonText}>
              {STRINGS.sessions.retryButton}
            </Text>
          </Pressable>
        </View>
      );
    }

    if (filteredSessions.length === 0) {
      const hasSearchQuery = searchQuery.trim().length > 0;

      return (
        <View style={styles.centeredState}>
          <Text style={styles.emptyTitle}>
            {hasSearchQuery
              ? STRINGS.sessions.noSearchMatchTitle
              : STRINGS.sessions.emptyTitle}
          </Text>
          <Text style={styles.stateDescription}>
            {hasSearchQuery
              ? STRINGS.sessions.noSearchMatchDescription
              : STRINGS.sessions.emptyDescription}
          </Text>
        </View>
      );
    }

    return (
      <FlatList
        data={filteredSessions}
        keyExtractor={keyExtractor}
        renderItem={renderSessionItem}
        ItemSeparatorComponent={ItemSeparator}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      />
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <View style={styles.toolbar}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={STRINGS.sessions.searchPlaceholder}
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          style={styles.searchInput}
        />

        <Pressable
          accessibilityLabel={STRINGS.sessions.addButtonAccessibility}
          accessibilityRole="button"
          onPress={() => setIsAddModalVisible(true)}
          style={({ pressed }) => [
            styles.addButton,
            pressed && styles.addButtonPressed,
          ]}>
          <Text style={styles.addButtonText}>+</Text>
        </Pressable>
      </View>

      {renderBody()}

      <AddSessionModal
        visible={isAddModalVisible}
        onClose={() => setIsAddModalVisible(false)}
        onSubmit={handleAddSessionSubmit}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: LAYOUT.minTouchTarget,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADII.sm,
    paddingHorizontal: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  addButton: {
    width: LAYOUT.minTouchTarget,
    height: LAYOUT.minTouchTarget,
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  addButtonText: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '700',
    color: COLORS.white,
    lineHeight: 30,
  },
  listContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  separator: {
    height: SPACING.md,
  },
  centeredState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
  },
  emptyTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  errorTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.danger,
    textAlign: 'center',
  },
  stateDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    minHeight: LAYOUT.minTouchTarget,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADII.sm,
    backgroundColor: COLORS.primary,
  },
  retryButtonPressed: {
    backgroundColor: COLORS.primaryPressed,
  },
  retryButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default SessionsScreen;
