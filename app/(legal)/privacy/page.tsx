import { PRIVACY } from "@/lib/legal/content";

import { LegalDocumentPage } from "../legal-document";

export const metadata = {
  title: "Privacy",
  description:
    "What Listing Suite stores, why, who processes it, and how to remove it.",
};

export default function PrivacyPage() {
  return <LegalDocumentPage document={PRIVACY} />;
}
