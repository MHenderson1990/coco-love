import { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator, Pressable,
  Modal, TextInput, Alert, KeyboardAvoidingView,
  Animated, PanResponder, ScrollView, Keyboard,
} from 'react-native';
import * as favoritesApi from '../api/favorites';
import * as journalApi from '../api/journal';
import RichText from './RichText';
import VoiceRecorder from './VoiceRecorder';
import { useAuth } from '../context/AuthContext';

let MOODS = ['🥹', '😢', '🤗', '😌', '🤬'];

export default function MessageSheet({ affirmation, colors, onClose }) {
  let [saved, setSaved] = useState(false);
  let [saving, setSaving] = useState(false);
  let [mood, setMood] = useState(null);
  let [text, setText] = useState('');
  let [busy, setBusy] = useState(false);
  let { user } = useAuth();
  let isPaid = user?.tier === 'paid' || user?.role === 'admin';
  let [voiceNote, setVoiceNote] = useState(null);
  let [voiceBusy, setVoiceBusy] = useState(false);
  let savedRef = useRef(false);

  function handleClose() {
    if (!savedRef.current && voiceNote?.key) journalApi.destroyVoice(voiceNote.key);
    onClose();
  }

  let closeRef = useRef(handleClose);
  closeRef.current = handleClose;
  let translateY = useRef(new Animated.Value(0)).current;
  let pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => { if (g.dy > 0) translateY.setValue(g.dy); },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.8) {
          Keyboard.dismiss();
          closeRef.current();
        } else {
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
        }
      },
    })
  ).current;

  async function save() {
    if (!affirmation || saved) return;
    setSaving(true);
    try {
      await favoritesApi.addFavorite(affirmation._id);
      setSaved(true);
    } catch (err) {
      if (err.response?.status === 409) setSaved(true);
      else Alert.alert('Could not save', 'Try again in a moment.');
    } finally {
      setSaving(false);
    }
  }

  async function writeEntry() {
    if (!mood && !text.trim() && !voiceNote) {
      Alert.alert('Nothing to save', 'Add a mood, write something, or record a voice note.');
      return;
    }
    setBusy(true);
    try {
      await journalApi.createEntry(affirmation._id, mood, text.trim(), voiceNote || undefined);
      savedRef.current = true;
      Alert.alert('Saved to your journal', 'Find it in the Journal tab.');
      onClose();
    } catch (err) {
      Alert.alert('Could not save', 'Try again in a moment.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={!!affirmation} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView style={styles.sheetWrap} behavior="padding">
        <Pressable style={styles.backdrop} onPress={handleClose} />
        <Animated.View style={[styles.sheet, { backgroundColor: colors.surface, transform: [{ translateY }] }]}>
          <View {...pan.panHandlers}>
            <View style={[styles.grabber, { backgroundColor: colors.line }]} />
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.ink }]}>Message</Text>
              <Pressable onPress={handleClose} hitSlop={10}>
                <Text style={{ color: colors.muted, fontSize: 20 }}>✕</Text>
              </Pressable>
            </View>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            showsVerticalScrollIndicator={false}
          >

          <RichText style={[styles.message, { color: colors.ink }]} text={affirmation?.text} fonts={{ bold: 'PlayfairDisplay_700Bold', italic: 'PlayfairDisplay_400Regular_Italic' }} />

          <Pressable
            style={[
              styles.saveBtn,
              { backgroundColor: saved ? colors.accentSoft : colors.bg, borderColor: saved ? colors.accent : colors.line },
            ]}
            onPress={save}
            disabled={saving || saved}
          >
            <Text style={[styles.saveText, { color: saved ? colors.accent : colors.muted }]}>
              {saved ? 'Saved to favorites ✓' : saving ? 'Saving…' : 'Save to favorites'}
            </Text>
          </Pressable>

          <Text style={[styles.label, { color: colors.muted }]}>WRITE ABOUT IT</Text>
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
                <Text style={{ fontSize: 20 }}>{m}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            style={[styles.input, { backgroundColor: colors.bg, color: colors.ink }]}
            placeholder="What did this bring up?"
            placeholderTextColor={colors.muted}
            multiline
            value={text}
            onChangeText={setText}
          />

          {isPaid ? (
            <>
              <Text style={[styles.label, { color: colors.muted }]}>VOICE NOTE</Text>
              {voiceNote ? (
                <View style={[styles.voiceChip, { backgroundColor: colors.bg, borderColor: colors.accent }]}>
                  <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '600' }}>🎙 Voice note attached</Text>
                  <Pressable onPress={() => { journalApi.destroyVoice(voiceNote.key); setVoiceNote(null); }} hitSlop={8}>
                    <Text style={{ color: colors.muted, fontSize: 13, fontWeight: '600' }}>Remove</Text>
                  </Pressable>
                </View>
              ) : voiceBusy ? (
                <View style={[styles.voiceChip, { backgroundColor: colors.bg, borderColor: colors.line }]}>
                  <ActivityIndicator color={colors.accent} />
                  <Text style={{ color: colors.muted, fontSize: 13 }}>Saving voice…</Text>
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
              )}
            </>
          ) : null}

          <Pressable
            style={[styles.btn, { backgroundColor: colors.accent, opacity: busy ? 0.6 : 1 }]}
            onPress={writeEntry}
            disabled={busy}
          >
            <Text style={[styles.btnText, { color: '#fff' }]}>
              {busy ? 'Saving…' : 'Write journal entry'}
            </Text>
          </Pressable>
        </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

let styles = StyleSheet.create({
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 34, maxHeight: '92%' },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sheetTitle: { fontSize: 18, fontWeight: '600' },
  message: { fontSize: 17, lineHeight: 25, marginBottom: 16, fontFamily: 'PlayfairDisplay_400Regular' },
  saveBtn: { borderWidth: 1, borderRadius: 13, paddingVertical: 13, alignItems: 'center', marginBottom: 18 },
  saveText: { fontSize: 13, fontWeight: '700' },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3, marginBottom: 10 },
  moods: { flexDirection: 'row', gap: 7, marginBottom: 16 },
  moodBtn: { flex: 1, aspectRatio: 1, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { borderRadius: 12, padding: 13, fontSize: 14, minHeight: 80, textAlignVertical: 'top', marginBottom: 16 },
  btn: { borderRadius: 13, paddingVertical: 14, alignItems: 'center' },
  btnText: { fontSize: 13, fontWeight: '700' },
  voiceChip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 16 },
});