import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

// Android widget text can't mix bold and regular, so drop the markdown markers
function plain(text) {
  return String(text || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1');
}

// Pick the biggest font that fits the widget's real size
function fit(text, width, height) {
  const w = (width || 250) - 32; // 16 padding each side
  const h = (height || 130) - 78; // padding + header + footer + gaps
  for (let size = 22; size >= 11; size -= 1) {
    const charsPerLine = Math.max(1, Math.floor(w / (size * 0.52)));
    const lines = Math.ceil((text.length * 1.12) / charsPerLine);
    const maxLines = Math.floor(h / (size * 1.3));
    if (maxLines >= 1 && lines <= maxLines) return { fontSize: size, maxLines };
  }
  return { fontSize: 11, maxLines: Math.max(1, Math.floor(h / (11 * 1.3))) };
}

export function TodayAffirmationWidget({ text, gradA, gradB, width, height }) {
  const quote = plain(text) || 'Peace and love, friend.';
  const size = fit(quote, width, height);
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
        text={quote}
        maxLines={size.maxLines}
        truncate="END"
        style={{ fontSize: size.fontSize, color: '#ffffff' }}
      />
      <TextWidget
        text="— Coco Love"
        style={{ fontSize: 11, color: '#ffffffdb' }}
      />
    </FlexWidget>
  );
}