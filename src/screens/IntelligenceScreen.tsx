import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THREAT_ENCYCLOPEDIA } from '../constants/scamDatabase';
import { fetchScamIntelligence, refreshScamIntelligence } from '../services/api/apiClient';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

export const IntelligenceScreen: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const { language } = useSecurity();
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(THREAT_ENCYCLOPEDIA[0].id);
  const [cloudIntel, setCloudIntel] = useState<any>(null);
  const [refreshingIntel, setRefreshingIntel] = useState(false);

  useEffect(() => {
    fetchScamIntelligence()
      .then((res) => {
        if (res?.intelligence) setCloudIntel(res.intelligence);
      })
      .catch(() => {});
  }, []);

  const handleRefreshIntel = async () => {
    setRefreshingIntel(true);
    try {
      const res = await refreshScamIntelligence();
      if (res?.intelligence) setCloudIntel(res.intelligence);
    } catch {
    } finally {
      setRefreshingIntel(false);
    }
  };

  const filtered = THREAT_ENCYCLOPEDIA.filter((entry) => {
    const q = searchQuery.toLowerCase();
    return (
      entry.title.toLowerCase().includes(q) ||
      entry.category.toLowerCase().includes(q) ||
      (entry.hindiTitle && entry.hindiTitle.toLowerCase().includes(q)) ||
      (entry.gujaratiTitle && entry.gujaratiTitle.toLowerCase().includes(q))
    );
  });

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <Ionicons name="arrow-back" size={18} color={colors.primaryLight} style={{ marginRight: 4 }} />
            <Text style={{ color: colors.primaryLight, fontSize: 13, fontWeight: '700' }}>Back to Alerts</Text>
          </TouchableOpacity>
        )}
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Cyber Threat Intelligence</Text>
        <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
          Modus operandi, warning signs & official advisories
        </Text>
      </View>

      {/* Search Bar */}
      <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={16} color={colors.textMuted} style={{ marginRight: 6 }} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search scam types (Digital Arrest, KYC, Discom)..."
          placeholderTextColor={colors.inputPlaceholder}
          style={[styles.searchInput, { color: colors.inputText }]}
        />
      </View>

      {/* Versioned Cloud Scam Advisories */}
      {cloudIntel && (
        <View
          style={{
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: RADIUS.lg,
            padding: SPACING.md,
            marginBottom: SPACING.md,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>
              Official Advisories (v{cloudIntel.version})
            </Text>
            <TouchableOpacity onPress={handleRefreshIntel} disabled={refreshingIntel}>
              <Text style={[TYPOGRAPHY.caption, { color: colors.primary, fontWeight: '700' }]}>
                {refreshingIntel ? 'Checking...' : 'Check updates'}
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 2, marginBottom: 8 }]}>
            {cloudIntel.cadence} · Last updated: {new Date(cloudIntel.lastUpdated).toLocaleDateString()}
          </Text>
          {(cloudIntel.items || []).slice(0, 4).map((item: any) => (
            <View
              key={item.id}
              style={{
                paddingVertical: 6,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.border,
              }}
            >
              <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>
                {item.title} ({item.severity})
              </Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                Source: {item.sourceName} · {item.recommendation}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Encyclopedia Accordions */}
      <View style={{ gap: SPACING.md, marginTop: SPACING.xs }}>
        {filtered.map((entry) => {
          const isExpanded = expandedId === entry.id;
          const localizedTitle =
            language === 'hi' && entry.hindiTitle
              ? entry.hindiTitle
              : language === 'gu' && entry.gujaratiTitle
                ? entry.gujaratiTitle
                : entry.title;

          return (
            <View
              key={entry.id}
              style={[
                styles.entryCard,
                { backgroundColor: colors.card, borderColor: isExpanded ? colors.primary : colors.border },
              ]}
            >
              <TouchableOpacity
                onPress={() => toggleExpand(entry.id)}
                activeOpacity={0.75}
                style={styles.entryTop}
              >
                <View style={{ flex: 1, paddingRight: SPACING.sm }}>
                  <View style={styles.entryBadges}>
                    <View style={[styles.catBadge, { backgroundColor: colors.dangerSurface }]}>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.danger, fontWeight: '800' }]}>
                        {entry.category}
                      </Text>
                    </View>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>{entry.severity}</Text>
                  </View>

                  <Text style={[TYPOGRAPHY.cardTitleSemibold, { color: colors.text, marginTop: 2 }]}>
                    {localizedTitle}
                  </Text>
                </View>

                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textMuted}
                />
              </TouchableOpacity>

              {isExpanded && (
                <View style={[styles.entryBody, { borderTopColor: colors.border, backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginBottom: 4 }]}>
                    How this scam works
                  </Text>
                  <View style={{ gap: 4, marginBottom: SPACING.sm }}>
                    {entry.howItWorks.map((step, idx) => (
                      <Text key={idx} style={[TYPOGRAPHY.subText, { color: colors.text }]}>
                        • {step}
                      </Text>
                    ))}
                  </View>

                  {/* Common Phrases */}
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginBottom: 4 }]}>
                    Common phrases used
                  </Text>
                  <View style={{ gap: SPACING.xs, marginBottom: SPACING.sm }}>
                    {entry.commonPhrases.map((phrase, idx) => (
                      <View key={idx} style={[styles.phraseBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>
                          "{phrase.text}"
                        </Text>
                        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 2 }]}>
                          {phrase.lang} · {phrase.meaning}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {/* Countermeasures */}
                  <View style={[styles.countermeasuresBox, { backgroundColor: colors.successSoft, borderColor: colors.successBorder }]}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.success, marginBottom: 4 }]}>
                      How to stay safe
                    </Text>
                    {entry.immediateCountermeasures.map((act, idx) => (
                      <Text key={idx} style={[TYPOGRAPHY.subText, { color: colors.text, marginBottom: 2 }]}>
                        • {act}
                      </Text>
                    ))}
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </View>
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
    marginBottom: SPACING.xs,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderWidth: 1,
    marginVertical: SPACING.xs,
    minHeight: TOUCH_TARGET.minHeight,
  },
  searchInput: {
    fontSize: 13,
    flex: 1,
  },
  entryCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  entryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.md,
  },
  entryBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  catBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  entryBody: {
    padding: SPACING.md,
    borderTopWidth: 1,
  },
  phraseBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  countermeasuresBox: {
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    marginTop: 4,
  },
});
