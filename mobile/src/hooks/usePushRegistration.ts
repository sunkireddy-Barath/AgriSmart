import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { registerPushToken } from '@/api/hooks';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Registers this phone for targeted alerts (weather, schemes, farm tasks). Silent no-op
 * on simulators or when the project has no EAS project id yet; farmers without push
 * still receive SMS from the backend.
 */
export function usePushRegistration(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !Device.isDevice) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!projectId) return;
    (async () => {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('alerts', {
          name: 'Farm alerts',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      const { granted } = await Notifications.requestPermissionsAsync();
      if (!granted) return;
      const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
      await registerPushToken(data);
    })().catch(() => undefined);
  }, [enabled]);
}
