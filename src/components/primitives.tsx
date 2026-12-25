import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";

/** Small berry label above a heading (the section "kicker"). */
export function Eyebrow({ children, tone = "dark", as: Tag = "p" }: { children: ReactNode; tone?: "dark" | "light"; as?: "p" | "span" }) {
  return <Tag className={`block text-[0.8125rem] font-semibold tracking-[0.02em] ${tone === "light" ? "text-pink-300" : "text-pink-700"}`}>{children}</Tag>;
}

/** A visible, honest placeholder token from the masterplan register. */
export function Placeholder({ children }: { children: ReactNode }) {
  return <span className="placeholder" title="To be confirmed before launch">{children}</span>;
}

/** KSh 15,000 — currency small and secondary, amount tabular. */
export function Money({ cents, className = "" }: { cents: number; className?: string }) {
  const shillings = Math.round(cents / 100);
  return (
    <span className={`num whitespace-nowrap ${className}`}>
      <span className="mr-[0.2em] text-[0.8em] font-normal">KSh</span>
      <span className="font-medium">{shillings.toLocaleString("en-KE")}</span>
    </span>
  );
}

/** Two-column section heading: large title left, supporting copy right. */
export function SplitHeading({
  eyebrow,
  title,
  children,
  as: Tag = "h2",
  size = "display-2",
}: {
  eyebrow?: string;
  title: ReactNode;
  children?: ReactNode;
  as?: "h1" | "h2";
  size?: "display-1" | "display-2";
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end lg:gap-16">
      <div>
        {Tag === "h1" ? (
          // The page's single H1 carries the topic (eyebrow) and the headline, so search engines read both.
          <h1>
            {eyebrow && <Eyebrow as="span">{eyebrow}</Eyebrow>}
            <span className={`${size} ${eyebrow ? "mt-4" : ""} block text-balance`}>{title}</span>
          </h1>
        ) : (
          <>
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            <Tag className={`${size} ${eyebrow ? "mt-4" : ""} text-balance`}>{title}</Tag>
          </>
        )}
      </div>
      {children && <div className="text-lg leading-relaxed text-ink-600 lg:pb-2">{children}</div>}
    </div>
  );
}

/** Round white arrow button used on image tiles. Decorative: the whole tile is the link. */
export function ArrowDisc({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`flex h-14 w-14 items-center justify-center rounded-full bg-white text-ink-900 shadow-soft transition-transform group-hover:translate-x-1 ${className}`}
    >
      <ArrowRight size={22} />
    </span>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 font-semibold text-pink-700 underline-offset-4 hover:underline">
      {children} <ArrowRight size={16} weight="bold" />
    </Link>
  );
}

/** Standard section heading: small berry kicker, heading and optional lead paragraph. */
export function SectionHeading({
  kicker,
  title,
  children,
  center = false,
  as: Tag = "h2",
}: {
  kicker?: string;
  title: ReactNode;
  children?: ReactNode;
  center?: boolean;
  as?: "h1" | "h2";
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {kicker && <p className="kicker">{kicker}</p>}
      <Tag className={`${Tag === "h1" ? "display-1" : "display-2"} ${kicker ? "mt-3" : ""} text-balance`}>{title}</Tag>
      {children && <div className={`lead mt-4 ${center ? "text-balance" : ""}`}>{children}</div>}
    </div>
  );
}
