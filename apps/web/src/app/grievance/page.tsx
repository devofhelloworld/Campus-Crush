import Link from 'next/link';
import { URGENT_REPORT_SLA_HOURS } from '@campus-crush/shared';
import { FlagIcon, InfoIcon, ShieldIcon } from '@/components/Icons';

export default function GrievancePage() {
  return (
    <article className="animate-rise mx-auto max-w-2xl space-y-5">
      <header className="relative overflow-hidden rounded-3xl border border-[#e2ddd4] bg-white p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 h-48 w-48 rounded-full bg-[#14533c]/[0.06] blur-3xl"
        />
        <div className="relative space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#c3ddd0] bg-[#e8f2ec] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14533c]">
            <ShieldIcon className="h-3.5 w-3.5" />
            <span>Support &amp; Compliance</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171614] sm:text-4xl">
            Grievance Contact
          </h1>
          <p className="text-sm leading-relaxed text-[#6e6a61]">
            Direct escalation contact for formal safety, privacy, and content complaints.
          </p>
        </div>
      </header>

      <p className="alert-warn">
        <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Replace placeholder details with your designated Grievance Officer contact before public
          launch under the IT intermediary rules.
        </span>
      </p>

      <section className="card space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#ece8e0] bg-[#faf9f6] p-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6e6a61]">
              Grievance Officer
            </p>
            <p className="mt-1 font-display text-sm font-bold text-[#171614]">
              Sujay (Portfolio Maintainer — placeholder)
            </p>
          </div>

          <div className="rounded-2xl border border-[#c3ddd0] bg-[#e8f2ec]/60 p-4">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14533c]">
              Urgent report SLA
            </p>
            <p className="mt-1 font-display text-sm font-bold text-[#114230]">
              Prioritized within {URGENT_REPORT_SLA_HOURS} hours
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ece8e0] bg-[#faf9f6] px-4 py-3.5">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#6e6a61]">
            Email
          </span>
          <strong className="font-mono text-sm text-[#14533c]">grievance@mutual.local</strong>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-900">
          <FlagIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            For urgent safety issues such as non-consensual intimate imagery or suspected underage
            accounts, submit an in-app report directly from the user&apos;s card or chat session for
            immediate prioritization.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[#ece8e0] pt-4 text-xs font-medium">
          <Link href="/safety" className="text-[#14533c] underline underline-offset-2">
            Safety &amp; blocks
          </Link>
          <Link href="/privacy" className="text-[#14533c] underline underline-offset-2">
            Privacy Notice
          </Link>
          <Link href="/terms" className="text-[#14533c] underline underline-offset-2">
            Terms of Service
          </Link>
        </div>
      </section>
    </article>
  );
}
