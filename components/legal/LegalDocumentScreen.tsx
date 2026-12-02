import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CONTACT_MAILTO, LEGAL } from '@/constants/legal';
import type { LegalDocument } from '@/constants/legalContent';
import { useThemeColor } from '@/hooks/useThemeColor';

type Props = {
  document: LegalDocument;
  /** Optional extra content rendered under the intro (e.g. action buttons). */
  children?: React.ReactNode;
};

/**
 * Renders a legal document (Privacy Policy, Terms, ...). Also works as a public
 * web page, where there may be no screen to go back to.
 */
export function LegalDocumentScreen({ document, children }: Props) {
  const insets = useSafeAreaInsets();
  const bg = useThemeColor({}, 'background');
  const text = useThemeColor({}, 'text');
  const muted = useThemeColor({}, 'neutral500');
  const border = useThemeColor({}, 'cardBorder');
  const primary = useThemeColor({}, 'primary');

  const canGoBack = router.canGoBack();

  return (
    <View style={[st.screen, { backgroundColor: bg }]}>
      <View style={[st.header, { borderBottomColor: border, paddingTop: insets.top + 8 }]}>
        {canGoBack ? (
          <TouchableOpacity
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={st.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <MaterialIcons name="arrow-back" size={24} color={text} />
          </TouchableOpacity>
        ) : (
          <View style={st.backBtn} />
        )}
        <Text style={[st.title, { color: text }]} accessibilityRole="header">
          {document.title}
        </Text>
        <View style={st.backBtn} />
      </View>

      <ScrollView
        style={st.flex}
        contentContainerStyle={[st.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={st.inner}>
          <Text style={[st.appName, { color: text }]}>{LEGAL.appName}</Text>
          <Text style={[st.meta, { color: muted }]}>Last updated: {LEGAL.effectiveDate}</Text>
          <Text style={[st.body, { color: text }]}>{document.intro}</Text>

          {children}

          {document.sections.map((section) => (
            <View key={section.heading} style={st.section}>
              <Text style={[st.heading, { color: text }]} accessibilityRole="header">
                {section.heading}
              </Text>
              {section.paragraphs?.map((p, i) => (
                <Text key={i} style={[st.body, { color: text }]}>
                  {p}
                </Text>
              ))}
              {section.bullets?.map((b, i) => (
                <View key={i} style={st.bulletRow}>
                  <Text style={[st.bulletDot, { color: primary }]}>{'•'}</Text>
                  <Text style={[st.body, st.bulletText, { color: text }]}>{b}</Text>
                </View>
              ))}
            </View>
          ))}

          <View style={[st.contactBox, { borderColor: border }]}>
            <Text style={[st.meta, { color: muted }]}>Contact</Text>
            <Text style={[st.body, { color: text }]}>{LEGAL.developerName}</Text>
            <TouchableOpacity onPress={() => void Linking.openURL(CONTACT_MAILTO)} accessibilityRole="link">
              <Text style={[st.body, st.link, { color: primary }]}>{LEGAL.contactEmail}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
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
  content: { paddingHorizontal: 20, paddingTop: 20 },
  // Keeps long text readable on wide web screens.
  inner: { width: '100%', maxWidth: 720, alignSelf: 'center', gap: 10 },
  appName: { fontSize: 22, fontWeight: '900', letterSpacing: -0.4 },
  meta: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  section: { gap: 8, marginTop: 14 },
  heading: { fontSize: 16, fontWeight: '800', letterSpacing: -0.1 },
  body: { fontSize: 14, lineHeight: 21, fontWeight: '400' },
  bulletRow: { flexDirection: 'row', gap: 8, paddingRight: 4 },
  bulletDot: { fontSize: 14, lineHeight: 21, fontWeight: '900' },
  bulletText: { flex: 1 },
  contactBox: {
    marginTop: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    gap: 4,
  },
  link: { textDecorationLine: 'underline', fontWeight: '600' },
});
