"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { demoRequestHref, projects, type Facet, type Project } from "@/data/site";
import { screenshots } from "@/data/screenshots";
import { META_EVENTS } from "@/lib/meta";
import { trackMetaEvent } from "@/lib/meta-client";
import type { AutoScrollHold } from "./AutoScroll";
import { ProjectMock, RealShot } from "./Mockups";
import {
  ClipReveal,
  Drift,
  EASE,
  FadeUp,
  Ghost,
  Line,
  LockIcon,
  Magnetic,
  RollText,
  Scroll3D,
  SectionLabel,
  Shine,
  Split,
  useFlickerReplay,
} from "./Reveal";

function StatusChip({ facet }: { facet: Facet }) {
  if (facet.status === "live") {
    return (
      <span className="label inline-flex items-center gap-2 rounded-full bg-accent-bright/10 px-3 py-1.5 text-[0.65rem] text-accent-bright">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inset-0 animate-[ping-soft_2s_cubic-bezier(0,0,0.2,1)_infinite] rounded-full bg-accent-bright/70" />
          <span className="relative h-1.5 w-1.5 rounded-full bg-accent-bright" />
        </span>
        {facet.statusLabel}
      </span>
    );
  }
  if (facet.status === "demo") {
    return (
      <span className="label inline-flex items-center gap-2 rounded-full bg-fg/10 px-3 py-1.5 text-[0.65rem] text-fg/80">
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden>
          <path d="M8 5v14l11-7z" />
        </svg>
        {facet.statusLabel}
      </span>
    );
  }
  return (
    <span className="label inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1.5 text-[0.65rem] text-accent-bright">
      <LockIcon />
      {facet.statusLabel}
    </span>
  );
}

function FacetPanel({ facet, slug, dir }: { facet: Facet; slug: string; dir: 1 | -1 }) {
  const external = facet.cta.href !== null;
  const href = facet.cta.href ?? demoRequestHref;

  return (
    <motion.div
      role="tabpanel"
      className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-14"
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -18 }}
      transition={{ duration: 0.55, ease: EASE }}
    >
      <div className="lg:col-span-5">
        <h4 className="text-[clamp(1.75rem,3vw,2.75rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-balance">
          {facet.headline}
        </h4>
        <p className="mt-5 text-lg leading-relaxed text-muted">{facet.description}</p>

        <ul className="mt-8 space-y-3">
          {facet.features.map((f, i) => (
            <motion.li
              key={f}
              className="flex items-start gap-3 text-fg/90"
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 + i * 0.06, duration: 0.5, ease: EASE }}
            >
              <span className="mt-[0.7em] h-px w-4 shrink-0 bg-accent-bright" />
              {f}
            </motion.li>
          ))}
        </ul>

        {facet.note && (
          <p className="mt-8 rounded-2xl border border-line bg-surface/50 p-5 text-sm leading-relaxed text-muted">
            {facet.note}
          </p>
        )}

        <div className="mt-10">
          <Magnetic className="inline-block">
            <a
              href={href}
              {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
              onClick={() => {
                // only the demo fallback counts as a lead, not an outbound click
                if (!external) {
                  trackMetaEvent(META_EVENTS.lead, {
                    content_name: "case_study_cta",
                    content_category: slug,
                  });
                }
              }}
              className="group label inline-flex items-center gap-3 rounded-full border border-accent-bright bg-accent px-7 py-4 text-light transition-[color,background-color,border-color] duration-300 hover:border-accent-bright hover:bg-accent-bright"
            >
              <RollText revealClassName="text-on-bright">{facet.cta.label}</RollText>
              <span aria-hidden className="transition-[transform,color] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-on-bright">
                ↗
              </span>
            </a>
          </Magnetic>
        </div>
      </div>

      {/* the screenshot is what a self-touring stop centres on screen */}
      <div className="lg:col-span-7" data-autoscroll-anchor>
        <Scroll3D dir={dir}>
          <ClipReveal>
            {screenshots[slug]?.[facet.kind] ? (
              <RealShot shot={screenshots[slug]![facet.kind]!} badge={<StatusChip facet={facet} />} />
            ) : (
              <ProjectMock slug={slug} kind={facet.kind} />
            )}
          </ClipReveal>
        </Scroll3D>
        <p className="label mt-4 text-center text-[0.65rem] text-muted">
          {screenshots[slug]?.[facet.kind]
            ? (screenshots[slug]![facet.kind]!.caption ?? "Real screenshot of the live site")
            : facet.caption}
        </p>
      </div>
    </motion.div>
  );
}

