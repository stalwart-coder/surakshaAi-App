import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

export const FamilyScreen: React.FC = () => {
  const { familyMembers, toggleFamilyProtection, addFamilyMember } = useSecurity();
  const { colors } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Father');
  const [phone, setPhone] = useState('');

  const handleAdd = () => {
    if (!name.trim() || !phone.trim()) return;
    addFamilyMember({
      name,
      relation,
      phone,
      avatarBg: 'bg-blue-600',
      protectionEnabled: true,
      sharingLevel: 'ALERT_ONLY',
    });
    setName('');
    setPhone('');
    setModalVisible(false);
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View>
          <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Family Safety Circle</Text>
          <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
            Opt-in scam alert network for elderly parents
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => setModalVisible(true)}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={18} color="#ffffff" />
          <Text style={[TYPOGRAPHY.caption, { color: '#ffffff', fontWeight: '800' }]}>Add</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.privacyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="lock-closed" size={16} color={colors.primaryLight} style={{ marginRight: 6 }} />
        <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, flex: 1 }]}>
          Personal messages are never shared. Relatives only receive scam category warnings (e.g. Digital Arrest threat triggered).
        </Text>
      </View>

      <View style={{ gap: SPACING.md, marginTop: SPACING.sm }}>
        {familyMembers.map((member) => (
          <View
            key={member.id}
            style={[styles.memberCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <View style={styles.memberTop}>
              <View style={[styles.avatar, { backgroundColor: colors.accentBlue }]}>
                <Text style={[TYPOGRAPHY.cardTitle, { color: '#ffffff', fontWeight: '900' }]}>
                  {member.name.charAt(0)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text }]}>{member.name}</Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>• {member.relation}</Text>
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, fontFamily: 'monospace', marginTop: 2 }]}>
                  {member.phone}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => toggleFamilyProtection(member.id)}
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: member.protectionEnabled ? colors.successSurface : colors.surface,
                    borderColor: member.protectionEnabled ? colors.success : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    {
                      color: member.protectionEnabled ? colors.success : colors.textMuted,
                      fontWeight: '800',
                    },
                  ]}
                >
                  {member.protectionEnabled ? 'Guarded' : 'Paused'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.memberFooter, { borderTopColor: colors.border }]}>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                Sharing:{' '}
                <Text style={{ color: colors.text, fontWeight: '800' }}>
                  {member.sharingLevel.replace('_', ' ')}
                </Text>
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '600' }]}>
                {member.lastActive}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Add Member Modal */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>Add Family Member</Text>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 2, marginBottom: SPACING.md }]}>
              Protect family members from urgent extortion
            </Text>

            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: 4 }]}>
              NAME
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Papa / Mummy"
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText }]}
            />

            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginTop: SPACING.sm, marginBottom: 4 }]}>
              PHONE NUMBER
            </Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98200 00000"
              placeholderTextColor={colors.inputPlaceholder}
              keyboardType="phone-pad"
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText }]}
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={[styles.modalCancel, { borderColor: colors.border }]}
              >
                <Text style={[TYPOGRAPHY.buttonSecondary, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleAdd}
                style={[styles.modalSubmit, { backgroundColor: colors.primary }]}
              >
                <Text style={[TYPOGRAPHY.buttonPrimary, { color: '#ffffff' }]}>Add Member</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    gap: 4,
  },
  privacyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    marginVertical: SPACING.xs,
  },
  memberCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
  },
  memberTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusPill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  memberFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.sm,
    paddingTop: SPACING.xs,
    borderTopWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    width: '100%',
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
  },
  modalInput: {
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    fontSize: 14,
    borderWidth: 1,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
  },
  modalCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  modalSubmit: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
});
