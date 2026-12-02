/**
 * Single source of truth for legal / store-listing details.
 * Used by the About, Privacy Policy, Terms and Delete Account screens, which are
 * also served as public web pages (EAS Hosting) for the Google Play listing.
 */
export const LEGAL = {
  appName: 'Pool Tablescore',
  developerName: 'Stephen Saviye',
  contactEmail: 'stevensaviye@gmail.com',
  country: 'Zambia',
  /** Shown as "Developed by <developerName>, <location>". */
  location: 'Zambezi, Zambia',
  /** Date the current versions of the Privacy Policy and Terms take effect. */
  effectiveDate: '1 December 2026',
  /**
   * Public web address of the deployed web build (EAS Hosting).
   * Confirm this after the first `npx eas-cli deploy --prod` and update if the
   * assigned domain differs.
   */
  webBaseUrl: 'https://pooltable-scores.expo.app',
} as const;

export const LEGAL_URLS = {
  privacy: `${LEGAL.webBaseUrl}/privacy`,
  terms: `${LEGAL.webBaseUrl}/terms`,
  deleteAccount: `${LEGAL.webBaseUrl}/delete-account`,
} as const;

export const CONTACT_MAILTO = `mailto:${LEGAL.contactEmail}`;
