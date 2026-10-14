import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSecurity } from '../store/securityStore';
import { COLORS } from '../theme/colors';

const SLIDES = [
  {
    id: 1,
    tag: 'SCAM DETECTION',
    title: 'India’s Scam Intelligence Companion',
    subtitle: 'Suraksha AI detects deception before it strikes, powered by SurakshaNLP™ multilingual intelligence.',
    scenarioType: 'Hinglish Phishing Alert',
    scenarioTitle: 'Fake Bank KYC Threat',
    scenarioText: 'Aapka SBI account aaj bandh ho jayega. Turant KYC update karein link par click karke...',
  },
  {
    id: 2,
    tag: 'EMERGENCY SOS',
    title: 'Neutralize Digital Arrest & Extortion',
    subtitle: 'Never panic during intimidating calls from fake police, CBI, or customs officers. Get immediate guidance.',
    scenarioType: 'Psychological Coercion',
    scenarioTitle: 'Fake Cyber Police Skype Call',
    scenarioText: 'Main Mumbai Police DCP bol raha hoon. Call disconnect kiya toh physical arrest team aayegi...',
  },
  {
    id: 3,
    tag: 'MULTILINGUAL AI',
    title: 'Code-Mixed & Dialect Intelligence',
    subtitle: 'Understands mixed Indian scripts: Hindi, Gujarati, Marathi, Bengali, Tamil, Telugu, and Romanized spellings.',
    scenarioType: 'Regional Discom Fraud',
    scenarioTitle: 'Gujlish Power Cut Warning',
    scenarioText: 'તમારું PGVCL Electricity બિલ આજે રાત્રે 9:30 કટ થશે. તાત્કાલિક અમારા અધિકારી પર call કરો...',
  },
];

