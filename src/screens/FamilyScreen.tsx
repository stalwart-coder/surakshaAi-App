import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../store/securityStore';
import { useAuth } from '../store/authStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { validateIndianPhone } from '../services/auth/authService';
import {
  fetchFamilyCircle,
  addFamilyMemberApi,
  updateFamilyMemberApi,
  removeFamilyMemberApi,
} from '../services/api/apiClient';
import { confirmAction, showAlert } from '../utils/alerts';

const RELATIONS = ['Father', 'Mother', 'Spouse', 'Child', 'Sibling', 'Other'];
const SHARING_LEVELS: Array<{ key: 'ALERT_ONLY' | 'CATEGORY_ONLY'; label: string }> = [
  { key: 'ALERT_ONLY', label: 'Alert Only (Recommended)' },
  { key: 'CATEGORY_ONLY', label: 'Category + Risk Level' },
];

export const FamilyScreen: React.FC = () => {
  const { familyMembers, toggleFamilyProtection, addFamilyMember, removeFamilyMember } = useSecurity();
  const { user } = useAuth();
  const { colors } = useTheme();

  const isSignedInUser = Boolean(user && user.authMethod !== 'GUEST');
  const [remoteMembers, setRemoteMembers] = useState<any[]>([]);
  const [sharedAlerts, setSharedAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('Father');
  const [phone, setPhone] = useState('');
  const [sharingLevel, setSharingLevel] = useState<'ALERT_ONLY' | 'CATEGORY_ONLY'>('ALERT_ONLY');
  const [formError, setFormError] = useState('');

  const loadCircle = async () => {
    if (!isSignedInUser) return;
    setLoading(true);
    try {
      const data = await fetchFamilyCircle();
      setRemoteMembers(data.members || []);
      setSharedAlerts(data.alerts || []);
    } catch {
      // Fall back to local stored members when offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCircle();
  }, [user?.id]);

  const displayedMembers = isSignedInUser && remoteMembers.length > 0 ? remoteMembers : familyMembers;

  const handleAdd = async () => {
    setFormError('');
    if (!name.trim()) {
      setFormError('Please enter a family member name.');
      return;
    }
    const phoneCheck = validateIndianPhone(phone);
    if (!phoneCheck.isValid) {
      setFormError(phoneCheck.error || 'Enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (isSignedInUser) {
      try {
        const res = await addFamilyMemberApi({
          name: name.trim(),
          relation,
          phone: phoneCheck.formatted,
          sharingLevel,
        });
        if (res?.member) {
          setRemoteMembers((prev) => [res.member, ...prev]);
        }
      } catch (e: any) {
        if (e?.message !== 'BACKEND_UNREACHABLE') {
          setFormError(e?.message || 'Could not add family member.');
          return;
        }
        addFamilyMember({
          name: name.trim(),
          relation,
          phone: phoneCheck.formatted,
          avatarBg: 'bg-blue-600',
          protectionEnabled: true,
          sharingLevel,
        });
      }
    } else {
      addFamilyMember({
        name: name.trim(),
        relation,
        phone: phoneCheck.formatted,
        avatarBg: 'bg-blue-600',
        protectionEnabled: true,
        sharingLevel,
      });
    }

    setName('');
    setPhone('');
    setFormError('');
    setModalVisible(false);
  };

  const handleToggle = async (member: any) => {
    if (isSignedInUser && member.id.startsWith('fam_')) {
      try {
        const res = await updateFamilyMemberApi(member.id, {
          protectionEnabled: !member.protectionEnabled,
        });
        if (res?.member) {
          setRemoteMembers((prev) => prev.map((m) => (m.id === member.id ? res.member : m)));
          return;
        }
      } catch {}
    }
    toggleFamilyProtection(member.id);
  };

  const handleRemove = (member: any) => {
    confirmAction(
      'Remove Family Member',
      `Remove ${member.name} from your Family Safety Circle?`,
      async () => {
        if (isSignedInUser && member.id.startsWith('fam_')) {
          try {
            await removeFamilyMemberApi(member.id);
            setRemoteMembers((prev) => prev.filter((m) => m.id !== member.id));
          } catch {}
        }
        removeFamilyMember(member.id);
      },
      'Remove',
      true
    );
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Family Circle</Text>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
            Share high-risk scam warnings with trusted family members
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => {
            setFormError('');
            setModalVisible(true);
          }}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={18} color="#ffffff" />
          <Text style={[TYPOGRAPHY.caption, { color: '#ffffff', fontWeight: '800' }]}>Add</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.privacyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="lock-closed" size={16} color={colors.primaryLight} style={{ marginRight: 6 }} />
        <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, flex: 1 }]}>
          {isSignedInUser
            ? 'Synced with your authenticated account. Personal message content is never shared — only scam category warnings.'
            : 'Guest/Offline Mode: Members are saved locally on this device. Sign in to sync Family Circle alerts with the backend.'}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color={colors.primaryLight} style={{ marginTop: 30 }} />
      ) : displayedMembers.length === 0 ? (
        <View style={[styles.emptyBox, { borderColor: colors.border }]}>
          <Ionicons name="people-outline" size={38} color={colors.textMuted} />
          <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text, marginTop: 8 }]}>
            No family members linked yet
          </Text>
          <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 4, textAlign: 'center' }]}>
            Tap Add to invite a trusted family member using their phone number.
          </Text>
        </View>
      ) : (
        <View style={{ gap: SPACING.md, marginTop: SPACING.sm }}>
          {displayedMembers.map((member) => (
            <View
              key={member.id}
              style={[styles.memberCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={styles.memberTop}>
                <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                  <Text style={[TYPOGRAPHY.cardTitle, { color: '#ffffff', fontWeight: '900' }]}>
                    {member.name.charAt(0).toUpperCase()}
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
                  onPress={() => handleToggle(member)}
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
                    {(member.sharingLevel || 'ALERT_ONLY').replace('_', ' ')}
                  </Text>
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontWeight: '600' }]}>
                    {member.lastActive || 'Active'}
                  </Text>
                  <TouchableOpacity onPress={() => handleRemove(member)}>
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}

      {sharedAlerts.length > 0 && (
        <View style={{ marginTop: SPACING.lg }}>
          <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: 8 }]}>
            RECENT SHARED FAMILY ALERTS
          </Text>
          {sharedAlerts.slice(0, 5).map((al) => (
            <View
              key={al.id}
              style={[styles.privacyCard, { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 6 }]}
            >
              <Ionicons name="notifications-outline" size={16} color={colors.warning} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>
                  {al.scamCategory} ({al.riskLevel})
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                  Notified {al.notifiedCount} guarded member(s) • {new Date(al.createdAt).toLocaleString()}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Add Member Modal */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>Add Family Member</Text>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textMuted, marginTop: 2, marginBottom: SPACING.sm }]}>
              Protect family members from urgent extortion scams
            </Text>

            {!!formError && (
              <View style={{ backgroundColor: colors.dangerSurface, padding: 8, borderRadius: RADIUS.md, marginBottom: 8 }}>
                <Text style={[TYPOGRAPHY.caption, { color: colors.dangerText }]}>{formError}</Text>
              </View>
            )}

            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginBottom: 4 }]}>NAME</Text>
            <TextInput
              value={name}
              onChangeText={(v) => { setName(v); setFormError(''); }}
              placeholder="e.g. Rajesh / Sunita"
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText }]}
            />

            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginTop: SPACING.sm, marginBottom: 4 }]}>RELATION</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {RELATIONS.map((rel) => (
                <TouchableOpacity
                  key={rel}
                  onPress={() => setRelation(rel)}
                  style={[
                    styles.relChip,
                    {
                      backgroundColor: relation === rel ? colors.primaryMuted : colors.surface,
                      borderColor: relation === rel ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: relation === rel ? colors.primaryLight : colors.text }]}>
                    {rel}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginTop: SPACING.sm, marginBottom: 4 }]}>PHONE NUMBER</Text>
            <TextInput
              value={phone}
              onChangeText={(v) => { setPhone(v); setFormError(''); }}
              placeholder="+91 98200 00000"
              placeholderTextColor={colors.inputPlaceholder}
              keyboardType="phone-pad"
              style={[styles.modalInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText }]}
            />

            <Text style={[TYPOGRAPHY.sectionTitle, { color: colors.textSecondary, marginTop: SPACING.sm, marginBottom: 4 }]}>SHARING LEVEL</Text>
            <View style={{ gap: 6 }}>
              {SHARING_LEVELS.map((lvl) => (
                <TouchableOpacity
                  key={lvl.key}
                  onPress={() => setSharingLevel(lvl.key)}
                  style={[
                    styles.relChip,
                    {
                      backgroundColor: sharingLevel === lvl.key ? colors.primaryMuted : colors.surface,
                      borderColor: sharingLevel === lvl.key ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={[TYPOGRAPHY.caption, { color: sharingLevel === lvl.key ? colors.primaryLight : colors.text }]}>
                    {lvl.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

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
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: SPACING.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: RADIUS.xl,
    marginTop: SPACING.sm,
  },
  memberCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1,
  },
  memberTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  memberFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    marginTop: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  modalCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
  },
  modalInput: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    fontSize: 13,
  },
  relChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
  },
  modalCancel: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  modalSubmit: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
});
