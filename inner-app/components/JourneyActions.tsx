import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

type Props = {
  title?: string;
  onSave: (name: string) => Promise<void>;
  onDuplicate?: (name: string) => Promise<void>;
  onRemove?: () => Promise<void>;
};

export default function JourneyActions({ title, onSave, onDuplicate, onRemove }: Props) {
  const [mode, setMode] = useState<'menu' | 'name' | 'copy' | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => { if (!busy) setMode(null); };
  const edit = (copy = false) => {
    setName(copy ? (title ?? '').slice(0, 33) + ' (copy)' : title ?? '');
    setMode(copy ? 'copy' : 'name');
  };
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); setMode(null); }
    catch { Alert.alert('Could not save changes', 'Please try again.'); }
    finally { setBusy(false); }
  }
  const action = (label: string, press: () => void, disabled = false) => (
    <Pressable accessibilityRole="button" disabled={busy || disabled} style={styles.button} onPress={press}>
      <Text style={{ color: disabled ? '#777386' : label === 'Remove' ? '#ffb9b5' : '#e4dcff', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={title ? 'Manage ' + title : 'Save overnight journey'}
      onPress={() => title ? setMode('menu') : edit()} style={styles.button}>
      <Text style={{ color: '#dcd0ff', fontSize: title ? 18 : 15 }}>{title ? '•••' : 'Save journey'}</Text>
    </Pressable>
    {mode && <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView enabled={Platform.OS === 'ios'} behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{mode === 'menu' ? title : mode === 'copy' ? 'Duplicate journey' : title ? 'Rename journey' : 'Save overnight journey'}</Text>
          {mode === 'menu' ? <>
            {action('Rename', () => edit())}
            {onDuplicate && action('Duplicate', () => edit(true))}
            {onRemove && action('Remove', () => Alert.alert('Remove saved journey?', title, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Remove', style: 'destructive', onPress: () => void run(onRemove) },
            ]))}
          </> : <>
            <TextInput value={name} onChangeText={setName} autoFocus maxLength={40} editable={!busy}
              accessibilityLabel="Journey name" placeholder="Journey name" placeholderTextColor="#a39cb9" style={styles.input} />
            {action('Save', () => void run(() => (mode === 'copy' && onDuplicate ? onDuplicate : onSave)(name.trim())), !name.trim())}
          </>}
          {action('Cancel', close)}
        </View>
      </KeyboardAvoidingView>
    </Modal>}
  </>;
}
const styles = StyleSheet.create({
  button: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  backdrop: { flex: 1, backgroundColor: '#030311ba', alignItems: 'center', justifyContent: 'center', padding: 22 },
  sheet: { width: '100%', maxWidth: 360, borderRadius: 24, padding: 20, backgroundColor: '#181626', borderWidth: 1, borderColor: '#43395a' },
  title: { color: '#fff', fontFamily: 'CalSans-SemiBold', fontSize: 21, textAlign: 'center', marginBottom: 12 },
  input: { color: '#fff', fontSize: 17, backgroundColor: '#0c0b16', borderRadius: 12, padding: 14, marginBottom: 8 },
});
