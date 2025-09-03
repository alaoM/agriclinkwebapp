import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.mikexenon.colagri';
const REMINDER_KEY = 'updateReminderDate';
const BLOCKED_KEY = 'isUpdateBlocked';
const REMINDER_DAYS = 10;

export const useEnforceStoreUpdate = () => {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const checkOTAUpdate = async () => {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          Alert.alert(
            'Update Available',
            'A new update is available and will be installed on restart.',
            [
              {
                text: 'Restart Now',
                onPress: async () => {
                  await Updates.fetchUpdateAsync();
                  await Updates.reloadAsync();
                }
              },
              {
                text: 'Later',
                style: 'cancel'
              }
            ]
          );
        }
      } catch (error) {
        console.log('OTA check failed:', error);
      }
    };

    const checkAndEnforceBuildUpdate = async () => {
      const today = new Date();
      const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
      const isLastDayOrAfter = today.getDate() >= lastDayOfMonth;

      if (!isLastDayOrAfter) return;

      try {
        const lastReminderRaw = await AsyncStorage.getItem(REMINDER_KEY);
        const blockedStatus = await AsyncStorage.getItem(BLOCKED_KEY);
        const lastReminder = lastReminderRaw ? new Date(lastReminderRaw) : null;

        const daysSinceLast = lastReminder
          ? Math.floor((today.getTime() - lastReminder.getTime()) / (1000 * 60 * 60 * 24))
          : REMINDER_DAYS;

        // Block the app after 10 days
        if (blockedStatus === 'true' || daysSinceLast >= REMINDER_DAYS) {
          await AsyncStorage.setItem(BLOCKED_KEY, 'true');
          setBlocked(true);
          return;
        }

        const lastPromptDay = lastReminder?.getDate();
        const hasPromptedToday = lastPromptDay === today.getDate();

        if (!hasPromptedToday) {
          Alert.alert(
            'Update Required',
            `A new version is available on the Play Store. You have ${REMINDER_DAYS - daysSinceLast} day(s) left to update before access is disabled.`,
            [
              {
                text: 'Update Now',
                onPress: () => Linking.openURL(PLAY_STORE_URL),
              },
              {
                text: 'Later',
                style: 'cancel',
              },
            ]
          );

          await AsyncStorage.setItem(REMINDER_KEY, today.toISOString());
        }
      } catch (err) {
        console.log('Build update enforcement error:', err);
      }
    };

    checkOTAUpdate();              // Check for EAS OTA update
    checkAndEnforceBuildUpdate();  // Enforce manual Play Store update
  }, []);

  return blocked;
};
