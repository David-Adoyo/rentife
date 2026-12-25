import Link from "next/link";
import { ArrowRight, ChatCircleText, EnvelopeSimple, FacebookLogo, InstagramLogo, LinkedinLogo, Phone, TiktokLogo, XLogo, YoutubeLogo } from "@phosphor-icons/react/dist/ssr";
import { Logo } from "./Logo";
import { footerColumns, placeholders, socials, type SocialNetwork } from "@/content/site";

const socialMeta: Record<SocialNetwork, { label: string; Icon: typeof XLogo }> = {
  facebook: { label: "Facebook", Icon: FacebookLogo },
  instagram: { label: "Instagram", Icon: InstagramLogo },
  linkedin: { label: "LinkedIn", Icon: LinkedinLogo },
  x: { label: "X", Icon: XLogo },
  tiktok: { label: "TikTok", Icon: TiktokLogo },
  youtube: { label: "YouTube", Icon: YoutubeLogo },
};
import { Placeholder } from "./primitives";

const contacts = [
  { icon: Phone, label: "Call", value: placeholders.SUPPORT_PHONE, href: `tel:${placeholders.SUPPORT_PHONE_TEL}` },
  { icon: ChatCircleText, label: "WhatsApp", value: placeholders.SUPPORT_WHATSAPP, href: placeholders.SUPPORT_WHATSAPP_LINK, external: true },
  { icon: EnvelopeSimple, label: "Support", value: placeholders.SUPPORT_EMAIL, href: `mailto:${placeholders.SUPPORT_EMAIL}` },
  { icon: EnvelopeSimple, label: "Enquiries", value: placeholders.INFO_EMAIL, href: `mailto:${placeholders.INFO_EMAIL}` },
];

export function Footer() {
  return (
    <footer className="bg-plum-950 text-white">
      <div className="container-x pb-10 pt-16 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_2fr] lg:gap-16">
          <div>
            <Logo tone="white" />
            <p className="mt-5 max-w-sm leading-relaxed text-white/75">
              Property management and rent collection for Kenyan landlords, agents and diaspora owners. Rent goes straight to your own Paybill or Till.
            </p>
            <ul className="mt-7 space-y-3 text-sm">
              {contacts.map(({ icon: Icon, label, value, href, external }) => (
                <li key={label} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10"><Icon size={16} aria-hidden /></span>
                  <span className="text-white/60">{label}</span>
                  <a href={href} {...(external ? { target: "_blank", rel: "noopener" } : {})} className="font-medium text-white hover:text-pink-300">{value}</a>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4">
            {footerColumns.map((col) => (
              <div key={col.title}>
                <p className="text-sm font-semibold text-white">{col.title}</p>
                <ul className="mt-4 space-y-3 text-sm">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-white/70 transition-colors hover:text-white">{l.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-5 rounded-2xl bg-white/[0.06] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div>
            <p className="text-lg font-medium">Free until your first payment is matched automatically.</p>
            <p className="mt-1 text-sm text-white/65">We set up your properties, tenants and Paybill with you, at no cost.</p>
          </div>
          <Link href="/book-setup" className="btn btn-light shrink-0">
            Book a free setup <ArrowRight size={16} weight="bold" />
          </Link>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-white/15 pt-8 text-sm text-white/60 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
            <span>© {new Date().getFullYear()} Rentife. Built in Kenya.</span>
            <span>Registered with the ODPC: <Placeholder>{placeholders.ODPC_REG_NO}</Placeholder></span>
            {socials.length > 0 && (
              <ul className="flex gap-2" aria-label="Rentife on social media">
                {socials.map(({ network, url }) => {
                  const { label, Icon } = socialMeta[network];
                  return (
                    <li key={network}>
                      <a href={url} target="_blank" rel="noopener me" aria-label={`Rentife on ${label}`} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white">
                        <Icon size={18} weight="fill" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/legal/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/legal/terms" className="hover:text-white">Terms</Link>
            <Link href="/legal/dpa" className="hover:text-white">Data processing</Link>
            <span>English · Kiswahili coming soon</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
