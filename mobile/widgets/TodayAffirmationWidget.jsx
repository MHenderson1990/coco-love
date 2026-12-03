import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

// Android widget text can't mix bold and regular, so drop the markdown markers
function plain(text) {
  return String(text || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1');
}

export function TodayAffirmationWidget({ text, gradA, gradB }) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        borderRadius: 16,
        padding: 16,
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundGradient: {
          from: gradA || '#432175',
          to: gradB || '#241142',
          orientation: 'TL_BR',
        },
      }}
    >
      <TextWidget
        text="✦ DAILY GEM"
        style={{ fontSize: 10, color: '#ffffffd9' }}
      />
      <TextWidget
        text={plain(text) || 'Peace and love, friend.'}
        style={{ fontSize: 17, color: '#ffffff' }}
      />
      <TextWidget
        text="— Coco Love"
        style={{ fontSize: 11, color: '#ffffffdb' }}
      />
    </FlexWidget>
  );
}