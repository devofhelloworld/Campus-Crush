import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="space-y-14 py-6 sm:py-12">
      <section className="mx-auto max-w-2xl text-center">
        <span className="inline-block rounded-full border border-[#f2d0d7] bg-[#fdf2f4] px-3 py-1 text-xs font-medium text-[#c83e59]">
          Verified college students · 18+ only
        </span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-5xl">
          Meet your campus, on your own terms.
        </h1>
        <p className="mt-4 text-base text-[#5d5b63] sm:text-lg">
          Campus Crush is a privacy-first social platform for verified students. Only your name
          shows by default—every other detail stays hidden until you choose to share it.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/signup" className="btn-primary px-6 py-3">
            Join with college email
          </Link>
          <Link href="/login" className="btn-secondary px-6 py-3">
            Log in
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card">
          <h2 className="font-semibold">Campus-verified access</h2>
          <p className="mt-2 text-sm text-[#5d5b63]">
            Sign-up requires an approved college email domain and a one-time code that expires in
            10 minutes.
          </p>
        </div>
        <div className="card">
          <h2 className="font-semibold">Hidden by default</h2>
          <p className="mt-2 text-sm text-[#5d5b63]">
            Only your name is required. Branch, year, bio, phone, and socials stay private unless
            you opt to share them.
          </p>
        </div>
        <div className="card">
          <h2 className="font-semibold">Safety &amp; control</h2>
          <p className="mt-2 text-sm text-[#5d5b63]">
            One-tap blocking hides you both completely. Urgent reports are prioritized, and you can
            delete your account anytime.
          </p>
        </div>
      </section>
    </div>
  );
}
