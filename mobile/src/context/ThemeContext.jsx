import { createContext, useContext, useEffect, useState } from 'react';
import { Platform, AppState } from 'react-native';
import { PALETTES } from '../theme/palettes';
import { useAuth } from './AuthContext';
import * as userApi from '../api/user';
import * as authApi from '../api/auth';
import { PHOTO_KEYS } from '../theme/photos';
import { ExtensionStorage } from '@bacons/apple-targets';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { TodayAffirmationWidget } from '../../widgets/TodayAffirmationWidget';

let widgetStorage = new ExtensionStorage('group.com.coco.houseoflove');

let ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  let { user } = useAuth();
  let [palette, setPaletteState] = useState('purple');
  let [mode, setModeState] = useState('light');
  let [background, setBackgroundState] = useState('default');
  let [todayPhoto, setTodayPhotoState] = useState('sky');
  let [themeReady, setThemeReady] = useState(false);
  // adopt the user's saved preferences on login
  useEffect(() => {
    if (user?.preferences) {
      let saved = user.preferences.colorPalette;
      if (saved && PALETTES[saved]) setPaletteState(saved);
      if (user.preferences.background) setBackgroundState(user.preferences.background);
      if (user.preferences.theme) setModeState(user.preferences.theme);
      if (user.preferences.todayPhoto && (PHOTO_KEYS.includes(user.preferences.todayPhoto) || user.preferences.todayPhoto.startsWith('http'))) {
          setTodayPhotoState(user.preferences.todayPhoto);
          widgetStorage.set('widgetBackgroundPhoto', user.preferences.todayPhoto);
          ExtensionStorage.reloadWidget();
      }
      setThemeReady(true);
    }
  }, [user?._id]);

    // pick up theme changes made on another device when the app comes back to the foreground
  useEffect(() => {
    if (!user?._id) return undefined;
    let sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      try {
        let res = await authApi.getMe();
        let p = (res?.user || res)?.preferences;
        if (!p) return;
        if (p.colorPalette && PALETTES[p.colorPalette]) setPaletteState(p.colorPalette);
        if (p.theme) setModeState(p.theme);
        if (p.background) setBackgroundState(p.background);
      } catch (err) {
        // offline: keep the current theme
      }
    });
    return () => sub.remove();
  }, [user?._id]);

  async function setPalette(next) {
    setPaletteState(next);
    try {
      await userApi.updateMe({ preferences: { colorPalette: next } });
    } catch (err) {
      // keep the local change even if the save fails
    }
  }

  async function setMode(next) {
    setModeState(next);
    try {
      await userApi.updateMe({ preferences: { theme: next } });
    } catch (err) {
      // keep the local change even if the save fails
    }
  }

  async function setBackground(next) {
    setBackgroundState(next);
    try {
      await userApi.updateMe({ preferences: { background: next } });
    } catch (err) {
      // keep local change even if save fails
    }
  }

  async function setTodayPhoto(next) {
    setTodayPhotoState(next);

    if (Platform.OS === 'ios') {
      widgetStorage.set('widgetBackgroundPhoto', next);
      ExtensionStorage.reloadWidget();
    } else if (Platform.OS === 'android') {
      let text = await AsyncStorage.getItem('widgetAffirmationText');
      await AsyncStorage.setItem('widgetTodayPhoto', next);
      requestWidgetUpdate({
        widgetName: 'TodayAffirmation',
        renderWidget: () => <TodayAffirmationWidget text={text} photoKey={next} />,
      });
    }

    try {
      await userApi.updateMe({ preferences: { todayPhoto: next } });
    } catch (err) {
      // keep local change even if save fails
    }
  }

  let colors = (PALETTES[palette] || PALETTES.purple)[mode] || PALETTES.purple.light;

  return (
    <ThemeContext.Provider value={{ colors, palette, setPalette, mode, setMode, background, setBackground, todayPhoto, setTodayPhoto, themeReady }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

