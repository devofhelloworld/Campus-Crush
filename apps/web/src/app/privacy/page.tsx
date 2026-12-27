export default function PrivacyPage() {
  return (
    <article className="card mx-auto max-w-2xl space-y-4 text-sm leading-relaxed text-[#3a3840]">
      <h1 className="text-2xl font-semibold text-[#1a1a1f]">Privacy Notice (Draft)</h1>
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
        Draft notice covering the Digital Personal Data Protection Act, 2023 and Rules, 2025.
        Obtain legal review before public launch.
      </p>
      <h2 className="font-semibold text-[#1a1a1f]">What we collect</h2>
      <p>
        College email address, date of birth (to confirm you are 18+), assigned campus, consent
        timestamps, and your required display name. All other profile fields are optional and
        hidden by default until you enable them.
      </p>
      <h2 className="font-semibold text-[#1a1a1f]">Retention &amp; deletion</h2>
      <p>
        One-time login codes are stored hashed and expire after 10 minutes. Session records expire
        automatically. Future chat logs will be deleted on a stated retention schedule unless under
        active moderation review or legal hold. You can permanently delete your account and
        personal data anytime from your Profile page.
      </p>
    </article>
  );
}
