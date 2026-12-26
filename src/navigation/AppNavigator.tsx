import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { STRINGS } from '../config/strings';
import {
  COLORS,
  FONT_SIZES,
  LAYOUT,
  SPACING,
} from '../config/theme';
import { useAuth } from '../context/AuthContext';
import AnalyticsScreen from '../screens/AnalyticsScreen';
import SettingsScreen from '../screens/SettingsScreen';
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
    primary: COLORS.accent,
  },
};

interface TabIconProps {
  focused: boolean;
}

function tabIcon(symbol: string) {
  return function TabIcon({ focused }: TabIconProps) {
    return (
      <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>
        {symbol}
      </Text>
    );
  };
}

const renderDashboardIcon = tabIcon('⌂');
const renderSessionsIcon = tabIcon('▤');
const renderAnalyticsIcon = tabIcon('▥');
const renderSettingsIcon = tabIcon('⚙︎');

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
      <Tab.Screen
        name={ROUTES.ANALYTICS}
        component={AnalyticsScreen}
        options={{ title: STRINGS.tabs.analytics, tabBarIcon: renderAnalyticsIcon }}
      />
      <Tab.Screen
        name={ROUTES.SETTINGS}
        component={SettingsScreen}
        options={{ title: STRINGS.tabs.settings, tabBarIcon: renderSettingsIcon }}
      />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { isAuthenticated, isCheckingSession } = useAuth();

  if (isCheckingSession) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.accent} />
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
    backgroundColor: COLORS.background,
    borderTopColor: COLORS.border,
    borderTopWidth: 1,
    paddingTop: SPACING.sm,
  },
  tabBarLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  tabIcon: {
    fontSize: 23,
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