function CaseStudy({ project, index }: { project: Project; index: number }) {
  const facets = [project.website, project.portal].filter(
    (f): f is Facet => Boolean(f),
  );
  const [active, setActive] = useState(0);
  const facet = facets[active];
  const showRef = useRef<HTMLDivElement>(null);

  // the self-touring page paused on this project: show the other deliverable
  // part-way through the stop
  const count = facets.length;
  useEffect(() => {
    if (count < 2) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onHold = (e: Event) => {
      if ((e as CustomEvent<AutoScrollHold>).detail.el !== showRef.current) return;
      clearTimeout(timer);
      timer = setTimeout(() => setActive((a) => (a + 1) % count), 2600);
    };
    window.addEventListener("autoscroll:hold", onHold);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("autoscroll:hold", onHold);
    };
  }, [count]);

  const deliverables = facets.map((f) => (f.kind === "website" ? "Website" : "Portal")).join(" + ");

  return (
    <article aria-labelledby={`${project.slug}-title`}>
      <Line />

      <div className="py-10 md:py-14">
        <span className="label text-muted">
          <span className="text-accent-bright">0{index + 1}</span> — Case study
        </span>
        <h3
          id={`${project.slug}-title`}
          className="display mt-5 text-[clamp(min(3.25rem,13vw),13vw,13rem)] uppercase"
        >
          <Drift x={index % 2 ? 60 : -60}>
            <Split as="span">{project.title}</Split>
          </Drift>
        </h3>

        <Scroll3D dir={index % 2 ? 1 : -1} depth={0.35}>
          <FadeUp delay={0.15} className="mt-8 grid gap-8 md:mt-12 md:grid-cols-12 md:gap-10">
            <p className="text-lg leading-relaxed text-muted md:col-span-7 md:max-w-xl">
              {project.summary}
            </p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:col-span-5">
              {[
                ["Client", project.client],
                ["Industry", project.industry],
                ["Delivered", deliverables],
                ["Stack", project.tags.join(" · ")],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="label text-[0.65rem] text-muted">{k}</dt>
                  <dd className="mt-1.5 text-sm text-fg">{v}</dd>
                </div>
              ))}
            </dl>
          </FadeUp>
        </Scroll3D>
      </div>

      {/* When the page tours itself, it stops here; a project with both a
          website and a portal flips from one to the other during the stop. */}
      <div ref={showRef} data-autoscroll-hold={facets.length > 1 ? 6500 : 3500}>
        {/* Website / Portal switcher */}
        {facets.length > 1 && (
          <div role="tablist" aria-label={`${project.title} deliverables`} className="grid grid-cols-2 gap-3">
            {facets.map((f, i) => {
              const selected = i === active;
              return (
                <button
                  key={f.kind}
                  id={project.slug === "primegen" && f.kind === "portal" ? "quote-destination" : undefined}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActive(i)}
                  className={`relative rounded-2xl border px-4 py-4 text-left transition-[border-color,box-shadow] duration-300 md:px-7 md:py-6 ${
                    selected
                      ? "border-accent-bright/60 shadow-[0_14px_40px_-20px_rgb(var(--shadow-rgb)/0.5)]"
                      : "border-line-strong hover:border-accent-bright"
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${project.slug}-tab`}
                      className="absolute inset-0 rounded-2xl bg-accent/60"
                      transition={{ type: "spring", stiffness: 380, damping: 34 }}
                    />
                  )}
                  <span className="relative flex items-center justify-between gap-3">
                    <span>
                      <span className="label block text-[0.65rem] text-muted">0{i + 1}</span>
                      <span
                        className={`display mt-1 block text-[clamp(1.5rem,3.4vw,3rem)] transition-colors ${
                          selected ? "text-fg" : "text-muted"
                        }`}
                      >
                        {f.label}
                      </span>
                    </span>
                    <span className="hidden sm:block">
                      <StatusChip facet={f} />
                    </span>
                  </span>
                  <span className="relative mt-3 block sm:hidden">
                    <StatusChip facet={f} />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <AnimatePresence mode="wait">
          <FacetPanel key={facet.kind} facet={facet} slug={project.slug} dir={index % 2 ? -1 : 1} />
        </AnimatePresence>
      </div>
    </article>
  );
}

export function Work() {
  const { ref: flickerRef, cycle: flickerCycle } = useFlickerReplay<HTMLSpanElement>();
  return (
    <section id="work" className="relative isolate overflow-x-clip bg-bg px-6 py-28 md:px-10 md:py-44">
      <Ghost className="-top-6 -left-[5vw] text-[46vw] md:-top-16">02</Ghost>
      <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
        <div>
          <SectionLabel index="02">Selected work</SectionLabel>
          <h2 className="display mt-8 text-[clamp(min(3.5rem,14.5vw),11vw,11rem)] uppercase">
            <Drift x={-50}>
              <Split as="span">Our</Split>
            </Drift>
            <Drift x={70} className="ml-[0.15em]">
              <span ref={flickerRef} className="text-outline relative inline-block">
                <span key={flickerCycle} className="inline-block animate-[neon-flicker_7s_ease-in-out_infinite]">
                  <Split as="span" delay={0.12}>
                    Work
                  </Split>
                  <Shine delay={0.55}>Work</Shine>
                </span>
              </span>
            </Drift>
          </h2>
        </div>
        <FadeUp delay={0.2} className="max-w-xs text-muted">
          Every project ships as two products: the website your customers see,
          and the portal your team runs on.
        </FadeUp>
      </div>

      <div className="mt-16 space-y-24 md:mt-24 md:space-y-32">
        {projects.map((p, i) => (
          <CaseStudy key={p.slug} project={p} index={i} />
        ))}
      </div>

      <FadeUp className="mt-24 md:mt-32">
        <Line />
        <div className="label flex items-center justify-between py-8 text-muted">
          <span className="flex items-center gap-3">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent-bright" />
            Next case study
          </span>
          <span>Coming soon</span>
        </div>
        <Line />
      </FadeUp>
    </section>
  );
}
