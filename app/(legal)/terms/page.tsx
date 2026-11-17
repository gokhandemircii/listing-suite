import { TERMS } from "@/lib/legal/content";

import { LegalDocumentPage } from "../legal-document";

export const metadata = {
  title: "Kullanım şartları",
  description:
    "What Listing Suite does, what it does not do, and what stays your responsibility.",
};

export default function TermsPage() {
  return <LegalDocumentPage document={TERMS} />;
}
