'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MutualMark } from './Icons';

const ALWAYS_SHOW_FOOTER_MOBILE = new Set(['/', '/terms', '/privacy', '/grievance']);

export function Footer() {
  const pathname = usePathname();
  const showOnMobile = ALWAYS_SHOW_FOOTER_MOBILE.has(pathname);

  return (
    <footer
      data-app-footer
      className={`${
        showOnMobile ? 'block' : 'hidden md:block'
      } mt-10 border-t border-[#e2ddd4]/80 pb-24 pt-7 text-xs text-[#6e6a61] md:mt-12 md:pb-8`}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2.5">
          <MutualMark className="h-4 w-5 opacity-80" />
          <span>Mutual — independent student project. Not affiliated with any institute.</span>
        </div>
        <div className="flex flex-wrap gap-5 font-medium">
          <Link href="/terms" className="transition hover:text-[#171614]">Terms</Link>
          <Link href="/privacy" className="transition hover:text-[#171614]">Privacy</Link>
          <Link href="/grievance" className="transition hover:text-[#171614]">Grievance</Link>
        </div>
      </div>
    </footer>
  );
}
