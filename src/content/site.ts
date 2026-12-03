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
export type NavItem = { label: string; href: string };

export const nav: NavItem[] = [
  { label: "For landlords", href: "/for-landlords" },
  { label: "For agents", href: "/for-agents" },
  { label: "For diaspora owners", href: "/for-diaspora-owners" },
  { label: "Pricing", href: "/pricing" },
  { label: "Security", href: "/security" },
];

export const footerColumns: NavGroup[] = [
  {
    title: "Need help?",
    links: [
      { label: "Book a free setup", href: "/book-setup" },
      { label: "Frequently asked questions", href: "/for-landlords#faq" },
      { label: "How it works", href: "/how-it-works" },
      { label: "Guides for landlords and agents", href: "/guides" },
      { label: "Rental income tax guide", href: "/guides/monthly-rental-income-tax-kenya" },
    ],
  },
  {
    title: "Rentife for",
    links: [
      { label: "Landlords", href: "/for-landlords" },
      { label: "Agents and property managers", href: "/for-agents" },
      { label: "Diaspora owners", href: "/for-diaspora-owners" },
      { label: "Caretakers and tenants", href: "/how-it-works#people" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Pricing", href: "/pricing" },
      { label: "Security", href: "/security" },
      { label: "Help centre", href: "/help" },
      { label: "Status", href: "/status" },
    ],
  },
  {
    title: "Legal & privacy",
    links: [
      { label: "Terms of service", href: "/legal/terms" },
      { label: "Privacy notice", href: "/legal/privacy" },
      { label: "Data processing agreement", href: "/legal/dpa" },
    ],
  },
];
