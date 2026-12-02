import { LEGAL, LEGAL_URLS } from '@/constants/legal';

export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type LegalDocument = {
  title: string;
  intro: string;
  sections: LegalSection[];
};

const { appName, developerName, contactEmail, country } = LEGAL;

// ─── Privacy Policy ───────────────────────────────────────────────────────────

export const PRIVACY_POLICY: LegalDocument = {
  title: 'Privacy Policy',
  intro:
    `This Privacy Policy explains how ${developerName} ("we", "us") collects, uses, shares and protects ` +
    `information when you use the ${appName} mobile app and website (the "App"). By using the App you ` +
    `agree to the practices described here.`,
  sections: [
    {
      heading: '1. Who we are',
      paragraphs: [
        `${appName} is developed and operated by ${developerName}, an independent developer based in ${LEGAL.location}. ` +
          `We are the controller of the personal information described in this policy. You can contact us at ${contactEmail}.`,
      ],
    },
    {
      heading: '2. Information we collect',
      paragraphs: ['We only collect what we need to run the App:'],
      bullets: [
        'Account information: your email address, a password (stored only in hashed form by our authentication provider) and the display name you choose.',
        'Optional profile information: a phone number and a profile photo, only if you choose to add them.',
        'Game data you create: player names you enter, match setups, scores, turn logs, match history, rankings, virtual token balances and your app settings.',
        'Photos: if you choose a profile photo, the App accesses only the single image you pick (from your gallery or camera). We do not scan or upload any other photos.',
        'Technical information: when the App connects to our servers or checks for updates, standard technical data such as IP address, device type, operating system and app version is processed by our service providers to deliver the service and keep it secure.',
      ],
    },
    {
      heading: '3. Information we do not collect',
      bullets: [
        'We do not collect your precise or approximate location.',
        'We do not access your contacts, messages, call logs or calendar.',
        'We do not show advertising and we do not use advertising identifiers.',
        'We do not use third-party analytics or tracking SDKs.',
        'We do not sell your personal information or share it for advertising.',
      ],
    },
    {
      heading: '4. How we use your information',
      bullets: [
        'To create and manage your account and let you sign in.',
        'To save, sync and restore your matches, history, rankings and settings across your devices.',
        'To show your profile name and photo inside the App.',
        'To respond to your support, privacy and account-deletion requests.',
        'To keep the App secure, prevent abuse and fix problems.',
      ],
    },
    {
      heading: '5. Legal basis',
      paragraphs: [
        `We process your information to provide the App you asked for (performance of our agreement with you), ` +
          `with your consent where you choose to provide optional information such as a phone number or photo, ` +
          `and for our legitimate interest in keeping the App secure. You may withdraw consent at any time by ` +
          `removing the optional information or deleting your account.`,
      ],
    },
    {
      heading: '6. Where your data is stored and who we share it with',
      paragraphs: [
        'Your game data is stored on your device so the App works offline. When you are signed in, it is also stored with the service providers below, who process it only on our behalf:',
      ],
      bullets: [
        'Supabase: secure cloud database, user authentication and file storage (profile photos).',
        'Expo (EAS): delivery of app updates and hosting of the App website.',
        'Google Play: app distribution. Google processes data under its own privacy policy.',
      ],
    },
    {
      heading: '7. International transfers',
      paragraphs: [
        `Our service providers may store and process data on servers located outside ${country}. ` +
          `Where this happens we rely on providers that protect data with industry-standard safeguards.`,
      ],
    },
    {
      heading: '8. Security',
      paragraphs: [
        'Data is encrypted in transit (HTTPS/TLS). Each account can only access its own data, enforced at the database level, and profile photos are stored in a private storage bucket. No system is perfectly secure, but we take reasonable measures to protect your information.',
      ],
    },
    {
      heading: '9. How long we keep your data',
      paragraphs: [
        'We keep your account and game data for as long as your account exists. When you delete your account, your account, profile, profile photo and all synced game data are deleted from our servers immediately. Copies may remain in our providers’ encrypted backups for a limited period (normally no more than 30 days) until they are overwritten.',
        'Data stored only on your device stays there until you log out without keeping history, clear the App’s data, or uninstall the App.',
      ],
    },
    {
      heading: '10. Deleting your account and data',
      paragraphs: [
        `You can delete your account and all associated data at any time from inside the App: open Profile and tap "Delete account". ` +
          `You can also request deletion without the App by emailing ${contactEmail} from the email address on your account ` +
          `with the subject "Delete my account". Full instructions are at ${LEGAL_URLS.deleteAccount}. ` +
          `We complete emailed requests within 30 days.`,
      ],
    },
    {
      heading: '11. Your rights',
      paragraphs: [
        `Subject to applicable law, including the Data Protection Act, 2021 of ${country}, you have the right to access ` +
          `the personal data we hold about you, correct it, delete it, object to or restrict its processing, ` +
          `receive a copy of it, and withdraw consent. To exercise these rights, contact ${contactEmail}. ` +
          `You may also lodge a complaint with the Office of the Data Protection Commissioner in ${country} or your local data protection authority.`,
      ],
    },
    {
      heading: '12. Other people’s information',
      paragraphs: [
        'The App lets you type the names of other players. Please only enter names (or nicknames) of people who are happy for you to do so. This information is stored in your account only and is not shared with those players or anyone else.',
      ],
    },
    {
      heading: '13. Children',
      paragraphs: [
        'The App is not directed at children under 13, and we do not knowingly collect personal information from children under 13. If you believe a child has created an account, contact us and we will delete it.',
      ],
    },
    {
      heading: '14. Changes to this policy',
      paragraphs: [
        'We may update this Privacy Policy from time to time. We will post the new version in the App and on our website and update the date at the top. Significant changes will be highlighted in the App.',
      ],
    },
    {
      heading: '15. Contact us',
      paragraphs: [`Questions or requests about privacy: ${developerName}, ${contactEmail}.`],
    },
  ],
};

