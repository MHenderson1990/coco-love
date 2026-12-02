import { useCallback, useState, useRef } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator, Pressable,
  Modal, TextInput, Alert, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import * as affirmationsApi from '../api/affirmations';
import * as favoritesApi from '../api/favorites';
import * as journalApi from '../api/journal';
import MonthFilter from '../components/MonthFilter';
import RichText from '../components/RichText';
import VoiceRecorder from '../components/VoiceRecorder';
import { useAuth } from '../context/AuthContext';
import MessageSheet from '../components/MessageSheet';

export default function HistoryScreen({ navigation }) {
  let { colors } = useTheme();
  let [items, setItems] = useState([]);
  let [loading, setLoading] = useState(true);
  let [month, setMonth] = useState(null);
  let [active, setActive] = useState(null); // the tapped message

  let load = useCallback(() => {
    let alive = true;
    affirmationsApi.getHistory()
      .then((data) => { if (alive) setItems(data); })
      .catch(() => { if (alive) setItems([]); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  useFocusEffect(load);

  function formatDate(value) {
    let date = new Date(value);
    let dateOnly = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

    let now = new Date();
    let todayOnly = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    let diff = Math.round((todayOnly - dateOnly) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  let shown = month
    ? items.filter((e) => {
        let d = new Date(e.scheduledDate);
        return d.getUTCFullYear() === month.getFullYear() && d.getUTCMonth() === month.getMonth();
      })
    : items;

  return (
    <SafeAreaView style={[styles.wrap, { backgroundColor: 'transparent' }]} edges={['top']}>
      <Pressable onPress={() => navigation.goBack()}>
        <Text style={[styles.back, { color: colors.muted }]}>‹ Back</Text>
      </Pressable>

      <Text style={[styles.title, { color: colors.ink }]}>Past messages</Text>
      <Text style={[styles.sub, { color: colors.muted }]}>Tap a message to save it or journal about it.</Text>

      <MonthFilter value={month} onChange={setMonth} />

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={[styles.empty, { color: colors.muted }]}>
              {month ? 'No messages this month.' : 'Your first message will appear here tomorrow morning.'}
            </Text>
          }
          renderItem={({ item }) => (
            <Pressable
              style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.line }]}
              onPress={() => setActive(item)}
            >
              <Text style={[styles.date, { color: colors.accent }]}>
                {formatDate(item.scheduledDate).toUpperCase()}
              </Text>
              <RichText style={[styles.text, { color: colors.ink }]} text={item.text} fonts={{ bold: 'PlayfairDisplay_700Bold', italic: 'PlayfairDisplay_400Regular_Italic' }} />
            </Pressable>
          )}
        />
      )}

      <MessageSheet
        key={active?._id || 'none'}
        affirmation={active}
        colors={colors}
        onClose={() => setActive(null)}
      />
    </SafeAreaView>
  );
}


let styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 22 },
  back: { fontSize: 15, marginTop: 12, marginBottom: 6 },
  title: { fontSize: 24, fontWeight: '500', letterSpacing: -0.4 },
  sub: { fontSize: 13.5, marginTop: 5, marginBottom: 16 },
  list: { gap: 9, paddingBottom: 24 },
  row: { borderWidth: 1, borderRadius: 15, padding: 15 },
  date: { fontSize: 10, fontWeight: '700', letterSpacing: 1.2, marginBottom: 7 },
  text: { fontSize: 15, lineHeight: 22, fontFamily: 'PlayfairDisplay_400Regular' },
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14, lineHeight: 21 },
});