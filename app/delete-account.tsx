import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity } from 'react-native';

import { LegalDocumentScreen } from '@/components/legal/LegalDocumentScreen';
import { LEGAL } from '@/constants/legal';
import type { LegalDocument } from '@/constants/legalContent';
import { useAuth } from '@/contexts/AuthContext';
import { useThemeColor } from '@/hooks/useThemeColor';

const { appName, developerName, contactEmail } = LEGAL;

/**
 * Public account-deletion page. Google Play requires a web link where users can
 * request deletion of their account and data without reinstalling the app.
 */
const DELETE_ACCOUNT_DOC: LegalDocument = {
  title: 'Delete Account',
  intro:
    `This page explains how to delete your ${appName} account and the data associated with it. ` +
    `${appName} is developed by ${developerName}.`,
  sections: [
    {
      heading: 'Option 1: Delete in the app (immediate)',
      bullets: [
        `Open ${appName} and sign in.`,
        'Open the menu and tap Profile.',
        'Scroll down and tap "Delete account", then confirm.',
      ],
      paragraphs: ['Your account and data are deleted immediately and you are signed out.'],
    },
    {
      heading: 'Option 2: Request deletion by email',
      paragraphs: [
        `If you no longer have the app installed, email ${contactEmail} from the email address registered ` +
          `to your account, with the subject "Delete my account". We will verify the request and delete ` +
          `your account within 30 days, and confirm by email.`,
      ],
    },
    {
      heading: 'What is deleted',
      bullets: [
        'Your account (email address and password login).',
        'Your profile: display name, phone number and profile photo.',
        'All synced game data: active match, match history and logs, player profiles and rankings, token balances, settings and sync data.',
      ],
    },
    {
      heading: 'What is kept, and for how long',
      bullets: [
        'Nothing is kept on our servers after deletion, except copies in our service providers’ encrypted backups, which are overwritten within about 30 days.',
        'Data saved only on your device stays there until you clear the app’s data or uninstall the app.',
      ],
    },
  ],
};

export default function DeleteAccountScreen() {
  const { user } = useAuth();
  const primary = useThemeColor({}, 'primary');
  const danger = useThemeColor({}, 'danger');

  return (
    <LegalDocumentScreen document={DELETE_ACCOUNT_DOC}>
      {user ? (
        <TouchableOpacity
          style={[st.btn, { backgroundColor: danger }]}
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
        >
          <MaterialIcons name="person-remove" size={18} color="#fff" />
          <Text style={st.btnText}>Go to Profile to delete my account</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={[st.btn, { backgroundColor: primary }]}
          onPress={() =>
            void Linking.openURL(`mailto:${contactEmail}?subject=${encodeURIComponent('Delete my account')}`)
          }
          accessibilityRole="button"
        >
          <MaterialIcons name="email" size={18} color="#fff" />
          <Text style={st.btnText}>Email a deletion request</Text>
        </TouchableOpacity>
      )}
    </LegalDocumentScreen>
  );
}

const st = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    marginTop: 6,
  },
  btnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
