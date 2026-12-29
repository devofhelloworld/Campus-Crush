import Link from 'next/link';
import {
  ANON_CHAT_RETENTION_DAYS,
  CRUSH_CHANGES_PER_DAY,
  MAX_CRUSHES,
  MINIMUM_AGE_YEARS,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MINUTES,
  URGENT_REPORT_SLA_HOURS,
} from '@campus-crush/shared';
import {
  ArrowRightIcon,
  BanIcon,
  ChatIcon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  FlagIcon,
  LockIcon,
  MaskIcon,
  MutualMark,
  RoseIcon,
  ShieldIcon,
  SlidersIcon,
  TrashIcon,
  XIcon,
} from '@/components/Icons';
import {
  AnonRevealDemo,
  FaqAccordion,
  PrivacyLayerDemo,
  SecretCrushDemo,
} from '@/components/LandingShowcase';

const METRICS = [
  { value: `${OTP_TTL_MINUTES} min`, label: 'Hashed OTP expiry' },
  { value: '8 fields', label: 'Hidden by default' },
  { value: `${MAX_CRUSHES} slots`, label: 'Private crush vault' },
  { value: `${ANON_CHAT_RETENTION_DAYS} days`, label: 'Anon log auto-delete' },
  { value: `${URGENT_REPORT_SLA_HOURS} hrs`, label: 'Urgent report SLA' },
  { value: `${MINIMUM_AGE_YEARS}+`, label: 'Verified campus only' },
];

const COMPARISON_ROWS = [
  {
    topic: 'Who gets in',
    other: 'Open signups, throwaway emails, bots, and outsiders',
    mutual: 'Approved college email domain + 18+ DOB check + 6-digit OTP',
  },
  {
    topic: 'Default visibility',
    other: 'Photos, bio, year, and socials exposed on public profiles',
    mutual: 'Only your display name shows; all 8 optional fields stay locked',
  },
  {
    topic: 'Who sees what',
    other: 'One-size-fits-all privacy toggle for your entire account',
    mutual: 'Per-friend presets (Acquaintance, Friend, Close friend) or custom',
  },
  {
    topic: 'Secret crushes',
    other: 'Hints, paywalled reveals, or awkward one-sided notifications',
    mutual: `Silent ${MAX_CRUSHES}-slot vault capped at ${CRUSH_CHANGES_PER_DAY} edits/day — reveals only if mutual`,
  },
  {
    topic: 'Anonymous chat',
    other: 'Unmoderated rooms full of spam, leaks, and phone-number drops',
    mutual: `Mutual-preference match, auto-masked numbers, ${ANON_CHAT_RETENTION_DAYS}-day auto-delete`,
  },
  {
    topic: 'Feeds & ads',
    other: 'Algorithmic ranking, follower counts, and ad tracking',
    mutual: 'Zero public feeds, zero ads — independent student project',
  },
];

