// components/GuardianAboutModal.tsx
import React from 'react';
import { Modal, View, Text, Pressable, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

type Props = {
  visible: boolean;
  onDismiss: () => void;
};

export const GUARDIAN_MEANING =
  'Guardians are functional personifications of cultivated felt signatures: qualities of awareness trained to activate ' +
  'at specific moments within a dream. They do not need to appear as figures or independent entities. A Guardian may ' +
  'be felt internally, through a change in the dream environment, or as an apparently external presence. Its form is ' +
  'personal; its recognizable function defines the practice.';

export const GUARDIAN_PERSONIFICATION =
  'Dreams naturally translate feelings into characters, spaces, and presences. An entity-like expression is valid if ' +
  'it arises naturally, but it is neither required nor the goal. The Guardian framework does not require a particular ' +
  'metaphysical belief.';

export const GUARDIAN_AVAILABILITY =
  'Available now: Guardian I’s Cultivation, free. Guardian I’s other paths and Guardians II–V are still in ' +
  'production. Subscribing does not unlock them yet.';

// Matches The Garden's "?" sheet: dimmed backdrop, warm dark bottom sheet, gold title, single gold OK button.
export default function GuardianAboutModal({ visible, onDismiss }: Props) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const handleDismiss = () => {
    Haptics.selectionAsync().catch(() => {});
    onDismiss();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
      presentationStyle="overFullScreen"
      statusBarTranslucent
      accessibilityViewIsModal
    >
      <View style={{ flex: 1 }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleDismiss} accessibilityLabel="Close">
          <View style={styles.backdrop} />
        </Pressable>
        <View style={styles.sheetWrap} pointerEvents="box-none">
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom + 18, 24) }]}>
            <ScrollView
              style={{ maxHeight: windowHeight * 0.58 }}
              contentContainerStyle={{ paddingBottom: 6 }}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.title} accessibilityRole="header">What is a Guardian?</Text>
              <Text style={styles.body}>{GUARDIAN_MEANING}</Text>
              <Text style={styles.body}>{GUARDIAN_PERSONIFICATION}</Text>
              <Text style={styles.availability}>{GUARDIAN_AVAILABILITY}</Text>
            </ScrollView>
            <View style={styles.actions}>
              <Pressable
                onPress={handleDismiss}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="OK"
                style={styles.okButton}
              >
                <Text style={styles.okText}>OK</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    paddingTop: 28,
    paddingHorizontal: 28,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    backgroundColor: 'rgba(8,5,3,0.97)',
    borderTopWidth: 1,
    borderColor: 'rgba(180,140,80,0.2)',
  },
  title: {
    color: 'rgba(220,185,100,0.95)',
    fontSize: 18,
    fontWeight: '600',
    fontFamily: 'CalSans-SemiBold',
    marginBottom: 16,
  },
  body: {
    fontFamily: 'Inter-ExtraLight',
    fontSize: 13,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.65)',
    marginBottom: 12,
  },
  availability: {
    fontFamily: 'Inter-ExtraLight',
    fontSize: 13,
    lineHeight: 20,
    color: 'rgba(220,185,100,0.85)',
    marginBottom: 12,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 18 },
  okButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(200,160,80,0.6)',
    backgroundColor: 'rgba(180,140,80,0.15)',
    minWidth: 80,
    alignItems: 'center',
  },
  okText: { fontFamily: 'CalSans-SemiBold', fontSize: 13, color: 'rgba(220,185,100,1)' },
});
