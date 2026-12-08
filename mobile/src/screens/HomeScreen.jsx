import { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Alert, AppState, Share, Platform, Image, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { ExtensionStorage } from '@bacons/apple-targets';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { TodayAffirmationWidget } from '../../widgets/TodayAffirmationWidget';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import * as userApi from '../api/user';
import * as authApi from '../api/auth';
import * as affirmationsApi from '../api/affirmations';
import * as favoritesApi from '../api/favorites';
import * as feedbackApi from '../api/feedback';
import * as videosApi from '../api/videos';
import * as audioApi from '../api/audio';
import AnnouncementBanner from '../components/AnnouncementBanner';
import MessageSheet from '../components/MessageSheet';
import RichText from '../components/RichText';
import { LINKS } from '../constants/links';
import { loadWidgetColors } from '../theme/widgetTheme';

let widgetStorage = new ExtensionStorage('group.com.coco.houseoflove');

let DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
let FONTS = { bold: 'PlayfairDisplay_700Bold', italic: 'PlayfairDisplay_400Regular_Italic' };

function formatDuration(seconds) {
  if (!seconds) return '';
  let m = Math.floor(seconds / 60);
  let s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function labelOf(item) {
  return item.kind === 'video' ? (item.description || item.title) : (item.title || item.description);
}

// featured audio, featured video
function pickHome(videos, audio) {
  let all = [
    ...videos.map((v) => ({ ...v, kind: 'video' })),
    ...audio.map((a) => ({ ...a, kind: 'audio' })),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  let picks = [];
  let fa = all.find((i) => i.kind === 'audio' && i.featured);
  let fv = all.find((i) => i.kind === 'video' && i.featured);
  if (fa) picks.push(fa);
  if (fv) picks.push(fv);
  return picks;
}

// "YYYY-MM-DD" for a moment in a given time zone
function dayKey(date, tz) {
  let parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(date));
  let get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function addDays(key, n) {
  let [y, m, d] = key.split('-').map(Number);
  let t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

function Chip({ icon, label, onPress, active, colors, iconOnly }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      style={[
        styles.chip,
        iconOnly && styles.chipIcon,
        { backgroundColor: active ? colors.accentSoft : colors.surface, borderColor: active ? colors.accent : colors.line },
      ]}
    >
      <Ionicons name={icon} size={iconOnly ? 16 : 14} color={active ? colors.accent : colors.muted} />
      {iconOnly ? null : (
        <Text style={[styles.chipText, { color: active ? colors.accent : colors.muted }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export default function HomeScreen({ navigation }) {
  let { colors } = useTheme();
  let { user } = useAuth();
  let [me, setMe] = useState(user);
  let [checking, setChecking] = useState(false);
  let [meLoaded, setMeLoaded] = useState(false);
  let [tick, setTick] = useState(0);
  let checkingRef = useRef(false);
  let [affirmation, setAffirmation] = useState(null);
  let [saved, setSaved] = useState(false);
  let [journalOpen, setJournalOpen] = useState(false);
  let [media, setMedia] = useState([]);
  let affRef = useRef(null);

  let loadMe = useCallback(async () => {
    try {
      let res = await authApi.getMe();
      setMe(res?.user || res);
      setMeLoaded(true);
      setTick((t) => t + 1);
    } catch (err) {
      // offline: keep what we have
    }
  }, []);

  let loadToday = useCallback(async () => {
    try {
      let today = await affirmationsApi.getToday();
      if (today?._id !== affRef.current?._id) setSaved(false);
      affRef.current = today;
      setAffirmation(today);
    } catch (err) {
      // offline: keep what we have
    }
  }, []);

  let loadMedia = useCallback(async () => {
    try {
      let [videos, audio] = await Promise.all([
        videosApi.listVideos().catch(() => []),
        audioApi.listAudio().catch(() => []),
      ]);
      setMedia(pickHome(videos, audio));
    } catch (err) {
      // keep what we have
    }
  }, []);

  let refresh = useCallback(() => {
    loadMe();
    loadToday();
    loadMedia();
  }, [loadMe, loadToday, loadMedia]);

  useFocusEffect(refresh);

  useEffect(() => {
    let sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  let tz = me?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  let todayKey = dayKey(new Date(), tz);
  let lastKey = me?.lastOpenedDate ? dayKey(me.lastOpenedDate, tz) : null;
  let doneToday = lastKey === todayKey;
  let storedStreak = me?.currentStreak || 0;
  let streakAlive = lastKey === todayKey || lastKey === addDays(todayKey, -1);
  let streak = streakAlive ? storedStreak : 0;

  // a streak is consecutive days, so the checked days are the last N ending at lastKey
  let checked = new Set();
  if (lastKey) for (let k = 0; k < storedStreak; k++) checked.add(addDays(lastKey, -k));

  let dow = new Date(`${todayKey}T00:00:00Z`).getUTCDay();
  let monday = addDays(todayKey, -((dow + 6) % 7));
  let weekKeys = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i));

  async function syncWidget(text) {
    if (!text) return;
    if (Platform.OS === 'ios') {
      widgetStorage.set('widgetLastRevealedText', text);
      const pinnedRaw = widgetStorage.get('widgetIsPinned');
      const isPinned = pinnedRaw === 1 || pinnedRaw === '1' || pinnedRaw === true;
      if (!isPinned) widgetStorage.set('widgetAffirmationText', text);
      ExtensionStorage.reloadWidget();
    } else if (Platform.OS === 'android') {
      await AsyncStorage.setItem('widgetLastRevealedText', text);
      let isPinned = (await AsyncStorage.getItem('widgetIsPinned')) === '1';
      if (!isPinned) await AsyncStorage.setItem('widgetAffirmationText', text);
      let displayText = isPinned ? await AsyncStorage.getItem('widgetAffirmationText') : text;
      let { gradA, gradB } = await loadWidgetColors();
      requestWidgetUpdate({
        widgetName: 'TodayAffirmation',
        renderWidget: (info) => (
          <TodayAffirmationWidget
            text={displayText}
            gradA={gradA}
            gradB={gradB}
            width={info?.width}
            height={info?.height}
          />
        ),
      });
    }
  }

  async function handleCheckIn() {
    if (doneToday || checking) return;
    setChecking(true);
    try {
      let result = await userApi.checkIn();
      setMe((m) => ({ ...m, currentStreak: result.currentStreak, lastOpenedDate: new Date().toISOString() }));
      if (result.promoJustUnlocked) {
        setTimeout(() => {
          Alert.alert(
            '30 days ✨',
            'You reached a 30-day streak. Your reward is waiting in the You tab.',
            [{ text: 'See it', onPress: () => navigation.navigate('Reward') }, { text: 'Later' }]
          );
        }, 600);
      }
    } catch (err) {
      // offline: we'll try again the next time the app opens
    } finally {
      setChecking(false);
    }
  }

// opening the app for the day is the check-in
  useEffect(() => {
    if (!meLoaded || !affirmation || doneToday || checkingRef.current) return;
    checkingRef.current = true;
    handleCheckIn().finally(() => { checkingRef.current = false; });
  }, [tick, affirmation?._id]);

// keep the widget on today's message (a pinned favorite still wins)
  useEffect(() => {
    if (affirmation?.text) syncWidget(affirmation.text).catch(() => {});
  }, [affirmation?.text]);

  async function handleSave() {
    if (!affirmation) return;
    try {
      if (saved) {
        await favoritesApi.removeFavorite(affirmation._id);
        setSaved(false);
      } else {
        await favoritesApi.addFavorite(affirmation._id);
        setSaved(true);
      }
    } catch (err) {
      if (err.response?.status === 409) setSaved(true);
    }
  }

  async function handleShare() {
    if (!affirmation) return;
    try {
      await Share.share({ message: affirmation.text.replace(/\*+/g, '') });
    } catch (err) {
      // cancelled
    }
  }

  async function handleMore() {
    if (!affirmation) return;
    try {
      await feedbackApi.sendFeedback(affirmation._id, 'more');
      Alert.alert('Thanks', 'We\u2019ll keep that in mind.');
    } catch (err) {
      // non-blocking
    }
  }

  if (!me) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  let subText = doneToday || streak > 0
    ? 'Keep showing up for yourself.'
    : 'Start your streak today';

  // long messages step down in size so the card doesn't get huge
  let quoteLen = (affirmation?.text || '').replace(/\*+/g, '').length;
  let quoteSize = quoteLen <= 90 ? 25 : quoteLen <= 160 ? 21 : 18;
  let quoteLine = Math.round(quoteSize * 1.32);

  return (
    <SafeAreaView style={styles.wrap} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <AnnouncementBanner onPress={() => navigation.navigate('Announcements')} />

        

        {/* streak card */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View style={styles.streakTop}>
            <View style={styles.streakLeft}>
              <View style={[styles.flame, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="flame" size={22} color={colors.accent} />
              </View>
              <View style={{ flexShrink: 1 }}>
                <Text style={[styles.streakNum, { color: colors.ink }]}>
                  {streak} Day Streak
                </Text>
                <Text style={[styles.streakSub, { color: colors.muted }]}>{subText}</Text>
              </View>
            </View>
          </View>

          <View style={styles.week}>
            {weekKeys.map((key, i) => {
              let isToday = key === todayKey;
              let done = checked.has(key);
              return (
                <View
                  key={key}
                  style={[
                    styles.dayPill,
                    { backgroundColor: colors.bg, borderColor: 'transparent' },
                    isToday && { backgroundColor: colors.accentSoft, borderColor: colors.accent },
                  ]}
                >
                  <Text style={[styles.dayName, { color: isToday ? colors.accent : colors.muted }]}>
                    {DAY_LETTERS[i]}
                  </Text>
                  {done ? (
                    <View style={[styles.dayCircle, { backgroundColor: colors.accent }]}>
                      <Ionicons name="checkmark" size={16} color="#fff" />
                    </View>
                  ) : (
                    <View style={[styles.dayCircle, { borderColor: colors.line, borderWidth: 1.5, borderStyle: 'dashed' }]}>
                      <Text style={[styles.dayNum, { color: colors.muted }]}>{Number(key.slice(8))}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        <Text style={[styles.greeting, { color: colors.ink }]}>
          Peace and love,{' '}
          <Text style={{ fontFamily: 'PlayfairDisplay_400Regular_Italic' }}>{me.name}</Text>.
        </Text>

        {/* daily gem */}
        <View style={{ gap: 10 }}>
          <LinearGradient
            colors={[colors.gradA, colors.gradB]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.quoteCard}
          >
            <View style={[styles.glow, { backgroundColor: colors.glow }]} />
            <Text style={styles.quoteTag}>✦ DAILY GEM</Text>
            <RichText
              style={[styles.quoteText, { fontSize: quoteSize, lineHeight: quoteLine }]}
              text={affirmation?.text || 'Peace and love, friend.'}
              fonts={FONTS}
            />
            <Text style={styles.quoteAuthor}>— Coco Love</Text>
          </LinearGradient>

          <View style={styles.chipRow}>
            <Chip colors={colors} icon="create-outline" label="Add to journal" onPress={() => affirmation && setJournalOpen(true)} />
            <Chip colors={colors} icon="heart-outline" label="More like this" onPress={handleMore} />
            <Chip colors={colors} iconOnly icon={saved ? 'bookmark' : 'bookmark-outline'} label={saved ? 'Saved' : 'Save'} active={saved} onPress={handleSave} />
            <Chip colors={colors} iconOnly icon="share-outline" label="Share" onPress={handleShare} />
          </View>
        </View>

                {/* poems & sessions */}
        {media.length > 0 ? (
          <View>
            <View style={styles.sectionHead}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>Poetry & Other Content</Text>
              <Pressable onPress={() => navigation.navigate('Watch')} hitSlop={8}>
                <Text style={[styles.sectionLink, { color: colors.accent }]}>View All →</Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, marginHorizontal: -22 }}
              contentContainerStyle={{ gap: 12, paddingHorizontal: 22 }}
            >
              {media.map((item) => (
                <Pressable
                  key={`${item.kind}-${item._id}`}
                  style={[styles.mediaCard, { backgroundColor: colors.surface, borderColor: colors.line }]}
                  onPress={() => navigation.navigate('Watch', { openId: item._id })}
                >
                  <View style={[styles.mediaThumb, { backgroundColor: colors.accentSoft }]}>
                    {item.coverUrl ? (
                      <Image source={{ uri: item.coverUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    ) : (
                      <Ionicons name={item.kind === 'audio' ? 'headset' : 'play'} size={32} color={colors.accent} />
                    )}
                    <View style={styles.mediaBadge}>
                      <Ionicons name={item.kind === 'audio' ? 'headset' : 'play'} size={10} color="#fff" />
                      <Text style={styles.mediaBadgeText}>{item.kind === 'audio' ? 'AUDIO' : 'VIDEO'}</Text>
                    </View>
                    {item.locked ? (
                      <View style={styles.mediaLock}>
                        <Ionicons name="lock-closed" size={11} color="#fff" />
                      </View>
                    ) : null}
                    {item.duration ? (
                      <Text style={styles.mediaDur}>{formatDuration(item.duration)}</Text>
                    ) : null}
                  </View>
                  <View style={styles.mediaInfo}>
                    {item.category ? (
                      <Text style={[styles.mediaCat, { color: colors.accent }]} numberOfLines={1}>
                        {item.category.toUpperCase()}
                      </Text>
                    ) : null}
                    <Text style={[styles.mediaTitle, { color: colors.ink }]} numberOfLines={2}>
                      {labelOf(item)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* connect */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line, gap: 16 }]}>
          <View>
            <Text style={[styles.connectTitle, { color: colors.ink }]}>Connect Beyond the App</Text>
            <Text style={[styles.connectSub, { color: colors.muted }]}>
              Explore the website and follow along on socials.
            </Text>
          </View>

          <Pressable
            style={[styles.webBtn, { backgroundColor: colors.accent }]}
            onPress={() => Linking.openURL(LINKS.website).catch(() => Alert.alert('Could not open link'))}
          >
            <Ionicons name="globe-outline" size={16} color="#fff" />
            <Text style={styles.webBtnText}>{'Visit Coco\u2019s House of Love'}</Text>
          </Pressable>

          <View style={styles.socialRow}>
            {[
              { icon: 'logo-instagram', label: 'Instagram', url: LINKS.instagram },
              { icon: 'logo-tiktok', label: 'TikTok', url: LINKS.tiktok },
            ].map((s) => (
              <Pressable
                key={s.label}
                style={[styles.socialPill, { backgroundColor: colors.bg, borderColor: colors.line }]}
                onPress={() => Linking.openURL(s.url).catch(() => Alert.alert('Could not open link'))}
              >
                <Ionicons name={s.icon} size={18} color={colors.ink} />
                <Text style={[styles.socialText, { color: colors.ink }]}>{s.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.brandWrap}>
            <Text style={[styles.brand, { color: colors.muted }]}>
              LOVE <Text style={{ color: colors.accent }}>G.E.M.S.</Text>
            </Text>
            <Image
              source={require('../../assets/logo-mark.png')}
              style={styles.brandLogo}
              resizeMode="contain"
            />
          </View>
      </ScrollView>

      <MessageSheet
        key={journalOpen ? affirmation?._id : 'none'}
        affirmation={journalOpen ? affirmation : null}
        colors={colors}
        onClose={() => setJournalOpen(false)}
      />
    </SafeAreaView>
  );
}

let styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: 'transparent' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 28, gap: 22 },
  greeting: { fontSize: 22, lineHeight: 28, fontFamily: 'PlayfairDisplay_400Regular', marginBottom: -8 },
  card: { borderWidth: 1, borderRadius: 24, padding: 18 },
  streakTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 },
  streakLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  flame: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  streakNum: { fontSize: 17, fontWeight: '700' },
  streakSub: { fontSize: 12, marginTop: 1 },
  checkBtn: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999 },
  checkText: { fontSize: 12.5, fontWeight: '700' },
  week: { flexDirection: 'row', gap: 6 },
  dayPill: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: 14, borderWidth: 1 },
  dayName: { fontSize: 11, fontWeight: '700' },
  dayCircle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: 11.5, fontWeight: '700' },

  quoteCard: { borderRadius: 24, paddingHorizontal: 26, paddingTop: 26, paddingBottom: 24, overflow: 'hidden' },
  glow: { position: 'absolute', width: 220, height: 220, borderRadius: 110, top: -80, right: -60 },
  quoteTag: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6, color: 'rgba(255,255,255,0.85)', marginBottom: 14 },
  quoteText: { fontSize: 25, lineHeight: 33, color: '#fff', fontFamily: 'PlayfairDisplay_500Medium', marginBottom: 16 },
  quoteAuthor: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.86)' },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 32, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1 },
  chipIcon: { width: 32, paddingHorizontal: 0 },
  chipText: { fontSize: 12.5, fontWeight: '600' },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { fontSize: 22, fontFamily: 'PlayfairDisplay_500Medium' },
  sectionLink: { fontSize: 13, fontWeight: '600' },
  mediaCard: { width: 172, borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  mediaThumb: { width: '100%', height: 118, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  mediaBadge: {
    position: 'absolute', left: 8, top: 8, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(18,16,23,0.72)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999,
  },
  mediaBadgeText: { color: '#fff', fontSize: 9.5, fontWeight: '700', letterSpacing: 0.6 },
  mediaLock: {
    position: 'absolute', right: 8, top: 8, width: 22, height: 22, borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center',
  },
  mediaDur: {
    position: 'absolute', right: 8, bottom: 8, color: '#1D1A22', fontSize: 10.5, fontWeight: '700',
    backgroundColor: 'rgba(255,255,255,0.92)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
  },
  mediaInfo: { padding: 12 },
  mediaCat: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, marginBottom: 3 },
  mediaTitle: { fontSize: 14, fontWeight: '700', lineHeight: 19 },
  connectTitle: { fontSize: 21, fontFamily: 'PlayfairDisplay_500Medium' },
  connectSub: { fontSize: 13, marginTop: 4 },
  webBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 999 },
  webBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  socialRow: { flexDirection: 'row', gap: 10 },
  socialPill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 14, borderWidth: 1 },
  socialText: { fontSize: 13.5, fontWeight: '600' },
  brand: { textAlign: 'center', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  brandWrap: { alignItems: 'center', gap: 10 },
  brandLogo: { width: 64, height: 64 },
});