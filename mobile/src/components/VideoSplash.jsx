import React, { useCallback, useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useEventListener } from 'expo';

export default function VideoSplash({ onReady, onDone }) {
  const { width, height } = useWindowDimensions();
  const videoW = Math.min(width, (height * 1080) / 2340);
  const videoH = (videoW * 2340) / 1080;
  const opacity = useRef(new Animated.Value(1)).current;
  const finished = useRef(false);

  const player = useVideoPlayer(
    require('../../assets/splash/logo-animation.mp4'),
    (p) => {
      p.loop = false;
      p.muted = true;
      p.play();
    }
  );

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    Animated.timing(opacity, {
      toValue: 0,
      duration: 400,
      useNativeDriver: true,
    }).start(() => onDone());
  }, [onDone, opacity]);

  useEventListener(player, 'playToEnd', finish);

  // safety net so a bad video can never trap the user
  useEffect(() => {
    const t = setTimeout(finish, 12000);
    return () => clearTimeout(t);
  }, [finish]);

  return (
    <Animated.View style={[styles.root, { opacity }]}>
      <Pressable style={styles.fill} onPress={finish}>
        <View style={{ flex: 1, backgroundColor: '#3a0045' }} />
        <VideoView
          player={player}
          style={{ width: videoW, height: videoH, alignSelf: 'center' }}
          contentFit="contain"
          nativeControls={false}
          onFirstFrameRender={onReady}
        />
        <View style={{ flex: 1, backgroundColor: '#e246fc' }} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#3a0045',
    zIndex: 9999,
  },
  fill: { flex: 1 },
});