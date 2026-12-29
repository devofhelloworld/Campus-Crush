import Link from 'next/link';
import {
  ANON_CHAT_RETENTION_DAYS,
  MINIMUM_AGE_YEARS,
  OTP_TTL_MINUTES,
} from '@campus-crush/shared';
import { EyeOffIcon, InfoIcon, LockIcon, ShieldIcon, TrashIcon } from '@/components/Icons';

export default function PrivacyPage() {
  return (
    <article className="animate-rise mx-auto max-w-3xl space-y-6">
      <header className="relative overflow-hidden rounded-3xl border border-[#c3ddd0] bg-gradient-to-br from-[#e8f2ec]/80 via-white to-[#f4f9f6] p-6 sm:p-8">
        <div className="relative space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#c3ddd0] bg-white/85 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#14533c]">
            <LockIcon className="h-3.5 w-3.5" />
            <span>Legal · Draft Privacy Notice</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171614] sm:text-4xl">
            Privacy Notice
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-[#385447]">
            Built around minimal data collection, hidden-by-default profiles, and clear deletion
            schedules.
          </p>
        </div>
      </header>

      <p className="alert-warn">
        <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Draft notice covering the Digital Personal Data Protection Act, 2023 and Rules, 2025.
          Obtain legal review before public launch.
        </span>
      </p>

      {/* Visual 3-card quick summary */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="card space-y-2 p-4">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#e8f2ec] text-[#14533c]">
            <ShieldIcon className="h-4 w-4" />
          </span>
          <p className="font-display text-sm font-bold text-[#171614]">
            {OTP_TTL_MINUTES}-min hashed OTP
          </p>
          <p className="text-xs leading-relaxed text-[#6e6a61]">
            Login codes are stored hashed and automatically expire.
          </p>
        </div>

        <div className="card space-y-2 p-4">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#f5f3ee] text-[#171614]">
            <EyeOffIcon className="h-4 w-4" />
          </span>
          <p className="font-display text-sm font-bold text-[#171614]">Hidden by default</p>
          <p className="text-xs leading-relaxed text-[#6e6a61]">
            All 8 optional profile fields stay locked until you share them.
          </p>
        </div>

        <div className="card space-y-2 p-4">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#1d2226] text-white">
            <TrashIcon className="h-4 w-4" />
          </span>
          <p className="font-display text-sm font-bold text-[#171614]">
            Disappearing chats
          </p>
          <p className="text-xs leading-relaxed text-[#6e6a61]">
            New messages expire within 24 hours. View-once messages can be opened once.
          </p>
        </div>
      </section>

      <section className="card space-y-5 text-sm leading-relaxed text-[#4a4741]">
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14533c]">
            01 · Data collection
          </p>
          <h2 className="font-display text-base font-bold text-[#171614]">What we collect</h2>
          <p>
            College email address, date of birth (to confirm you are {MINIMUM_AGE_YEARS}+), assigned
            campus, consent timestamps, and your required display name. All other profile fields
            are optional and hidden by default until you enable them.
          </p>
        </div>

        <div className="space-y-1.5 border-t border-[#ece8e0] pt-4">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#14533c]">
            02 · Retention &amp; deletion
          </p>
          <h2 className="font-display text-base font-bold text-[#171614]">
            How long data stays &amp; how to exit
          </h2>
          <p>
            One-time login codes are stored hashed and expire after {OTP_TTL_MINUTES} minutes.
            New messages are encrypted on the device and expire within 24 hours of sending.
            Participants can choose to share recent messages with moderators when reporting an anonymous chat.
            These report copies are kept separately from chat history. Older anonymous sessions follow
            the existing {ANON_CHAT_RETENTION_DAYS}-day policy unless under review or legal hold.
            You can delete your account from your{' '}
            <Link href="/profile" className="font-medium text-[#14533c] underline underline-offset-2">
              Profile page
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-[#ece8e0] pt-4 text-xs font-medium">
          <Link href="/terms" className="text-[#14533c] underline underline-offset-2">
            Terms of Service
          </Link>
          <Link href="/grievance" className="text-[#14533c] underline underline-offset-2">
            Grievance Contact
          </Link>
        </div>
      </section>
    </article>
  );
}
