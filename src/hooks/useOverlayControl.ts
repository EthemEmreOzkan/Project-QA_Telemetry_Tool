import { useCallback, useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Alert, AppState, PermissionsAndroid, Platform } from 'react-native';
import { STRINGS } from '../config/strings';
import {
  hasOverlayPermission,
  isOverlayModuleAvailable,
  isOverlayRunning,
  requestOverlayPermission,
  getFpsAccess,
  type FpsAccess,
  startOverlay,
  stopOverlay,
  subscribeToOverlayState,
} from '../native/overlayBridge';

interface UseOverlayControlResult {
  isAvailable: boolean;
  hasPermission: boolean;
  isRunning: boolean;
  isToggling: boolean;
  fpsAccess: FpsAccess;
  overlayError: string | null;
  requestAccess: () => Promise<void>;
  openPermissionSettings: () => Promise<void>;
  toggleOverlay: (nextActive: boolean, gameName: string) => Promise<void>;
}

const ANDROID_TIRAMISU_API = 33;

async function requestNotificationPermissionIfNeeded(): Promise<void> {
  if (
    Platform.OS !== 'android' ||
    Number(Platform.Version) < ANDROID_TIRAMISU_API
  ) {
    return;
  }

  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  const alreadyGranted = await PermissionsAndroid.check(permission);
  if (alreadyGranted) {
    return;
  }

  await PermissionsAndroid.request(permission, {
    title: STRINGS.dashboard.notificationPermissionTitle,
    message: STRINGS.dashboard.notificationPermissionMessage,
    buttonPositive: STRINGS.dashboard.permissionAllowButton,
    buttonNegative: STRINGS.sessions.cancelButton,
  });
}

export function useOverlayControl(): UseOverlayControlResult {
  const focused = useIsFocused();
  const isAvailable = isOverlayModuleAvailable();
  const [hasPermission, setHasPermission] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [fpsAccess, setFpsAccess] = useState<FpsAccess>('offline');
  const [overlayError, setOverlayError] = useState<string | null>(null);

  async function requestAccess() {
    try {
      setFpsAccess(await getFpsAccess(true));
    } catch {
      setFpsAccess('offline');
    }
  }

  const syncOverlayStatus = useCallback(async () => {
    if (!isAvailable) {
      return;
    }

    try {
      const [permitted, running] = await Promise.all([
        hasOverlayPermission(),
        isOverlayRunning(),
      ]);
      setHasPermission(permitted);
      setIsRunning(running);
      setFpsAccess(await getFpsAccess());
    } catch {
      setOverlayError(STRINGS.dashboard.overlayStatusReadError);
    }
  }, [isAvailable]);

  useEffect(() => {
    if (!focused) {
      return;
    }
    syncOverlayStatus();

    const interval = setInterval(() => {
      if (AppState.currentState === 'active' && isAvailable) {
        getFpsAccess().then(setFpsAccess).catch(() => setFpsAccess('offline'));
      }
    }, 2500);

    const unsubscribeOverlayState = subscribeToOverlayState(running => {
      setIsRunning(running);
    });

    const appStateSubscription = AppState.addEventListener(
      'change',
      nextState => {
        if (nextState === 'active') {
          syncOverlayStatus();
        }
      },
    );

    return () => {
      clearInterval(interval);
      unsubscribeOverlayState();
      appStateSubscription.remove();
    };
  }, [focused, isAvailable, syncOverlayStatus]);

  const openPermissionSettings = useCallback(async () => {
    if (!isAvailable) {
      setOverlayError(STRINGS.dashboard.overlayUnavailableError);
      return;
    }

    setOverlayError(null);
    try {
      await requestOverlayPermission();
    } catch {
      setOverlayError(STRINGS.dashboard.overlayPermissionOpenError);
    }
  }, [isAvailable]);

  const toggleOverlay = useCallback(
    async (nextActive: boolean, gameName: string) => {
      if (isToggling) {
        return;
      }

      if (!isAvailable) {
        setOverlayError(STRINGS.dashboard.overlayUnavailableError);
        return;
      }

      setIsToggling(true);
      setOverlayError(null);

      try {
        if (!nextActive) {
          await stopOverlay();
          setIsRunning(false);
          return;
        }

        const permitted = await hasOverlayPermission();
        setHasPermission(permitted);

        if (!permitted) {
          Alert.alert(
            STRINGS.dashboard.overlayPermissionAlertTitle,
            STRINGS.dashboard.overlayPermissionAlertMessage,
            [
              { text: STRINGS.sessions.cancelButton, style: 'cancel' },
              {
                text: STRINGS.dashboard.openOverlaySettingsButton,
                onPress: () => {
                  openPermissionSettings();
                },
              },
            ],
          );
          return;
        }

        await requestNotificationPermissionIfNeeded();

        const trimmedGameName = gameName.trim();
        const started = await startOverlay(trimmedGameName);
        setIsRunning(started);
        if (!started) {
          setOverlayError(STRINGS.dashboard.overlayStartError);
        }
      } catch {
        setOverlayError(STRINGS.dashboard.overlayStartError);
      } finally {
        setIsToggling(false);
      }
    },
    [isAvailable, isToggling, openPermissionSettings],
  );

  return {
    isAvailable,
    hasPermission,
    isRunning,
    isToggling,
    fpsAccess,
    overlayError,
    requestAccess,
    openPermissionSettings,
    toggleOverlay,
  };
}
