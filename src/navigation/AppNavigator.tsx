import { StyleSheet, Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { STRINGS } from '../config/strings';
import { COLORS, FONT_SIZES, LAYOUT } from '../config/theme';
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
    <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>◉</Text>
  );
}

function renderSessionsIcon({ focused }: TabIconProps) {
  return (
    <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>☰</Text>
  );
}

function MainTabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: styles.tabBar,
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
  const { isAuthenticated } = useAuth();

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
    height: LAYOUT.tabBarHeight,
    backgroundColor: COLORS.surface,
    borderTopColor: COLORS.border,
    borderTopWidth: 1,
    paddingBottom: 6,
    paddingTop: 6,
  },
  tabBarLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  tabIcon: {
    fontSize: FONT_SIZES.lg,
    color: COLORS.textMuted,
  },
  tabIconFocused: {
    color: COLORS.primary,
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
});

export default AppNavigator;
