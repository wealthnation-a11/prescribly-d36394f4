import { useCallback, useEffect, useState } from 'react';

const BROWSER_NOTIFICATION_PREFERENCE = 'prescriblycare-browser-notifications-enabled';
const IN_APP_SOUND_PREFERENCE = 'prescriblycare-in-app-sound-enabled';
let sharedAudioContext: AudioContext | null = null;

export const areBrowserNotificationsEnabled = () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  try {
    return Notification.permission === 'granted'
      && window.localStorage.getItem(BROWSER_NOTIFICATION_PREFERENCE) !== 'false';
  } catch {
    return Notification.permission === 'granted';
  }
};

export const isInAppSoundEnabled = () => {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(IN_APP_SOUND_PREFERENCE) !== 'false';
  } catch {
    return true;
  }
};

export const activateInAppAudio = async () => {
  if (typeof window === 'undefined' || !window.AudioContext) return false;
  try {
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new window.AudioContext();
    }
    if (sharedAudioContext.state === 'suspended') await sharedAudioContext.resume();
    return sharedAudioContext.state === 'running';
  } catch {
    return false;
  }
};

export const playInAppAlertChime = () => {
  const context = sharedAudioContext;
  if (!isInAppSoundEnabled() || !context || context.state !== 'running') return;

  [880, 660].forEach((frequency, index) => {
    const startAt = context.currentTime + index * 0.18;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(0.12, startAt + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.16);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + 0.17);
  });
};

export const usePushNotifications = () => {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSupported, setIsSupported] = useState(false);
  const [inAppSoundEnabled, setInAppSoundEnabledState] = useState(true);

  useEffect(() => {
    const supported = typeof window !== 'undefined' && 'Notification' in window;
    setIsSupported(supported);
    setInAppSoundEnabledState(isInAppSoundEnabled());
    if (supported) {
      setPermission(Notification.permission);
      setIsSubscribed(areBrowserNotificationsEnabled());
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setIsSupported(false);
      return false;
    }

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      setIsSubscribed(result === 'granted');
      if (result === 'granted') {
        window.localStorage.setItem(BROWSER_NOTIFICATION_PREFERENCE, 'true');
      }
      return result === 'granted';
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    }
  }, []);

  const unsubscribe = useCallback(async () => {
    // Browser permission can only be revoked from the browser's own settings.
    setIsSubscribed(false);
    try {
      window.localStorage.setItem(BROWSER_NOTIFICATION_PREFERENCE, 'false');
    } catch {
      // The current page still reflects the preference even if storage is unavailable.
    }
  }, []);

  const setInAppSoundEnabled = useCallback(async (enabled: boolean) => {
    setInAppSoundEnabledState(enabled);
    try {
      window.localStorage.setItem(IN_APP_SOUND_PREFERENCE, String(enabled));
    } catch {
      // Keep the setting in component state for this visit.
    }
    if (enabled) {
      await activateInAppAudio();
      playInAppAlertChime();
    }
  }, []);

  const showNotification = useCallback((title: string, options?: NotificationOptions) => {
    if (areBrowserNotificationsEnabled()) {
      try {
        new Notification(title, {
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          ...options,
        });
      } catch {
        // In-app alerts remain available if system notifications cannot be shown.
      }
    }
  }, []);

  return {
    isSubscribed,
    permission,
    isSupported,
    inAppSoundEnabled,
    requestPermission,
    unsubscribe,
    showNotification,
    setInAppSoundEnabled,
  };
};