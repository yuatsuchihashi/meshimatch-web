import { notFound } from 'next/navigation';
import { isLocalMode } from '@/lib/local-mode';
import { InviteRecipient } from './recipient';

export const dynamic='force-dynamic';
export const metadata={
  title:'集合のお知らせ | MeshiMatch',
  robots:{index:false,follow:false},
  referrer:'no-referrer' as const,
};
export default function InvitePage(){
  if(!isLocalMode()) notFound();
  return <InviteRecipient/>;
}
