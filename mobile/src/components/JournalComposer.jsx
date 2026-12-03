import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, Alert, Keyboard, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as journalApi from '../api/journal';
import VoiceRecorder from './VoiceRecorder';
import { useAuth } from '../context/AuthContext';

let MOODS = ['🥹', '😢', '🤗', '😌', '🤬'];

export default function JournalComposer({ colors, isPaid, onCreated, onUpgrade }) {
  let { user } = useAuth();
  let userId = user?._id || user?.id;
  let draftKey = `journalDraft:${userId}`;
  let [text, setText] = useState('');
  let [mood, setMood] = useState(null);
  let [voiceNote, setVoiceNote] = useState(null); // { key, durationMillis }
  let [voiceBusy, setVoiceBusy] = useState(false);
  let [busy, setBusy] = useState(false);
  let [focused, setFocused] = useState(false);
  let [loaded, setLoaded] = useState(false);

  // bring back an unfinished draft
  useEffect(() => {
    if (!userId) return;
    AsyncStorage.getItem(draftKey)
      .then((raw) => {
        if (!raw) return;
        try {
          let d = JSON.parse(raw);
          setText(d.text || '');
          setMood(d.mood || null);
          if (d.voiceKey) setVoiceNote({ key: d.voiceKey, durationMillis: 0 });
        } catch (err) {
          // bad draft: ignore it
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [draftKey]);

  // keep the draft saved as they type
  useEffect(() => {
    if (!loaded || !userId) return undefined;
    let t = setTimeout(() => {
      if (!text && !mood && !voiceNote) {
        AsyncStorage.removeItem(draftKey).catch(() => {});
      } else {
        AsyncStorage.setItem(
          draftKey,
          JSON.stringify({ text, mood, voiceKey: voiceNote?.key || null })
        ).catch(() => {});
      }
    }, 400);
    return () => clearTimeout(t);
  }, [text, mood, voiceNote, loaded, draftKey]);

  async function save() {
    if (busy) return;
    if (!mood && !text.trim() && !voiceNote) {
      Alert.alert('Nothing to save', 'Add a mood, write something, or record a voice note.');
      return;
    }
    setBusy(true);
    try {
      let created = await journalApi.createFreeform(mood, text.trim(), [], voiceNote || undefined);
      setText('');
      setMood(null);
      setVoiceNote(null);
      AsyncStorage.removeItem(draftKey).catch(() => {});
      Keyboard.dismiss();
      onCreated(created);
    } catch (err) {
      Alert.alert('Could not save', 'Try again in a moment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: focused ? colors.accent : colors.line },
      ]}
    >
      <Text style={[styles.label, { color: colors.ink }]}>How do you feel?</Text>
      <View style={styles.moods}>
        {MOODS.map((m) => (
          <Pressable
            key={m}
            style={[
              styles.moodBtn,
              { backgroundColor: colors.bg, borderColor: 'transparent' },
              mood === m && { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            ]}
            onPress={() => setMood(mood === m ? null : m)}
          >
            <Text style={{ fontSize: 22 }}>{m}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[styles.label, { color: colors.ink }]}>What's on your heart?</Text>
      <TextInput
        style={[styles.input, { color: colors.ink, borderColor: colors.line }]}
        placeholder="Start writing…"
        placeholderTextColor={colors.muted}
        multiline
        value={text}
        onChangeText={setText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />

      {isPaid ? (
        voiceNote ? (
          <View style={[styles.voiceChip, { backgroundColor: colors.bg, borderColor: colors.accent }]}>
            <Text style={[styles.chipText, { color: colors.ink }]}>🎙 Voice note attached</Text>
            <Pressable
              onPress={() => { journalApi.destroyVoice(voiceNote.key); setVoiceNote(null); }}
              hitSlop={8}
            >
              <Text style={[styles.chipText, { color: colors.muted }]}>Remove</Text>
            </Pressable>
          </View>
        ) : voiceBusy ? (
          <View style={[styles.voiceChip, { backgroundColor: colors.bg, borderColor: colors.line }]}>
            <ActivityIndicator color={colors.accent} />
            <Text style={[styles.chipText, { color: colors.muted }]}>Saving voice…</Text>
          </View>
        ) : (
          <VoiceRecorder
            onSave={async (uri) => {
              setVoiceBusy(true);
              try {
                let saved = await journalApi.uploadVoiceNote(uri);
                setVoiceNote({ key: saved.key, durationMillis: 0 });
              } catch (err) {
                Alert.alert('Voice upload failed', String(err?.message || err));
              } finally {
                setVoiceBusy(false);
              }
            }}
            onDiscard={() => {}}
          />
        )
      ) : (
        <Pressable
          style={[styles.lockChip, { backgroundColor: colors.bg, borderColor: colors.line }]}
          onPress={onUpgrade}
        >
          <Ionicons name="mic-outline" size={16} color={colors.muted} />
          <Text style={[styles.chipText, { color: colors.muted }]}>Voice note</Text>
          <Ionicons name="lock-closed" size={12} color={colors.muted} />
        </Pressable>
      )}

      <Pressable
        style={[styles.saveBtn, { backgroundColor: colors.accent, opacity: busy ? 0.6 : 1 }]}
        onPress={save}
        disabled={busy}
      >
        <Text style={styles.saveText}>{busy ? 'Saving…' : 'Save entry'}</Text>
      </Pressable>
    </View>
  );
}

let styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 12 },
  label: { fontSize: 17, fontFamily: 'PlayfairDisplay_500Medium' },
  moods: { flexDirection: 'row', justifyContent: 'space-between' },
  moodBtn: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: {
    fontSize: 15, lineHeight: 22, minHeight: 84, textAlignVertical: 'top',
    borderWidth: 1, borderRadius: 12, padding: 12,
  },
  voiceChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 12, padding: 14 },
  lockChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  chipText: { fontSize: 13, fontWeight: '600' },
  saveBtn: { borderRadius: 999, paddingVertical: 13, alignItems: 'center' },
  saveText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});