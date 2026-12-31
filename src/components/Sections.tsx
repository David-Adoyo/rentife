import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, CheckCircle, Plus } from "@phosphor-icons/react/dist/ssr";
import { ArrowDisc, Eyebrow } from "./primitives";
import { trialLine } from "@/content/pricing";
import { Scene, type SceneKind, type SceneTone } from "./Vignettes";

export type Tile = { eyebrow: string; title: string; href: string; scene: SceneKind; tone: SceneTone; text?: string; photo?: string; position?: string };

/** Zig-zag of oval and round tiles joined by fine pink arcs. */
export function OvalTiles({ tiles }: { tiles: Tile[] }) {
  const left = tiles.filter((_, i) => i % 2 === 1);
  const right = tiles.filter((_, i) => i % 2 === 0);
  const shape = (i: number) => (i % 3 === 1 ? "aspect-square" : "aspect-[5/7]");
  const col = (items: Tile[], offset: number) =>
    items.map((t, i) => {
      const n = i * 2 + offset;
      return (
        <Link key={t.title} href={t.href} className={`group block ${n % 2 ? "" : "ml-auto"} w-[88%] sm:w-[76%] md:w-[82%] ${n % 2 ? "md:ml-[6%]" : ""}`}>
          <div className="relative">
            <Scene kind={t.scene} tone={t.tone} className={`${shape(n)} rounded-full`} photo={t.photo ? { src: t.photo, position: t.position } : undefined} sizes="(min-width: 768px) 40vw, 88vw" />
            <ArrowDisc className="absolute bottom-[8%] right-[6%]" />
          </div>
          <div className="relative mx-[6%] mt-4 w-fit max-w-full rounded-2xl bg-cream-100 py-2">
            <Eyebrow>{t.eyebrow}</Eyebrow>
            <h3 className="display-3 mt-2 group-hover:text-pink-700">{t.title}</h3>
            {t.text && <p className="mt-2 max-w-sm text-ink-600">{t.text}</p>}
          </div>
        </Link>
      );
    });
  return (
    <div className="relative">
      <svg aria-hidden className="pointer-events-none absolute inset-0 -z-0 hidden h-full w-full md:block" viewBox="0 0 1000 1600" preserveAspectRatio="none">
        <path d="M-40 520 C 300 420, 600 700, 1040 300" fill="none" stroke="#b65a83" strokeOpacity=".55" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        <path d="M-40 1100 C 260 900, 640 1200, 1040 860" fill="none" stroke="#b65a83" strokeOpacity=".45" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        <path d="M200 1640 C 260 1400, 520 1380, 700 1250" fill="none" stroke="#b65a83" strokeOpacity=".35" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative grid gap-16 md:grid-cols-2 md:gap-x-10 md:gap-y-0">
        <div className="space-y-16 md:space-y-28 md:pt-48">{col(left, 1)}</div>
        <div className="space-y-16 md:space-y-28">{col(right, 0)}</div>
      </div>
    </div>
  );
}

/** Outlined stadium card: visual on one side, copy and a pill button on the other. */
export function StadiumCard({
  title,
  text,
  href,
  cta,
  scene,
  tone,
  flip = false,
  id,
  photo,
  position,
}: {
  title: string;
  text: ReactNode;
  href: string;
  cta: string;
  scene: SceneKind;
  tone: SceneTone;
  flip?: boolean;
  id?: string;
  photo?: string;
  position?: string;
}) {
  return (
    <div id={id} className="scroll-mt-28 overflow-hidden rounded-2xl border border-line bg-white p-2.5 shadow-card sm:p-3">
      <div className={`flex flex-col items-center gap-6 sm:gap-10 md:flex-row ${flip ? "md:flex-row-reverse" : ""}`}>
        <Scene kind={scene} tone={tone} className="aspect-[16/10] w-full rounded-xl md:w-1/2" photo={photo ? { src: photo, position } : undefined} />
        <div className="w-full px-4 pb-6 md:w-1/2 md:px-8 md:pb-0">
          <h3 className="display-3">{title}</h3>
          <div className="mt-3 max-w-md text-ink-600">{text}</div>
          <Link href={href} className="btn btn-primary mt-6">
            {cta} <ArrowRight size={16} weight="bold" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((f) => (
        <details key={f.q} className="group">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
            {f.q}
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-plum-800 transition-transform group-open:rotate-45">
              <Plus size={18} />
            </span>
          </summary>
          <div className="max-w-3xl pb-6 leading-relaxed text-ink-600">{f.a}</div>
        </details>
      ))}
    </div>
  );
}

