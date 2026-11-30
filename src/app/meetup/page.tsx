import { notFound } from 'next/navigation';
import { isLocalMode } from '@/lib/local-mode';
import { MeetupFlow } from './meetup-flow';
import travel from '../../../data/overnight-travel.json';
import facts from '../../../data/overnight-venue-snapshot.json';

export const dynamic='force-dynamic';
export const metadata={title:'みんなでお店を決める | MeshiMatch'};
export default function MeetupPage() {
  if(!isLocalMode()) notFound();
  return <MeetupFlow input={{travel,facts}}/>;
}
