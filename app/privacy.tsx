import { LegalDocumentScreen } from '@/components/legal/LegalDocumentScreen';
import { PRIVACY_POLICY } from '@/constants/legalContent';

export default function PrivacyPolicyScreen() {
  return <LegalDocumentScreen document={PRIVACY_POLICY} />;
}