export function FinalCta({ title = "Let your rent reconcile itself.", text = "Spend less time checking payments and more time growing your property portfolio.", cta = "Book a free setup", href = "/book-setup" }: { title?: string; text?: string; cta?: string; href?: string }) {
  return (
    <section className="container-x py-16 sm:py-24">
      <div className="relative overflow-hidden rounded-[28px] bg-plum-800 px-6 py-16 text-center text-white sm:px-16 sm:py-24">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,rgba(182,90,131,0.28),transparent_70%)]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(70%_70%_at_50%_30%,black,transparent)]" />
        <div className="relative">
          <p className="kicker !text-pink-300">{trialLine}</p>
          <h2 className="display-2 mx-auto mt-4 max-w-2xl text-balance">{title}</h2>
          {text && <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-white/75">{text}</p>}
          <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href={href} className="btn btn-light btn-lg">
              {cta} <ArrowRight size={16} weight="bold" />
            </Link>
            <Link href="/demo" className="btn btn-ghost-light btn-lg">
              See the demo
            </Link>
          </div>
          <p className="mt-5 text-sm text-white/70">
            Or <Link href="/signup" className="font-semibold text-white underline underline-offset-4">create a free account</Link> and set up on your own.
          </p>
        </div>
      </div>
    </section>
  );
}

/** Sub-page hero: headline and copy beside a framed photo with its product vignette. */
export function PageHero({
  eyebrow,
  title,
  text,
  scene,
  tone = "plum",
  children,
  photo,
  position,
}: {
  eyebrow: string;
  title: string;
  text: ReactNode;
  scene: SceneKind;
  tone?: SceneTone;
  children?: ReactNode;
  photo?: string;
  position?: string;
}) {
  return (
    <section className="relative overflow-hidden pb-6 pt-10 sm:pt-16">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[520px] bg-[linear-gradient(to_right,rgba(53,24,61,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(53,24,61,0.04)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(70%_80%_at_30%_0%,black,transparent)]" />
      <div className="container-x grid items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div>
          {/* The page's H1 is the keyword topic (styled as the eyebrow); the large headline is a separate paragraph. */}
          <Eyebrow as="h1">{eyebrow}</Eyebrow>
          <p className="display-1 mt-4 text-balance text-plum-800">{title}</p>
          <div className="lead mt-5 max-w-xl">{text}</div>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {children ?? (
              <>
                <Link href="/book-setup" className="btn btn-primary btn-lg">Book a free setup <ArrowRight size={16} weight="bold" /></Link>
                <Link href="/how-it-works" className="btn btn-outline btn-lg">Explore the platform</Link>
              </>
            )}
          </div>
        </div>
        <Scene
          kind={scene}
          tone={tone}
          className="aspect-[4/3] rounded-[24px] shadow-float lg:aspect-[5/4]"
          photo={photo ? { src: photo, position, priority: true } : undefined}
          sizes="(min-width: 1024px) 560px, 100vw"
        />
      </div>
    </section>
  );
}

/** Numbered feature list for sub-pages, each block linkable by id. */
export function FeatureRows({ rows }: { rows: { id: string; title: string; text: ReactNode; scene: SceneKind; tone: SceneTone; points?: string[] }[] }) {
  return (
    <div className="space-y-20 sm:space-y-28">
      {rows.map((r, i) => (
        <section key={r.id} id={r.id} className="scroll-mt-32 grid items-center gap-8 md:grid-cols-2 md:gap-16">
          <Scene kind={r.scene} tone={r.tone} className={`aspect-[5/4] rounded-[24px] shadow-card ${i % 2 ? "md:order-2" : ""}`} />
          <div>
            <p className="num kicker">{String(i + 1).padStart(2, "0")}</p>
            <h2 className="display-2 mt-2 text-balance">{r.title}</h2>
            <div className="mt-4 text-lg leading-relaxed text-ink-600">{r.text}</div>
            {r.points && (
              <ul className="mt-6 space-y-3">
                {r.points.map((p) => (
                  <li key={p} className="flex gap-3">
                    <CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-plum-600" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
