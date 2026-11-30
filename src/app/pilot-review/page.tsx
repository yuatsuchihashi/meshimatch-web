import { notFound } from 'next/navigation';
import { isLocalMode } from '@/lib/local-mode';
import { PilotReview } from './pilot-review';
import type { ReviewInput } from '@/lib/overnight-pilot/review-model';
import travel from '../../../data/overnight-travel.json';
import facts from '../../../data/overnight-venue-snapshot.json';

export const dynamic = 'force-dynamic';
export const metadata = { title: '店選びを比較 | MeshiMatch ローカル' };

export default function PilotReviewPage() {
  if (!isLocalMode()) notFound();
  return <PilotReview input={{travel, facts} satisfies ReviewInput}/>;
}
