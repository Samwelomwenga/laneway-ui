import type { LegalDocument } from "@/types/legal"
import { LEGAL_CONTACT } from "@/lib/legal/contact"

export const PRIVACY: LegalDocument = {
  title: "Privacy policy",
  path: "/privacy",
  versions: [
    {
      effective: "2026-12-29",
      intro: [
        `Laneway is the data controller for your personal data under the Kenya Data Protection Act, 2019. Write to ${LEGAL_CONTACT} with any question or request.`,
        "We don't sell your data, show ads, or send marketing email.",
      ],
      sections: [
        {
          id: "what-we-collect",
          heading: "What we collect",
          blocks: [
            [
              "Your account: email, name, username, and password (stored as a hash). Phone, bio, location, and picture link if you add them.",
              "If you sign in with Google, we receive basic details from Google instead of a password: your name, email, photo, and Google account ID.",
              "Your work: workspaces, boards, cards, comments, files, and each board's activity history.",
              "When you accepted the terms and confirmed you are 18 or older.",
              "Sign-in records: session times and your browser's user agent.",
              "Server logs with your user id and IP address, and error reports from your browser.",
              "A record of the emails we send you.",
            ],
            "We use this to run Laneway for you, which is our contract with you. We keep logs, error reports, and backups to keep Laneway working and secure, which is our legitimate interest.",
          ],
        },
        {
          id: "who-processes-it",
          heading: "Who processes it",
          blocks: [
            "We use a few service providers: hosting and backups, file storage, email delivery, and logging. They work under contracts that limit what they can do with your data. Some of them are outside Kenya.",
            "Google handles sign-in, only if you choose it. Google profile photos load straight from Google.",
          ],
        },
        {
          id: "how-long-we-keep-it",
          heading: "How long we keep it",
          blocks: [
            "We keep your account until you delete it. Logs and error reports last up to 30 days, and backups up to 90 days. A deleted workspace or board is gone after 90 days.",
            "When you delete your account, you have 14 days to change your mind. Then we erase your personal data. Cards and comments you added to shared boards stay, shown as \"Deleted user\".",
          ],
        },
        {
          id: "your-rights",
          heading: "Your rights",
          blocks: [
            `You can see, correct, download, and delete your data in Settings. You can also object to how we use it or ask us to restrict it. For anything you can't do yourself, email ${LEGAL_CONTACT} from your account's address. It's free.`,
            "You can complain to the Office of the Data Protection Commissioner of Kenya.",
          ],
        },
        {
          id: "cookies",
          heading: "Cookies",
          blocks: ["We use cookies to sign you in and keep you signed in. No tracking cookies."],
        },
        {
          id: "age",
          heading: "Age",
          blocks: ["Laneway is for people 18 and over. We delete any account we learn belongs to someone younger."],
        },
        {
          id: "changes",
          heading: "Changes",
          blocks: ["We'll email you before any change that affects you."],
        },
      ],
    },
    {
      effective: "2026-12-23",
      intro: [
        `Laneway is the data controller for your personal data under the Kenya Data Protection Act, 2019. Write to ${LEGAL_CONTACT} with any question or request.`,
        "We don't sell your data, show ads, or send marketing email.",
      ],
      sections: [
        {
          id: "what-we-collect",
          heading: "What we collect",
          blocks: [
            [
              "Your account: email, name, username, and password (stored as a hash). Phone, bio, location, and picture link if you add them.",
              "Your work: workspaces, boards, cards, comments, files, and each board's activity history.",
              "When you accepted the terms and confirmed you are 18 or older.",
              "Sign-in records: session times and your browser's user agent.",
              "Server logs with your user id and IP address, and error reports from your browser.",
              "A record of the emails we send you.",
            ],
            "We use this to run Laneway for you, which is our contract with you. We keep logs, error reports, and backups to keep Laneway working and secure, which is our legitimate interest.",
          ],
        },
        {
          id: "who-processes-it",
          heading: "Who processes it",
          blocks: ["We use a few service providers: hosting and backups, file storage, email delivery, and logging. They work under contracts that limit what they can do with your data. Some of them are outside Kenya."],
        },
        {
          id: "how-long-we-keep-it",
          heading: "How long we keep it",
          blocks: [
            "We keep your account until you delete it. Logs and error reports last up to 30 days, and backups up to 90 days. A deleted workspace or board is gone after 90 days.",
            "When you delete your account, you have 14 days to change your mind. Then we erase your personal data. Cards and comments you added to shared boards stay, shown as \"Deleted user\".",
          ],
        },
        {
          id: "your-rights",
          heading: "Your rights",
          blocks: [
            `You can see, correct, download, and delete your data in Settings. You can also object to how we use it or ask us to restrict it. For anything you can't do yourself, email ${LEGAL_CONTACT} from your account's address. It's free.`,
            "You can complain to the Office of the Data Protection Commissioner of Kenya.",
          ],
        },
        {
          id: "cookies",
          heading: "Cookies",
          blocks: ["We use two cookies to keep you signed in. No tracking cookies."],
        },
        {
          id: "age",
          heading: "Age",
          blocks: ["Laneway is for people 18 and over. We delete any account we learn belongs to someone younger."],
        },
        {
          id: "changes",
          heading: "Changes",
          blocks: ["We'll email you before any change that affects you."],
        },
      ],
    },
  ],
}
