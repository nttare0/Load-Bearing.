/**
 * Placeholder legal copy.
 *
 * This is not legal text and must not ship as final. It gives the three legal
 * routes real structure and says plainly that a lawyer or the site owner has
 * to replace it. No company name, jurisdiction, address or retention period is
 * invented here.
 */

export type LegalSection = { id: string; title: string; body: string[] };

export type LegalDocument = {
  slug: "privacy-policy" | "terms-of-use" | "cookie-policy";
  title: string;
  lede: string;
  notice: string;
  sections: LegalSection[];
};

const NOTICE =
  "Placeholder content. This page has not been reviewed by a lawyer and is not the legal text of any real service. Replace every section before launch.";

export const LEGAL_DOCUMENTS: Record<LegalDocument["slug"], LegalDocument> = {
  "privacy-policy": {
    slug: "privacy-policy",
    title: "Privacy Policy",
    lede: "What this site would collect, why, and what a visitor can ask for.",
    notice: NOTICE,
    sections: [
      {
        id: "scope",
        title: "Scope",
        body: [
          "State which service this policy covers, the entity responsible for it, and the date from which it applies.",
        ],
      },
      {
        id: "collected",
        title: "Information collected",
        body: [
          "List each category of personal information collected: account details, prompts and conversations, votes, device and log data, and anything collected from connected services.",
          "For each category, say whether it is provided by the user or collected automatically.",
        ],
      },
      {
        id: "use",
        title: "How information is used",
        body: [
          "Describe the purposes: running the service, computing rankings, improving models and evaluations, research, security, and communications.",
          "Identify the legal basis for each purpose where the law requires one.",
        ],
      },
      {
        id: "sharing",
        title: "Sharing and disclosure",
        body: [
          "List the categories of recipients: model providers, evaluation customers, research dataset users, infrastructure vendors, and authorities where required by law.",
          "Say how data is de-identified before it is shared, and which transfers cross borders.",
        ],
      },
      {
        id: "retention",
        title: "Retention",
        body: ["State how long each category is kept and what happens when it is deleted or expired."],
      },
      {
        id: "rights",
        title: "Your rights",
        body: [
          "Describe the rights that apply: access, correction, deletion, portability, objection, and withdrawal of consent.",
          "Explain how to exercise them and how long a response takes.",
        ],
      },
      {
        id: "contact",
        title: "Contact",
        body: ["Give a real contact address and, where required, the details of a data protection representative."],
      },
    ],
  },
  "terms-of-use": {
    slug: "terms-of-use",
    title: "Terms of Use",
    lede: "The rules for using the service, in plain structure.",
    notice: NOTICE,
    sections: [
      {
        id: "agreement",
        title: "Agreement",
        body: ["State who the agreement is between, what it covers, and when it takes effect."],
      },
      {
        id: "acceptable-use",
        title: "Acceptable use",
        body: [
          "Describe what a user may and may not do: the law they must follow, the content they may submit, and the conduct that is prohibited.",
        ],
      },
      {
        id: "content",
        title: "Your content",
        body: [
          "Say who owns prompts and conversations, what licence the service needs to provide them, and what happens to them after submission.",
        ],
      },
      {
        id: "models",
        title: "Model outputs",
        body: [
          "Explain that model outputs may be inaccurate, that a user is responsible for how they use them, and that outputs are not professional advice.",
        ],
      },
      {
        id: "ip",
        title: "Intellectual property",
        body: ["Identify what the service owns, what it licenses, and what a user may not copy or reverse engineer."],
      },
      {
        id: "liability",
        title: "Disclaimers and liability",
        body: ["State the warranty disclaimers and the limits on liability, as the applicable law allows."],
      },
      {
        id: "termination",
        title: "Termination",
        body: ["Say when either side may end the agreement and what happens to an account and its data afterwards."],
      },
      {
        id: "law",
        title: "Governing law and disputes",
        body: ["Name the governing law, the forum for disputes, and any mandatory consumer protections."],
      },
      {
        id: "contact",
        title: "Contact",
        body: ["Give a real contact address for questions about these terms."],
      },
    ],
  },
  "cookie-policy": {
    slug: "cookie-policy",
    title: "Cookie Policy",
    lede: "Which cookies and storage a deployment would use, and how consent works.",
    notice: NOTICE,
    sections: [
      {
        id: "what",
        title: "What cookies and storage are",
        body: ["Explain cookies, local storage and similar technologies in plain language."],
      },
      {
        id: "categories",
        title: "Categories in use",
        body: [
          "List each category — strictly necessary, preferences, analytics, and any third-party embeds — with the name, purpose and lifetime of every item.",
        ],
      },
      {
        id: "consent",
        title: "Consent",
        body: [
          "Explain how consent is collected, how it is stored, how it can be withdrawn, and what happens to non-essential items before consent is given.",
        ],
      },
      {
        id: "third-parties",
        title: "Third parties",
        body: ["Name each third party that sets or reads storage, with a link to its own policy."],
      },
      {
        id: "contact",
        title: "Contact",
        body: ["Give a real contact address for questions about cookies."],
      },
    ],
  },
};
