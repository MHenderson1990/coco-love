import React from 'react';
import { TodayAffirmationWidget } from './widgets/TodayAffirmationWidget';
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function widgetTaskHandler(props) {
  let widgetInfo = props.widgetInfo;

  if (widgetInfo.widgetName !== 'TodayAffirmation') return;

  let text = await AsyncStorage.getItem('widgetAffirmationText');
  let gradA = (await AsyncStorage.getItem('widgetGradA')) || '#432175';
  let gradB = (await AsyncStorage.getItem('widgetGradB')) || '#241142';

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      props.renderWidget(<TodayAffirmationWidget text={text} gradA={gradA} gradB={gradB} />);
      break;
    default:
      break;
  }
}