import Link from 'next/link';
import { MINIMUM_AGE_YEARS, URGENT_REPORT_SLA_HOURS } from '@campus-crush/shared';
import { CheckIcon, InfoIcon, ShieldIcon, XIcon } from '@/components/Icons';

export default function TermsPage() {
  return (
    <article className="animate-rise mx-auto max-w-3xl space-y-6">
      <header className="relative overflow-hidden rounded-3xl border border-[#e2ddd4] bg-white p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 h-48 w-48 rounded-full bg-[#14533c]/[0.06] blur-3xl"
        />
        <div className="relative space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#e2ddd4] bg-[#faf9f6] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6e6a61]">
            <ShieldIcon className="h-3.5 w-3.5 text-[#14533c]" />
            <span>Legal · Draft v1.0</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171614] sm:text-4xl">
            Terms of Service
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-[#6e6a61]">
            Plain-English ground rules designed to keep verified campus spaces respectful, safe, and
            strictly {MINIMUM_AGE_YEARS}+.
          </p>
        </div>
      </header>

      <p className="alert-warn">
        <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Draft for portfolio/development use. Obtain legal review before public launch.</span>
      </p>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card space-y-3 border-[#c3ddd0] bg-[#e8f2ec]/35">
          <h2 className="font-display text-base font-bold text-[#114230]">What&apos;s expected</h2>
          <ul className="space-y-2 text-xs leading-relaxed text-[#2d4a3d]">
            {[
              `Be at least ${MINIMUM_AGE_YEARS} years old and use your own approved college email`,
              'Treat other students with respect in friend and anonymous chats',
              'Respect sharing boundaries and report harmful behavior promptly',
              'Follow all applicable laws and campus conduct norms',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14533c]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card space-y-3 border-red-200/80 bg-red-50/40">
          <h2 className="font-display text-base font-bold text-red-900">Strictly prohibited</h2>
          <ul className="space-y-2 text-xs leading-relaxed text-red-800/90">
            {[
              'Harassment, bullying, stalking, or hate speech',
              'Impersonating another student or faking campus eligibility',
              'Non-consensual intimate imagery or underage participation',
              'Spam, scraping rosters, or abusing anonymous chat anonymity',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <XIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card space-y-4 text-sm leading-relaxed text-[#4a4741]">
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14533c]">
            01 · Enforcement
          </p>
          <h2 className="font-display text-base font-bold text-[#171614]">
            Warnings, suspensions &amp; urgent reviews
          </h2>
          <p>
            Violations may result in warnings, account suspension, and immediate revocation of
            active sessions. Reports involving non-consensual intimate imagery or suspected underage
            accounts are prioritized for review within {URGENT_REPORT_SLA_HOURS} hours.
          </p>
        </div>

        <div className="space-y-1.5 border-t border-[#ece8e0] pt-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14533c]">
            02 · Independence
          </p>
          <h2 className="font-display text-base font-bold text-[#171614]">
            Not affiliated with any institute
          </h2>
          <p>
            Mutual is an independent student project and is not officially affiliated with,
            operated by, or endorsed by any educational institute.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[#ece8e0] pt-4 text-xs font-medium">
          <Link href="/privacy" className="text-[#14533c] underline underline-offset-2">
            Read Privacy Notice
          </Link>
          <Link href="/grievance" className="text-[#14533c] underline underline-offset-2">
            Grievance Contact
          </Link>
        </div>
      </section>
    </article>
  );
}
