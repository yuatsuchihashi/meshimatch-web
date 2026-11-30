import Link from 'next/link';
import { cookies } from 'next/headers';
import AccountHome from '@/components/home/AccountHome';
import { LocalHome } from '@/components/home/LocalHome';
import { isLocalMode, LOCAL_AUTH_COOKIE } from '@/lib/local-mode';

export default async function HomePage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  if (!isLocalMode()) return <AccountHome />;
  const signedIn = (await cookies()).has(LOCAL_AUTH_COOKIE);
  if (signedIn && (await searchParams).view === 'account') return <AccountHome />;
  return <>
    <LocalHome signedIn={signedIn} />
    <aside className="mx-auto max-w-2xl px-4 pb-24 pt-3">
      <Link href="/pilot-review" className="inline-block rounded-full border border-border bg-surface px-4 py-2 text-sm font-bold text-secondary underline">実データで店選びを比較（ローカル）</Link>
    </aside>
  </>;
}
