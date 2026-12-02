import { LegalDocumentScreen } from '@/components/legal/LegalDocumentScreen';
import { TERMS_AND_CONDITIONS } from '@/constants/legalContent';

export default function TermsScreen() {
  return <LegalDocumentScreen document={TERMS_AND_CONDITIONS} />;
}
