import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[#e6e1db] py-8 text-xs text-[#5d5b63]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <p>Campus Crush — independent portfolio project. Not officially affiliated with any institute.</p>
        <div className="flex flex-wrap gap-4">
          <Link href="/terms" className="hover:text-[#1a1a1f]">Terms</Link>
          <Link href="/privacy" className="hover:text-[#1a1a1f]">Privacy</Link>
          <Link href="/grievance" className="hover:text-[#1a1a1f]">Grievance Contact</Link>
        </div>
      </div>
    </footer>
  );
}
