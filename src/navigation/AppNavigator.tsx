import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STRINGS } from '../config/strings';
import {
  BORDER_RADII,
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import { useAuth } from '../context/AuthContext';
import DashboardScreen from '../screens/DashboardScreen';
import LoginScreen from '../screens/LoginScreen';
import SessionDetailScreen from '../screens/SessionDetailScreen';
import SessionsScreen from '../screens/SessionsScreen';
import { ROUTES } from './routes';
import type {
  AppStackParamList,
  AuthStackParamList,
  MainTabParamList,
} from './routes';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const APP_NAVIGATION_THEME = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: COLORS.background,
    card: COLORS.surface,
    text: COLORS.textPrimary,
    border: COLORS.border,
    primary: COLORS.primary,
  },
};

interface TabIconProps {
  focused: boolean;
}

function renderDashboardIcon({ focused }: TabIconProps) {
  return (
    <View style={[styles.tabIconPill, focused && styles.tabIconPillFocused]}>
      <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>◉</Text>
    </View>
  );
}

function renderSessionsIcon({ focused }: TabIconProps) {
  return (
    <View style={[styles.tabIconPill, focused && styles.tabIconPillFocused]}>
      <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>☰</Text>
    </View>
  );
}

function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, SPACING.sm);

  const tabBarStyle = useMemo(
    () => [
      styles.tabBar,
      {
        height: LAYOUT.tabBarHeight + bottomInset,
        paddingBottom: bottomInset,
      },
    ],
    [bottomInset],
  );

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle,
        tabBarLabelStyle: styles.tabBarLabel,
      }}>
      <Tab.Screen
        name={ROUTES.DASHBOARD}
        component={DashboardScreen}
        options={{
          title: STRINGS.tabs.dashboard,
          tabBarIcon: renderDashboardIcon,
        }}
      />
      <Tab.Screen
        name={ROUTES.SESSIONS}
        component={SessionsScreen}
        options={{
          title: STRINGS.tabs.sessions,
          tabBarIcon: renderSessionsIcon,
        }}
      />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { isAuthenticated, isCheckingSession } = useAuth();

  if (isCheckingSession) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>{STRINGS.app.checkingSession}</Text>
      </View>
    );
  }

  return (
    <NavigationContainer theme={APP_NAVIGATION_THEME}>
      {isAuthenticated ? (
        <AppStack.Navigator
          screenOptions={{
            headerStyle: styles.stackHeader,
            headerTintColor: COLORS.textPrimary,
            headerTitleStyle: styles.stackHeaderTitle,
            contentStyle: styles.stackContent,
          }}>
          <AppStack.Screen
            name={ROUTES.MAIN_TABS}
            component={MainTabNavigator}
            options={{ headerShown: false }}
          />
          <AppStack.Screen
            name={ROUTES.SESSION_DETAIL}
            component={SessionDetailScreen}
            options={{ title: STRINGS.screens.sessionDetailTitle }}
          />
        </AppStack.Navigator>
      ) : (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name={ROUTES.LOGIN} component={LoginScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: COLORS.surface,
    borderTopColor: COLORS.border,
    borderTopWidth: 1,
    paddingTop: SPACING.sm,
  },
  tabBarLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  tabIconPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 2,
    borderRadius: BORDER_RADII.full,
  },
  tabIconPillFocused: {
    backgroundColor: COLORS.accentMuted,
  },
  tabIcon: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textMuted,
  },
  tabIconFocused: {
    color: COLORS.accent,
  },
  stackHeader: {
    backgroundColor: COLORS.surface,
  },
  stackHeaderTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  stackContent: {
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
  },
  loadingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
});

export default AppNavigator;
