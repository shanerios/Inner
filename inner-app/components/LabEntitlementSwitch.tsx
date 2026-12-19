import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  getLabEntitlementMode, setLabEntitlementMode, subscribeLabEntitlement, type LabEntitlementMode,
} from '../core/labEntitlement';
import { INNER_LAB_BUILD } from '../core/innerLab';
import { clearMembershipCache } from '../src/core/subscriptions/membership';

const CHOICES: ReadonlyArray<{ id: LabEntitlementMode; label: string }> = [
  { id: 'live', label: 'LIVE' },
  { id: 'member', label: 'MEMBER' },
  { id: 'not_member', label: 'NOT MEMBER' },
];

/** Inner Lab only. Makes the app read as a member, as not a member, or as it really is. Renders nothing elsewhere. */
export default function LabEntitlementSwitch({ onChange }: { onChange?: (mode: LabEntitlementMode) => void }) {
  const [mode, setMode] = useState<LabEntitlementMode>(getLabEntitlementMode());
  useEffect(() => subscribeLabEntitlement(setMode), []);
  if (!INNER_LAB_BUILD) return null;
  const choose = async (next: LabEntitlementMode) => {
    await setLabEntitlementMode(next);
    clearMembershipCache();
    onChange?.(next);
  };
  return (
    <View style={styles.box}>
      <Text style={styles.title}>ENTITLEMENT TEST</Text>
      <View style={styles.row}>
        {CHOICES.map(choice => (
          <Pressable
            key={choice.id}
            onPress={() => { void choose(choice.id); }}
            style={[styles.choice, mode === choice.id && styles.choiceSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected: mode === choice.id }}
          >
            <Text style={styles.choiceText}>{choice.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.copy}>
        {mode === 'live' ? 'LIVE · Reads the real membership (this Lab build has none).'
          : mode === 'member' ? 'MEMBER · Premium content opens as it would for a member.'
          : 'NOT MEMBER · Premium content is gated as it would be for a free user.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', maxWidth: 330, alignSelf: 'center', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, marginBottom: 10, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(190,174,238,0.22)', backgroundColor: 'rgba(36,29,62,0.35)' },
  title: { color: '#C8BDF1', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1.35 },
  row: { flexDirection: 'row', marginTop: 8 },
  choice: { paddingHorizontal: 9, paddingVertical: 7, marginHorizontal: 3, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(190,174,238,0.22)' },
  choiceSelected: { borderColor: 'rgba(205,194,255,0.7)', backgroundColor: 'rgba(105,83,171,0.35)' },
  choiceText: { color: '#E4DCFF', fontFamily: 'Inter-Medium', fontSize: 8, letterSpacing: 1 },
  copy: { color: '#AAA2B5', fontFamily: 'Inter-ExtraLight', fontSize: 9, marginTop: 8, textAlign: 'center' },
});