export const OnboardingScreen: React.FC = () => {
  const { completeOnboarding, t, preferences, updatePermission } = useSecurity();
  const [currentSlide, setCurrentSlide] = useState(0);

  const isLastSlide = currentSlide === SLIDES.length;

  const handleNext = () => {
    if (currentSlide < SLIDES.length) {
      setCurrentSlide((prev) => prev + 1);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Top Header */}
        <View style={styles.topHeader}>
          <View style={styles.logoRow}>
            <View style={styles.logoBox}>
              <Ionicons name="shield-checkmark" size={18} color="#ffffff" />
            </View>
            <Text style={styles.appTitle}>{t.appTitle}</Text>
          </View>
          {!isLastSlide && (
            <TouchableOpacity onPress={() => setCurrentSlide(SLIDES.length)}>
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
          )}
        </View>

        {!isLastSlide ? (
          // Slides View
          <ScrollView contentContainerStyle={styles.slideBody} showsVerticalScrollIndicator={false}>
            <View style={styles.tagBadge}>
              <Ionicons name="sparkles" size={12} color={COLORS.primaryLight} style={{ marginRight: 4 }} />
              <Text style={styles.tagText}>{SLIDES[currentSlide].tag}</Text>
            </View>

            <Text style={styles.slideTitle}>{SLIDES[currentSlide].title}</Text>
            <Text style={styles.slideSubtitle}>{SLIDES[currentSlide].subtitle}</Text>

            {/* Intercepted Preview Card */}
            <View style={styles.threatCard}>
              <View style={styles.threatHeader}>
                <View style={styles.threatTypeRow}>
                  <Ionicons name="warning" size={12} color={COLORS.riskCritical} style={{ marginRight: 4 }} />
                  <Text style={styles.threatType}>{SLIDES[currentSlide].scenarioType}</Text>
                </View>
                <Text style={styles.interceptedBadge}>INTERCEPTED</Text>
              </View>

              <Text style={styles.threatTitle}>{SLIDES[currentSlide].scenarioTitle}</Text>
              <View style={styles.threatSnippetBox}>
                <Text style={styles.threatSnippet}>"{SLIDES[currentSlide].scenarioText}"</Text>
              </View>
            </View>

            {/* Dots */}
            <View style={styles.dotsRow}>
              {SLIDES.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    {
                      width: i === currentSlide ? 24 : 6,
                      backgroundColor: i === currentSlide ? COLORS.primary : '#334155',
                    },
                  ]}
                />
              ))}
            </View>

            <TouchableOpacity style={styles.primaryBtn} onPress={handleNext} activeOpacity={0.8}>
              <Text style={styles.primaryBtnText}>
                {currentSlide === SLIDES.length - 1 ? 'Configure Protection' : 'Next'}
              </Text>
              <Ionicons name="arrow-forward" size={16} color="#ffffff" />
            </TouchableOpacity>
          </ScrollView>
        ) : (
          // Permissions & Privacy Screen
          <ScrollView contentContainerStyle={styles.slideBody} showsVerticalScrollIndicator={false}>
            <View style={styles.lockIconBox}>
              <Ionicons name="lock-closed" size={24} color={COLORS.primaryLight} />
            </View>

            <Text style={styles.slideTitle}>You Are In Full Control</Text>
            <Text style={styles.slideSubtitle}>
              Suraksha AI respects your privacy. Scam heuristic models execute on-device with zero data harvesting.
            </Text>

            <View style={styles.smartProtectionBox}>
              <View style={styles.smartHeader}>
                <Ionicons name="shield-checkmark" size={16} color={COLORS.primaryLight} style={{ marginRight: 6 }} />
                <Text style={styles.smartTitle}>Smart Protection Shield (Active)</Text>
              </View>
              <Text style={styles.smartDesc}>
                Real-time on-device scam heuristics analyze suspicious code-mixed text and urgent payment threats.
              </Text>
            </View>

            <View style={styles.permissionsList}>
              <Text style={styles.permListHeader}>PROGRESSIVE PERMISSIONS:</Text>

              <View style={styles.permItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.permName}>Security Notifications</Text>
                  <Text style={styles.permDesc}>Real-time scam warnings & emergency SOS alarms</Text>
                </View>
                <Switch
                  value={preferences.permissions.notifications}
                  onValueChange={(val) => updatePermission('notifications', val)}
                  trackColor={{ false: '#334155', true: COLORS.primary }}
                />
              </View>

              <View style={styles.permItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.permName}>Background Notification & SMS</Text>
                  <Text style={styles.permDesc}>Automatic scam detection for incoming messages</Text>
                </View>
                <Switch
                  value={preferences.permissions.messages}
                  onValueChange={(val) => updatePermission('messages', val)}
                  trackColor={{ false: '#334155', true: COLORS.primary }}
                />
              </View>
            </View>

            <TouchableOpacity style={styles.primaryBtn} onPress={completeOnboarding} activeOpacity={0.8}>
              <Text style={styles.primaryBtnText}>Activate Suraksha Shield</Text>
              <Ionicons name="shield-checkmark" size={16} color="#ffffff" />
            </TouchableOpacity>
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#060a12',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    justifyContent: 'space-between',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  appTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  skipText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  slideBody: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 20,
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(5, 150, 105, 0.2)',
    borderColor: 'rgba(5, 150, 105, 0.4)',
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  tagText: {
    color: COLORS.primaryLight,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  slideTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
    lineHeight: 28,
  },
  slideSubtitle: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 18,
    marginTop: 6,
  },
  threatCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginVertical: 20,
  },
  threatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  threatTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  threatType: {
    color: COLORS.riskCritical,
    fontSize: 10,
    fontWeight: '800',
  },
  interceptedBadge: {
    color: COLORS.riskSafe,
    fontSize: 9,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  threatTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 6,
  },
  threatSnippetBox: {
    backgroundColor: '#060a12',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  threatSnippet: {
    color: '#cbd5e1',
    fontSize: 11,
    fontStyle: 'italic',
    fontFamily: 'monospace',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 20,
  },
  dot: {
    height: 6,
    borderRadius: 99,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 18,
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  lockIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(5, 150, 105, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary,
    marginBottom: 14,
  },
  smartProtectionBox: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(5, 150, 105, 0.4)',
    marginVertical: 16,
  },
  smartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  smartTitle: {
    color: COLORS.primaryLight,
    fontSize: 13,
    fontWeight: '800',
  },
  smartDesc: {
    color: '#cbd5e1',
    fontSize: 11,
    lineHeight: 16,
  },
  permissionsList: {
    gap: 10,
    marginBottom: 20,
  },
  permListHeader: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.8,
  },
  permItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  permName: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  permDesc: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 2,
  },
});