export default function LandingPage() {
  return (
    <div className="space-y-16 pt-2 pb-6 sm:space-y-24 sm:pt-6">
      {/* ─── 1. Asymmetric Editorial Hero ─── */}
      <section className="relative grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
        {/* Ambient architectural radial wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -left-20 -z-10 h-80 w-80 rounded-full bg-[#14533c]/[0.07] blur-3xl sm:h-[26rem] sm:w-[26rem]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-12 -right-12 -z-10 h-72 w-72 rounded-full bg-[#b82f52]/[0.06] blur-3xl sm:h-96 sm:w-96"
        />

        {/* Copy Column */}
        <div className="animate-rise space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#c3ddd0] bg-[#e8f2ec]/90 px-3.5 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#14533c] sm:text-[11px]">
            <ShieldIcon className="h-3.5 w-3.5" />
            <span>Verified campus · {MINIMUM_AGE_YEARS}+ · Zero ads</span>
          </div>

          <div className="space-y-4">
            <h1 className="text-[2.6rem] font-bold leading-[1.01] tracking-[-0.038em] text-[#171614] sm:text-6xl lg:text-[4.15rem]">
              Only what&apos;s{' '}
              <span className="relative inline-block text-[#14533c]">
                mutual
                <svg
                  viewBox="0 0 220 16"
                  fill="none"
                  aria-hidden="true"
                  className="absolute -bottom-1 left-0 w-full text-[#14533c]/45 sm:-bottom-2"
                >
                  <path
                    d="M3 11.5C58 3.5 152 2.5 217 10.5"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              .
            </h1>

            <p className="max-w-xl text-[15px] leading-relaxed text-[#4a4741] sm:text-[18px] sm:leading-[1.6]">
              A calm, privacy-first social space built exclusively for verified college students.
              Choose exactly what each friend sees, talk anonymously with two-way reveal, and keep a
              secret crush list that stays silent until you both pick each other.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <Link href="/signup" className="btn-primary px-6 py-3.5 text-sm shadow-[0_12px_28px_-14px_rgba(23,22,20,0.45)]">
              <span>Join with college email</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <a href="#spaces" className="btn-secondary px-6 py-3.5 text-sm">
              Try interactive preview
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 font-mono text-[11px] text-[#6e6a61]">
            <span className="inline-flex items-center gap-1.5">
              <CheckIcon className="h-3.5 w-3.5 text-[#14533c]" />
              Password-free OTP
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckIcon className="h-3.5 w-3.5 text-[#14533c]" />
              Hidden by default
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckIcon className="h-3.5 w-3.5 text-[#14533c]" />
              Delete anytime
            </span>
          </div>
        </div>

        {/* Visual Showcase Column (visible on mobile too!) */}
        <div className="animate-rise relative mx-auto w-full max-w-md lg:max-w-none">
          {/* Bespoke Editorial Architectural SVG Backdrop */}
          <svg
            viewBox="0 0 480 440"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 -z-10 h-[calc(100%+2rem)] w-[calc(100%+2rem)] opacity-90"
          >
            {/* Outer delicate campus arch lines */}
            <path
              d="M64 410V188C64 90.8 142.8 12 240 12C337.2 12 416 90.8 416 188V410"
              stroke="#d9d3c7"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            {/* Interlocking Mutual Circles */}
            <circle cx="195" cy="195" r="118" stroke="#14533c" strokeOpacity="0.16" strokeWidth="1.5" />
            <circle cx="285" cy="195" r="118" stroke="#b82f52" strokeOpacity="0.14" strokeWidth="1.5" />
            {/* Shared lens fill */}
            <path
              d="M240 86.2a118 118 0 0 1 0 217.6 118 118 0 0 1 0-217.6Z"
              fill="#14533c"
              fillOpacity="0.045"
            />
            {/* Subtle corner registration ticks */}
            <path d="M22 44H42M32 34V54" stroke="#b8b1a3" strokeWidth="1.2" />
            <path d="M438 386H458M448 376V396" stroke="#b8b1a3" strokeWidth="1.2" />
          </svg>

          <div className="relative space-y-3">
            {/* Top floating verification strip */}
            <div className="animate-float mx-auto flex w-fit items-center gap-2.5 rounded-2xl border border-[#c3ddd0] bg-white/95 px-3.5 py-2 shadow-[0_12px_28px_-14px_rgba(20,83,60,0.25)] backdrop-blur-xs sm:ml-4 sm:mr-auto">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#e8f2ec] text-[#14533c]">
                <ShieldIcon className="h-3.5 w-3.5" />
              </span>
              <span className="font-mono text-[11px] font-medium text-[#171614]">
                you@college.edu
              </span>
              <span className="rounded-full bg-[#e8f2ec] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#14533c]">
                Verified
              </span>
            </div>

            {/* Layer 1: Tactile Privacy Visibility Card */}
            <div className="rounded-3xl border border-[#e2ddd4] bg-white/95 p-4 shadow-[0_18px_46px_-22px_rgba(23,22,20,0.22)] backdrop-blur-xs sm:p-5">
              <div className="flex items-center justify-between border-b border-[#ece8e0] pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#c3ddd0] bg-[#e8f2ec] font-display text-xs font-bold text-[#14533c]">
                    AR
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-[#171614]">Ananya Rao</p>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#6e6a61]">
                      Per-friend layers
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-[#e2ddd4] bg-[#f5f3ee] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#4a4741]">
                  ACQUAINTANCE
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-[#c3ddd0] bg-[#e8f2ec]/60 px-3 py-2 text-[#114230]">
                  <span className="font-medium">Name &amp; campus</span>
                  <EyeIcon className="h-3.5 w-3.5 text-[#14533c]" />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#ece8e0] bg-[#f9f8f5] px-3 py-2 text-[#969187]">
                  <span>Phone &amp; socials</span>
                  <EyeOffIcon className="h-3.5 w-3.5" />
                </div>
              </div>
            </div>

            {/* Layer 2 & 3: Darkroom Anon + Rose Secret Crush */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-3xl border border-[#2f363c] bg-[#1d2226] p-4 text-white shadow-[0_18px_40px_-20px_rgba(23,22,20,0.45)]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#d5dce0]">
                    <MaskIcon className="h-4 w-4" />
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-[#9ba5ad]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#4fb88d]" />
                    Live
                  </span>
                </div>
                <p className="mt-3 font-display text-sm font-bold">Stranger #04</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#b5bec5]">
                  Names unlock only when both tap reveal.
                </p>
                <div className="mt-3 flex items-center gap-1.5">
                  <span className="rounded-lg bg-white/10 px-2 py-1 font-mono text-[9px] text-[#d5dce0]">
                    PII masked
                  </span>
                </div>
              </div>

              <div className="animate-float-delayed rounded-3xl border border-[#efc8d2] bg-gradient-to-br from-[#fdf1f4] to-[#f8dde5] p-4 text-[#171614] shadow-[0_18px_40px_-22px_rgba(184,47,82,0.32)]">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#efc8d2] bg-white text-[#b82f52]">
                    <RoseIcon className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#b82f52]">
                    Vault
                  </span>
                </div>
                <p className="mt-3 font-display text-sm font-bold text-[#5e1629]">
                  {MAX_CRUSHES} private slots
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#8f4c5d]">
                  Silent forever — unless it&apos;s mutual.
                </p>
                <div className="mt-3 flex items-center gap-1" aria-hidden="true">
                  <span className="h-2 w-2 rounded-full bg-[#b82f52]" />
                  <span className="h-2 w-2 rounded-full bg-[#b82f52]" />
                  <span className="h-2 w-2 rounded-full bg-[#b82f52]" />
                  <span className="h-2 w-2 rounded-full bg-[#e8bfcb]" />
                  <span className="h-2 w-2 rounded-full bg-[#e8bfcb]" />
                </div>
              </div>
            </div>

            {/* Bottom subtle mutual match pill */}
            <div className="flex items-center justify-between rounded-2xl border border-[#e2ddd4] bg-white/90 px-4 py-2.5 text-xs shadow-[0_8px_24px_-16px_rgba(23,22,20,0.18)]">
              <div className="flex items-center gap-2.5">
                <MutualMark className="h-4 w-6" />
                <span className="font-medium text-[#171614]">Real-time friend &amp; anon chat</span>
              </div>
              <span className="font-mono text-[10px] text-[#14533c]">WebSocket</span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 2. Exact Numbers & Guarantees Strip ─── */}
      <section
        aria-label="Platform guarantees"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-[#e2ddd4] bg-[#ece8e0] sm:grid-cols-3 lg:grid-cols-6"
      >
        {METRICS.map((item) => (
          <div key={item.label} className="bg-white px-4 py-4 text-center sm:px-5 sm:py-5">
            <p className="font-display text-xl font-bold tracking-tight text-[#171614] sm:text-2xl">
              {item.value}
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#6e6a61]">
              {item.label}
            </p>
          </div>
        ))}
      </section>

      {/* ─── 3. Interactive Three-Space Deep Dive ─── */}
      <section id="spaces" className="scroll-mt-20 space-y-12 sm:space-y-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Three distinct spaces</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#171614] sm:text-4xl">
            Every interaction has its own privacy boundary.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#4a4741] sm:text-base">
            Most apps blend friends, strangers, and crushes into one noisy feed. Mutual separates
            them — each with its own rules, color cue, and consent gate.
          </p>
        </div>

        {/* Space 01: Per-Friend Privacy Layers (Pine) */}
        <div className="grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#c3ddd0] bg-[#e8f2ec] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#14533c]">
              <SlidersIcon className="h-3.5 w-3.5" />
              <span>01 · Friend circles &amp; sharing</span>
            </div>
            <h3 className="text-2xl font-bold leading-tight tracking-tight text-[#171614] sm:text-3xl">
              Share your Instagram with your roommate — not every classmate.
            </h3>
            <p className="text-sm leading-relaxed text-[#4a4741] sm:text-[15px]">
              Every new profile starts locked down to your name and campus. When someone becomes a
              friend, pick a preset or toggle any of the 8 optional fields individually. Changes
              apply immediately, and you can even preview exactly what each friend sees.
            </p>
            <ul className="space-y-2.5 text-sm text-[#3c3830]">
              {[
                'One-tap presets: Acquaintance, Friend, or Close friend',
                'Granular custom toggles for phone, socials, bio, branch & more',
                'Opt out of campus search anytime without deleting your account',
                'Real-time WebSocket chat built right into your friends list',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e8f2ec] text-[#14533c]">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <PrivacyLayerDemo />
        </div>

        {/* Space 02: Anonymous Darkroom Chat (Slate) */}
        <div className="grid items-center gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
          <div className="order-2 lg:order-1">
            <AnonRevealDemo />
          </div>

          <div className="order-1 space-y-5 lg:order-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#c9cfd4] bg-[#e9ecef] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1d2226]">
              <MaskIcon className="h-3.5 w-3.5" />
              <span>02 · Anonymous darkroom</span>
            </div>
            <h3 className="text-2xl font-bold leading-tight tracking-tight text-[#171614] sm:text-3xl">
              Meet someone new on campus — reveal only if the vibe is mutual.
            </h3>
            <p className="text-sm leading-relaxed text-[#4a4741] sm:text-[15px]">
              Join a real-time text-only chat matched strictly when both students&apos; preferences
              align. Phone numbers and abusive words are automatically masked, and identities never
              cross over unless <strong className="text-[#171614]">both</strong> of you tap Reveal.
            </p>
            <ul className="space-y-2.5 text-sm text-[#3c3830]">
              {[
                'Mutual-preference matching: Women, Men, or Anyone',
                'Linked internally to verified accounts for safety — never shown to your partner',
                `Logs auto-delete ${ANON_CHAT_RETENTION_DAYS} days after chat ends unless under review`,
                'One-tap leave, report, and permanent block so you never rematch',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1d2226]/10 text-[#1d2226]">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Space 03: Secret Crush Vault (Rose) */}
        <div className="grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#efc8d2] bg-[#fdf1f4] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#b82f52]">
              <RoseIcon className="h-3.5 w-3.5" />
              <span>03 · Secret crush vault</span>
            </div>
            <h3 className="text-2xl font-bold leading-tight tracking-tight text-[#171614] sm:text-3xl">
              Zero awkward confessions. Silent until it&apos;s two-way.
            </h3>
            <p className="text-sm leading-relaxed text-[#4a4741] sm:text-[15px]">
              Keep up to {MAX_CRUSHES} verified students in a private rose-tinted vault that only
              you can ever see. Nobody gets a cryptic hint, no blurred card tries to upsell you, and
              daily edits are limited to prevent guessing games. If you both quietly pick each
              other — both of you find out together.
            </p>
            <ul className="space-y-2.5 text-sm text-[#3c3830]">
              {[
                `Up to ${MAX_CRUSHES} private slots strictly visible only to you`,
                `Capped at ${CRUSH_CHANGES_PER_DAY} edits per day to stop brute-force guessing`,
                'No one-sided alerts, no teasers, no paywalls',
                'Matches surface cleanly inside your Mutual matches list',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#fdf1f4] text-[#b82f52]">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <SecretCrushDemo />
        </div>
      </section>

      {/* ─── 4. Visual Contrast Table: Why Mutual Feels Different ─── */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">Why students switch</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#171614] sm:text-3xl">
              Built opposite to noisy social apps.
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[#6e6a61] sm:text-right">
            Every design choice optimizes for comfort, consent, and campus trust — not time spent
            scrolling.
          </p>
        </div>

        <div className="overflow-hidden rounded-3xl border border-[#e2ddd4] bg-white">
          <div className="hidden grid-cols-[0.8fr_1.1fr_1.1fr] border-b border-[#e2ddd4] bg-[#faf9f6] px-6 py-3.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] sm:grid">
            <span className="text-[#6e6a61]">Dimension</span>
            <span className="text-[#8a8378]">Typical social apps</span>
            <span className="inline-flex items-center gap-1.5 text-[#14533c]">
              <MutualMark className="h-3.5 w-5" />
              Mutual
            </span>
          </div>

          <div className="divide-y divide-[#ece8e0]">
            {COMPARISON_ROWS.map((row) => (
              <div
                key={row.topic}
                className="grid gap-3 px-5 py-4 sm:grid-cols-[0.8fr_1.1fr_1.1fr] sm:items-center sm:gap-6 sm:px-6"
              >
                <p className="font-display text-sm font-bold text-[#171614]">{row.topic}</p>
                <p className="flex items-start gap-2 text-xs leading-relaxed text-[#7c766c] sm:text-[13px]">
                  <XIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b5aaa0]" />
                  <span>{row.other}</span>
                </p>
                <p className="flex items-start gap-2 rounded-xl border border-[#c3ddd0]/70 bg-[#e8f2ec]/45 px-3 py-2 text-xs font-medium leading-relaxed text-[#114230] sm:border-0 sm:bg-transparent sm:p-0 sm:text-[13px]">
                  <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14533c]" />
                  <span>{row.mutual}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 5. Visual 4-Step Journey ─── */}
      <section
        id="how-it-works"
        className="scroll-mt-20 rounded-3xl border border-[#e2ddd4] bg-white p-5 sm:p-8 lg:p-10"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">How Mutual works</p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#171614] sm:text-3xl">
              From college email to two-way connection in under a minute.
            </h2>
          </div>
          <span className="font-mono text-[11px] text-[#6e6a61]">No password to remember</span>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Step 01 */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#14533c]">01</span>
                <ShieldIcon className="h-4 w-4 text-[#14533c]" />
              </div>
              <div className="my-4 flex justify-center gap-1.5" aria-hidden="true">
                {['4', '8', '2', '9', '1', '6'].map((d, i) => (
                  <span
                    key={i}
                    className="flex h-8 w-7 items-center justify-center rounded-lg border border-[#c3ddd0] bg-white font-mono text-xs font-bold text-[#14533c]"
                  >
                    {d}
                  </span>
                ))}
              </div>
              <h3 className="font-display text-base font-bold text-[#171614]">Verify your campus</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6e6a61]">
                Sign up with your approved college email and a hashed 6-digit OTP (expires in{' '}
                {OTP_TTL_MINUTES} min, max {OTP_MAX_ATTEMPTS} tries).
              </p>
            </div>
          </div>

          {/* Step 02 */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#14533c]">02</span>
                <LockIcon className="h-4 w-4 text-[#171614]" />
              </div>
              <div className="my-4 flex flex-wrap justify-center gap-1.5" aria-hidden="true">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#c3ddd0] bg-[#e8f2ec] px-2.5 py-1 font-mono text-[10px] font-medium text-[#14533c]">
                  <EyeIcon className="h-3 w-3" /> Name
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#e2ddd4] bg-white px-2.5 py-1 font-mono text-[10px] text-[#969187]">
                  <EyeOffIcon className="h-3 w-3" /> Phone
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#e2ddd4] bg-white px-2.5 py-1 font-mono text-[10px] text-[#969187]">
                  <EyeOffIcon className="h-3 w-3" /> Socials
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-[#171614]">Start locked down</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6e6a61]">
                Only your display name is visible at first. Optional details stay private until you
                choose to share them.
              </p>
            </div>
          </div>

          {/* Step 03 */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#14533c]">03</span>
                <ChatIcon className="h-4 w-4 text-[#1f4259]" />
              </div>
              <div className="my-4 space-y-1.5" aria-hidden="true">
                <div className="flex items-center gap-2 rounded-lg border border-[#e2ddd4] bg-white px-2.5 py-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#969187]" />
                  <span className="h-1.5 flex-1 rounded-full bg-[#ece8e0]" />
                  <span className="font-mono text-[9px] text-[#6e6a61]">0/8</span>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[#c3ddd0] bg-[#e8f2ec]/70 px-2.5 py-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#14533c]" />
                  <span className="h-1.5 flex-1 rounded-full bg-[#14533c]/40" />
                  <span className="font-mono text-[9px] font-semibold text-[#14533c]">8/8</span>
                </div>
              </div>
              <h3 className="font-display text-base font-bold text-[#171614]">Layer your circles</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6e6a61]">
                Add friends, assign per-person presets or custom fields, and message in real time
                over WebSockets.
              </p>
            </div>
          </div>

          {/* Step 04 */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#b82f52]">04</span>
                <RoseIcon className="h-4 w-4 text-[#b82f52]" />
              </div>
              <div className="my-4 flex items-center justify-center" aria-hidden="true">
                <div className="flex -space-x-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#faf9f6] bg-[#1d2226] text-white">
                    <MaskIcon className="h-4 w-4" />
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#faf9f6] bg-[#b82f52] text-white">
                    <RoseIcon className="h-4 w-4" />
                  </span>
                </div>
              </div>
              <h3 className="font-display text-base font-bold text-[#171614]">Connect two-way</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6e6a61]">
                Chat anonymously with mutual reveal, or fill your {MAX_CRUSHES} private crush slots
                and let matches find you.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 6. Trust, Safety & Data Ownership Bento ─── */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="card space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#c3ddd0] bg-[#e8f2ec] text-[#14533c]">
            <BanIcon className="h-5 w-5" />
          </div>
          <h3 className="font-display text-lg font-bold tracking-tight text-[#171614]">
            Instant blocking &amp; zero rematch
          </h3>
          <p className="text-sm leading-relaxed text-[#4a4741]">
            Blocking stops every interaction immediately, hides both accounts from each other across
            Mutual, and prevents future anonymous rematching.
          </p>
        </div>

        <div className="card space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800">
            <FlagIcon className="h-5 w-5" />
          </div>
          <h3 className="font-display text-lg font-bold tracking-tight text-[#171614]">
            {URGENT_REPORT_SLA_HOURS}-hour urgent report SLA
          </h3>
          <p className="text-sm leading-relaxed text-[#4a4741]">
            Reports for non-consensual imagery or suspected underage accounts are prioritized for
            review within {URGENT_REPORT_SLA_HOURS} hours, backed by a dedicated{' '}
            <Link href="/grievance" className="font-medium text-[#14533c] underline underline-offset-2">
              grievance contact
            </Link>
            .
          </p>
        </div>

        <div className="card space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e2ddd4] bg-[#f5f3ee] text-[#171614]">
            <TrashIcon className="h-5 w-5" />
          </div>
          <h3 className="font-display text-lg font-bold tracking-tight text-[#171614]">
            Clean exit, anytime
          </h3>
          <p className="text-sm leading-relaxed text-[#4a4741]">
            Your data stays yours. Read our plain-English{' '}
            <Link href="/privacy" className="font-medium text-[#14533c] underline underline-offset-2">
              Privacy Notice
            </Link>{' '}
            or permanently delete your account and personal data from Profile whenever you leave.
          </p>
        </div>
      </section>

      {/* ─── 7. Skeptical Student FAQ ─── */}
      <section className="mx-auto max-w-3xl space-y-6">
        <div className="text-center">
          <p className="eyebrow">Good questions</p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#171614] sm:text-3xl">
            Before you sign up, here&apos;s the honest fine print.
          </h2>
        </div>

        <FaqAccordion />
      </section>

      {/* ─── 8. Bold Closing Editorial CTA ─── */}
      <section className="relative overflow-hidden rounded-3xl border border-[#2a2825] bg-[#171614] px-6 py-12 text-center text-white shadow-[0_24px_60px_-28px_rgba(23,22,20,0.55)] sm:px-12 sm:py-16">
        {/* Ambient Pine & Rose Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 h-72 w-72 rounded-full bg-[#14533c]/40 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-[#b82f52]/25 blur-3xl"
        />
        {/* Oversized faint interlocking circles mark */}
        <svg
          viewBox="0 0 320 200"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 w-[380px] -translate-x-1/2 -translate-y-1/2 opacity-[0.07] sm:w-[480px]"
        >
          <circle cx="120" cy="100" r="82" stroke="white" strokeWidth="2" />
          <circle cx="200" cy="100" r="82" stroke="#6dd3a6" strokeWidth="2" />
        </svg>

        <div className="relative mx-auto max-w-xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#d5dce0]">
            <ShieldIcon className="h-3.5 w-3.5 text-[#6dd3a6]" />
            <span>Independent student platform</span>
          </div>

          <h2 className="text-3xl font-bold leading-[1.06] tracking-[-0.03em] sm:text-5xl">
            Your campus, on your terms.
          </h2>

          <p className="mx-auto max-w-md text-sm leading-relaxed text-[#c9c3b8] sm:text-base">
            Verify with your college email in under a minute. No public profile, no passwords, and
            nothing shared until it&apos;s mutual.
          </p>

          <div className="flex flex-col justify-center gap-2.5 pt-2 sm:flex-row sm:items-center sm:gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#f5f3ee] px-6 py-3.5 text-sm font-semibold text-[#171614] transition-all duration-150 hover:bg-white active:scale-[0.98]"
            >
              <span>Join with college email</span>
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/8 px-6 py-3.5 text-sm font-medium text-white transition-all duration-150 hover:bg-white/15 active:scale-[0.98]"
            >
              Log in
            </Link>
          </div>

          <p className="pt-2 font-mono text-[10px] text-[#9c968b]">
            {MINIMUM_AGE_YEARS}+ only · Approved college email required · Delete account anytime
          </p>
        </div>
      </section>
    </div>
  );
}
