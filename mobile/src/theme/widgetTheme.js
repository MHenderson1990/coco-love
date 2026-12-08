import React from 'react';
import { Platform } from 'react-native';
import { ExtensionStorage } from '@bacons/apple-targets';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { TodayAffirmationWidget } from '../../widgets/TodayAffirmationWidget';
import { PALETTES } from './palettes';

let widgetStorage = new ExtensionStorage('group.com.coco.houseoflove');

// 'rgba(247,134,180,0.28)' -> 'F786B4'
function rgbaToHex(rgba) {
  let m = String(rgba).match(/\d+/g);
  if (!m || m.length < 3) return 'FFFFFF';
  return m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase();
}

// 'rgba(255,205,225,0.35)' -> 0.35
function rgbaToAlpha(rgba) {
  let m = String(rgba).match(/[\d.]+/g);
  return m && m.length >= 4 ? Number(m[3]) : 0.28;
}

export function widgetColorsFor(palette) {
  let c = (PALETTES[palette] || PALETTES.purple).light;
  return { gradA: c.gradA, gradB: c.gradB, glow: c.glow };
}

// the gradient the Android widget should draw
export async function loadWidgetColors() {
  let gradA = (await AsyncStorage.getItem('widgetGradA')) || '#432175';
  let gradB = (await AsyncStorage.getItem('widgetGradB')) || '#241142';
  return { gradA, gradB };
}

// saves the accent gradient where the widgets can read it, and refreshes them
export async function syncWidgetTheme(palette) {
  let { gradA, gradB, glow } = widgetColorsFor(palette);
  try {
    if (Platform.OS === 'ios') {
      widgetStorage.set('widgetGradA', gradA.replace('#', ''));
      widgetStorage.set('widgetGradB', gradB.replace('#', ''));
      widgetStorage.set('widgetGlow', rgbaToHex(glow));
      widgetStorage.set('widgetGlowAlpha', rgbaToAlpha(glow));
      ExtensionStorage.reloadWidget();
    } else if (Platform.OS === 'android') {
      await AsyncStorage.setItem('widgetGradA', gradA);
      await AsyncStorage.setItem('widgetGradB', gradB);
      await AsyncStorage.setItem('widgetGlow', glow);
      let text = await AsyncStorage.getItem('widgetAffirmationText');
      requestWidgetUpdate({
        widgetName: 'TodayAffirmation',
        renderWidget: (info) => (
          <TodayAffirmationWidget
            text={text}
            gradA={gradA}
            gradB={gradB}
            width={info?.width}
            height={info?.height}
          />
        ),
      });
    }
  } catch (err) {
    // widgets keep their last colors
  }
}