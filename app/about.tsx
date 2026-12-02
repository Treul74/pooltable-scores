import React from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import Constants from 'expo-constants';

import { CONTACT_MAILTO, LEGAL } from '@/constants/legal';
import { useThemeColor } from '@/hooks/useThemeColor';

export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const bg = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const cardBg = useThemeColor({}, 'cardBackground');
  const primary = useThemeColor({}, 'primary');

  const version =
    Constants.expoConfig?.version ||
    (Constants.manifest2 as any)?.extra?.expoClient?.version ||
    '1.0';

  return (
    <View style={[st.screen, { backgroundColor: bg }]}>
      <View style={[st.header, { borderBottomColor: border, paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} style={st.backBtn}>
          <MaterialIcons name="arrow-back" size={24} color={text} />
        </TouchableOpacity>
        <Text style={[st.title, { color: text }]}>About</Text>
        <View style={st.backBtn} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={st.hero}>
          <View style={[st.badge, { backgroundColor: primary + '18' }]}>
            <MaterialIcons name="sports" size={22} color={primary} />
          </View>
          <Text style={[st.appName, { color: text }]}>Pool Tablescore</Text>
          <Text style={[st.tagline, { color: muted }]}>Numerical rotation scoring system</Text>
        </View>

        <Text style={[st.sectionHeader, { color: muted }]}>ABOUT THE APP</Text>
        <View style={[st.card, st.textCard, { borderColor: border, backgroundColor: cardBg }]}>
          <Text style={[st.paragraph, { color: text }]}>
            {LEGAL.appName} keeps score for numerical-rotation pool games. Set up a match, record each turn,
            and let the app track points, penalties, eliminations and the winner. Your match history,
            player rankings and token tallies are saved on your device and synced to your account so they
            are available across devices.
          </Text>
          <Text style={[st.paragraph, { color: muted }]}>
            Tokens are a scorekeeping tally only. They have no monetary value and cannot be bought, sold or
            exchanged. {LEGAL.appName} does not support gambling or real-money play.
          </Text>
        </View>

        <Text style={[st.sectionHeader, { color: muted }]}>APP</Text>
        <View style={[st.card, { borderColor: border, backgroundColor: cardBg }]}>
          <View style={[st.row, { borderBottomColor: border }]}>
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="info-outline" size={18} color={primary} />
            </View>
            <View style={st.rowBody}>
              <Text style={[st.rowLabel, { color: text }]}>Version</Text>
              <Text style={[st.rowDesc, { color: muted }]}>{version}</Text>
            </View>
          </View>
          <View style={[st.row, st.rowLast]}>
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="phone-iphone" size={18} color={primary} />
            </View>
            <View style={st.rowBody}>
              <Text style={[st.rowLabel, { color: text }]}>Platform</Text>
              <Text style={[st.rowDesc, { color: muted }]}>
                {Platform.select({ web: 'Web', ios: 'iOS', android: 'Android', default: 'App' })}
              </Text>
            </View>
          </View>
        </View>

        <Text style={[st.sectionHeader, { color: muted }]}>DEVELOPER</Text>
        <View style={[st.card, { borderColor: border, backgroundColor: cardBg }]}>
          <View style={[st.row, { borderBottomColor: border }]}>
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="person-outline" size={18} color={primary} />
            </View>
            <View style={st.rowBody}>
              <Text style={[st.rowLabel, { color: text }]}>Developed by</Text>
              <Text style={[st.rowDesc, { color: muted }]}>{LEGAL.developerName}, {LEGAL.location}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[st.linkRow, st.rowLast]}
            activeOpacity={0.7}
            onPress={() => void Linking.openURL(CONTACT_MAILTO)}
          >
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="mail-outline" size={18} color={primary} />
            </View>
            <View style={st.rowBody}>
              <Text style={[st.rowLabel, { color: text }]}>Contact & support</Text>
              <Text style={[st.rowDesc, { color: muted }]}>{LEGAL.contactEmail}</Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>
        </View>

        <Text style={[st.sectionHeader, { color: muted }]}>LEGAL</Text>
        <View style={[st.card, { borderColor: border, backgroundColor: cardBg }]}>
          <TouchableOpacity style={[st.linkRow, { borderBottomColor: border }]} activeOpacity={0.7} onPress={() => router.push('/terms')}>
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="description" size={18} color={primary} />
            </View>
            <Text style={[st.linkLabel, { color: text }]}>Terms & Conditions</Text>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>
          <TouchableOpacity style={[st.linkRow, { borderBottomColor: border }]} activeOpacity={0.7} onPress={() => router.push('/privacy')}>
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="verified-user" size={18} color={primary} />
            </View>
            <Text style={[st.linkLabel, { color: text }]}>Privacy Policy</Text>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>
          <TouchableOpacity style={[st.linkRow, st.rowLast]} activeOpacity={0.7} onPress={() => router.push('/delete-account')}>
            <View style={[st.rowIcon, { backgroundColor: primary + '18' }]}>
              <MaterialIcons name="person-remove" size={18} color={primary} />
            </View>
            <Text style={[st.linkLabel, { color: text }]}>Delete Account & Data</Text>
            <MaterialIcons name="chevron-right" size={20} color={muted} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.3,
  },

  hero: {
    paddingTop: 22,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  appName: { fontSize: 22, fontWeight: '900', letterSpacing: -0.4 },
  tagline: { fontSize: 13, fontWeight: '500' },

  sectionHeader: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginHorizontal: 16,
    marginTop: 22,
    marginBottom: 10,
  },

  card: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLast: { borderBottomWidth: 0 },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rowBody: { flex: 1, gap: 2 },
  textCard: { paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  paragraph: { fontSize: 13, lineHeight: 19, fontWeight: '500' },
  rowLabel: { fontSize: 14, fontWeight: '800', letterSpacing: -0.1 },
  rowDesc: { fontSize: 12, fontWeight: '500', lineHeight: 16 },
  linkLabel: { flex: 1, fontSize: 14, fontWeight: '800', letterSpacing: -0.1 },
});

