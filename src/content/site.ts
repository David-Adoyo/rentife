/**
 * Site-wide content and placeholder register (masterplan §19).
 * Any value not yet confirmed stays a {{PLACEHOLDER}} token. Never invent prices,
 * contacts, legal text, statistics or testimonials.
 */
export const placeholders = {
  DOMAIN: "rentife.co.ke",
  SUPPORT_PHONE: "+254 706 277 598",
  SUPPORT_PHONE_TEL: "+254706277598",
  SUPPORT_EMAIL: "support@rentife.co.ke",
  INFO_EMAIL: "info@rentife.co.ke",
  SUPPORT_WHATSAPP: "+254 706 277 598",
  SUPPORT_WHATSAPP_LINK: "https://wa.me/254706277598",
  ODPC_REG_NO: "{{ODPC_REG_NO}}",
  DEMO_VIDEO_URL: "{{DEMO_VIDEO_URL}}",
  BOOKING_URL: "{{BOOKING_URL}}",
  LEGAL_TEXT: "{{LEGAL_TEXT}}",
} as const;


export type NavLink = { label: string; href: string; description?: string };
export type NavGroup = { title: string; links: NavLink[] };

/** Top navigation. Items with `items` open a menu; the rest are plain links. */
export type MenuItem = { label: string; href: string; description: string };
export type TopNav = { label: string; href: string; items?: MenuItem[] };

/**
 * Rentife's official social accounts. Empty until the accounts exist: add a line per account,
 * e.g. { network: "instagram", url: "https://www.instagram.com/rentife" }. Each one then shows
 * as an icon in the footer and is listed for Google (Organization sameAs). Never add guessed URLs.
 */
export type SocialNetwork = "facebook" | "instagram" | "linkedin" | "x" | "tiktok" | "youtube";
export const socials: { network: SocialNetwork; url: string }[] = [];

export const nav: TopNav[] = [
  { label: "Product", href: "/how-it-works", items: [
    { label: "How it works", href: "/how-it-works", description: "From M-Pesa payment to receipt, step by step" },
    { label: "See the demo", href: "/demo", description: "Real screens, from a payment to an owner statement" },
    { label: "M-Pesa matching", href: "/how-it-works#matching", description: "Payments land on the right unit by themselves" },
    { label: "Receipts and reminders", href: "/how-it-works#receipts", description: "Numbered receipts, and a reminder schedule you control" },
    { label: "Owner statements", href: "/for-agents", description: "Commission, expenses and remittance per owner" },
  ] },
  { label: "Solutions", href: "/for-landlords", items: [
    { label: "Landlords", href: "/for-landlords", description: "Know who has paid, at a glance" },
    { label: "Agents and property managers", href: "/for-agents", description: "Manage properties professionally" },
    { label: "Diaspora owners", href: "/for-diaspora-owners", description: "Stay in control from anywhere" },
    { label: "Investment companies and institutions", href: "/for-institutional-landlords", description: "Portfolio reporting, oversight and permissions" },
  ] },
  { label: "Pricing", href: "/pricing" },
  { label: "Resources", href: "/guides", items: [
    { label: "Guides", href: "/guides", description: "Rent collection, M-Pesa and tax, explained" },
    { label: "Rental income tax guide", href: "/guides/monthly-rental-income-tax-kenya", description: "The monthly MRI figure and how to file it" },
    { label: "Help centre", href: "/help", description: "Answers for landlords, caretakers and tenants" },
    { label: "System status", href: "/status", description: "Live status of payments and messages" },
  ] },
  { label: "Security", href: "/security" },
];

export const footerColumns: NavGroup[] = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "/how-it-works" },
      { label: "Demo", href: "/demo" },
      { label: "M-Pesa matching", href: "/how-it-works#matching" },
      { label: "Receipts", href: "/how-it-works#receipts" },
      { label: "Pricing", href: "/pricing" },
      { label: "Security", href: "/security" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: "Landlords", href: "/for-landlords" },
      { label: "Agents and property managers", href: "/for-agents" },
      { label: "Diaspora owners", href: "/for-diaspora-owners" },
      { label: "Investment companies and institutions", href: "/for-institutional-landlords" },
      { label: "Caretakers and tenants", href: "/how-it-works#people" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Guides", href: "/guides" },
      { label: "Rental income tax guide", href: "/guides/monthly-rental-income-tax-kenya" },
      { label: "Help centre", href: "/help" },
      { label: "FAQ", href: "/for-landlords#faq" },
      { label: "System status", href: "/status" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of service", href: "/legal/terms" },
      { label: "Privacy notice", href: "/legal/privacy" },
      { label: "Data processing agreement", href: "/legal/dpa" },
    ],
  },
];
