import type { LegalDocument, LegalVersion } from "@/types/legal"
import { LEGAL_CONTACT } from "@/lib/legal/contact"

type TermsVersion = LegalVersion & Readonly<{ whatChanged: readonly string[] }>

export const TERMS: LegalDocument<TermsVersion> = {
  title: "Terms of Service",
  path: "/terms",
  versions: [
    {
      effective: "2026-12-23",
      whatChanged: [],
      intro: [`These terms are between you and Laneway. Questions go to ${LEGAL_CONTACT}.`],
      sections: [
        {
          id: "your-account",
          heading: "Your account",
          blocks: ["You must be 18 or older. Keep your password safe. You're responsible for what happens under your account."],
        },
        {
          id: "your-content",
          heading: "Your content",
          blocks: ["What you put on Laneway stays yours. You let us store it and show it to the people you share it with. Admins of a shared workspace or board decide who can see and change it."],
        },
        {
          id: "acceptable-use",
          heading: "Acceptable use",
          blocks: ["Don't use Laneway to break the law, harass people, send spam, or attack the service. We can remove content or close accounts that do."],
        },
        {
          id: "leaving",
          heading: "Leaving",
          blocks: ["You can delete your account in Settings at any time. Work you added to shared boards stays, shown as \"Deleted user\"."],
        },
        {
          id: "the-service",
          heading: "The service",
          blocks: ["Laneway is provided as is. We don't promise it will always be available or free of errors."],
        },
        {
          id: "liability",
          heading: "Liability",
          blocks: ["We aren't liable for indirect loss or lost data, except where Kenyan law says we must be."],
        },
        {
          id: "changes",
          heading: "Changes",
          blocks: ["When these terms change, we'll ask you to accept the new version before you carry on."],
        },
        {
          id: "law",
          heading: "Law",
          blocks: ["Kenyan law governs these terms, and Kenyan courts hear disputes."],
        },
      ],
    },
  ],
}