// ─── Terms & Conditions ───────────────────────────────────────────────────────

export const TERMS_AND_CONDITIONS: LegalDocument = {
  title: 'Terms & Conditions',
  intro:
    `These Terms & Conditions ("Terms") govern your use of the ${appName} mobile app and website (the "App"), ` +
    `provided by ${developerName} ("we", "us"). By creating an account or using the App, you agree to these Terms. ` +
    `If you do not agree, do not use the App.`,
  sections: [
    {
      heading: '1. About the App',
      paragraphs: [
        `${appName} is a scorekeeping tool for numerical-rotation pool games. It lets you set up matches, record turns, ` +
          'track scores, keep match history and rankings, and track virtual tokens between players.',
      ],
    },
    {
      heading: '2. Virtual tokens — no real money, no gambling',
      paragraphs: [
        'Tokens shown in the App are a scorekeeping tally only. They have no monetary value, cannot be purchased, sold, cashed out or exchanged for money, goods or prizes, and the App does not process any payments.',
        'The App does not offer, facilitate or promote gambling or betting. You must not use the App to organise, record or settle wagers or any real-money arrangement. Any arrangement you make with other people outside the App is entirely your own responsibility and is not connected to us.',
      ],
    },
    {
      heading: '3. Eligibility',
      paragraphs: [
        'You must be at least 13 years old to create an account. If you are under the age of majority where you live, you may use the App only with the permission of a parent or guardian.',
      ],
    },
    {
      heading: '4. Your account',
      bullets: [
        'Provide accurate information and keep your password confidential.',
        'You are responsible for activity that happens under your account.',
        `Tell us promptly at ${contactEmail} if you believe your account has been compromised.`,
        'You can delete your account at any time from Profile → Delete account.',
      ],
    },
    {
      heading: '5. Acceptable use',
      paragraphs: ['You agree not to:'],
      bullets: [
        'Use the App for anything unlawful, fraudulent or harmful.',
        'Enter offensive, abusive or infringing content, including in player names or your profile photo.',
        'Attempt to access other users’ data, interfere with the App’s security, or overload our systems.',
        'Copy, reverse engineer, resell or redistribute the App except as allowed by law.',
      ],
    },
    {
      heading: '6. Your content',
      paragraphs: [
        'You keep ownership of the content you add (such as player names, match data and your profile photo). You give us a limited licence to store, process and display that content solely to operate the App for you. You confirm you have the right to add it.',
      ],
    },
    {
      heading: '7. Our intellectual property',
      paragraphs: [
        `The App, its design, code and branding belong to ${developerName}. We grant you a personal, non-exclusive, non-transferable, revocable licence to use the App for its intended purpose in line with these Terms and the Google Play terms of service.`,
      ],
    },
    {
      heading: '8. Privacy',
      paragraphs: [
        `Our Privacy Policy explains how we handle your personal information. It is available in the App and at ${LEGAL_URLS.privacy}.`,
      ],
    },
    {
      heading: '9. Availability and changes',
      paragraphs: [
        'We work to keep the App available and accurate but do not guarantee it will be uninterrupted or error-free. We may change, suspend or discontinue features at any time. Keep in mind that scores and results recorded in the App depend on what users enter.',
      ],
    },
    {
      heading: '10. Disclaimer',
      paragraphs: [
        'The App is provided "as is" and "as available". To the fullest extent permitted by law, we disclaim all warranties, express or implied, including fitness for a particular purpose and non-infringement.',
      ],
    },
    {
      heading: '11. Limitation of liability',
      paragraphs: [
        'To the fullest extent permitted by law, we are not liable for any indirect, incidental, special or consequential loss, or for any loss of data, profits or goodwill, arising from your use of the App. The App is free, and our total liability for any claim is limited to the amount you paid us to use the App (if any). Nothing in these Terms limits liability that cannot be limited by law.',
      ],
    },
    {
      heading: '12. Suspension and termination',
      paragraphs: [
        'You may stop using the App and delete your account at any time. We may suspend or terminate accounts that breach these Terms. Sections that by their nature should survive termination will continue to apply.',
      ],
    },
    {
      heading: '13. Changes to these Terms',
      paragraphs: [
        'We may update these Terms from time to time. We will post the updated Terms in the App and on our website and update the date at the top. Continuing to use the App after changes take effect means you accept the updated Terms.',
      ],
    },
    {
      heading: '14. Governing law',
      paragraphs: [
        `These Terms are governed by the laws of the Republic of ${country}. The courts of ${country} have jurisdiction over any dispute, without affecting any mandatory consumer rights you have where you live.`,
      ],
    },
    {
      heading: '15. Contact',
      paragraphs: [`Questions about these Terms: ${developerName}, ${contactEmail}.`],
    },
  ],
};
