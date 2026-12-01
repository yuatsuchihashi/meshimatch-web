'use client';

import { useId, useState } from 'react';
import { Check, ChevronDown, RotateCcw } from 'lucide-react';
import { suggestionLink } from '@/lib/area-access';
import { InvitationCard } from '@/app/meetup/invitation-card';
import inviteCss from '@/app/meetup/meetup.module.css';
import { sharedShopInvitation } from '@/lib/meetup/shared-shop-invitation';
import type { ShopPoll } from '@/lib/shop-poll';
import { errorText, requestShopPoll } from './shop-client';
import { ShopCard } from './ShopCard';
import css from './shop.module.css';

export function ShopResults({ poll, hostToken, onUpdate, refresh }: {
  poll: ShopPoll; hostToken?: string; onUpdate: (poll: ShopPoll) => void; refresh: () => void;
}) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const moreCandidatesId = useId();
  const selected = poll.candidates.find(candidate => candidate.shopId === poll.selectedShopId);
  const invite = sharedShopInvitation(poll);
  const realCatalog = Boolean(poll.config.catalog);
  const jiyugaoka = poll.config.catalog==='jiyugaoka-real';
  const initialLimit = 5;
  const visibleCandidates = jiyugaoka ? poll.candidates.slice(0, initialLimit) : poll.candidates;
  const remainingCandidates = jiyugaoka ? poll.candidates.slice(initialLimit) : [];
  async function decide(action: 'confirm' | 'reopen', shopId?: string) {
    if (!hostToken || busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await requestShopPoll(poll.id, { action, shopId, token: hostToken, contextKey: poll.contextKey, shortlistVersion: poll.shortlistVersion });
      onUpdate(data.poll);
      setConfirming(null);
    } catch (reason) { setError(errorText(reason)); refresh(); }
    finally { setBusy(false); }
  }
  const confirmation = (label: string, action: 'confirm' | 'reopen', shopId?: string) => <div className={css.confirm}>
    <p>{label}</p><button className={css.primary} type="button" disabled={busy} onClick={() => void decide(action, shopId)}>
      {busy ? '保存中…' : action === 'confirm' ? '決定して共有する' : 'お店選びを再開する'}
    </button>
    <button type="button" className={css.textButton} onClick={() => setConfirming(null)} disabled={busy}>キャンセル</button>
  </div>;
  const renderCandidates = (candidates: ShopPoll['candidates']) => <div className={css.cards}>{candidates.map(candidate => <ShopCard key={candidate.shopId} candidate={candidate} config={poll.config}>
          {hostToken && (confirming === candidate.shopId ? confirmation(`${candidate.shop.name}に決めますか？${candidate.priceReference?' 店舗での価格は未確認です。':''}`, 'confirm', candidate.shopId)
            : <button type="button" className={css.select} disabled={busy} onClick={() => setConfirming(candidate.shopId)}>このお店にする</button>)}
        </ShopCard>)}</div>;
  return <section className={css.results}>
    {error && <p role="alert" className={css.error}>{error}</p>}
    {selected ? <>
      <h2><Check size={21}/> 集合するお店</h2>
      {invite && <div className={inviteCss.page+' '+inviteCss.embedded}><div className={inviteCss.panel}>
        <InvitationCard key={selected.shopId} invite={invite} recipient={!hostToken} embedded/>
      </div></div>}
      <ShopCard candidate={selected} config={poll.config}/>
      {hostToken && (confirming === 'reopen' ? confirmation('お店の決定を取り消し、もう一度候補を選べるようにしますか？', 'reopen')
        : <button type="button" className={css.textButton} onClick={() => setConfirming('reopen')}><RotateCcw size={15}/> お店を選び直す</button>)}
    </> : <>
      <h2>みんなのお店候補{jiyugaoka&&poll.candidates.length>0&&`（${poll.candidates.length}軒）`}</h2>
      {poll.candidates.length > 0 ? <>
        <p className={css.sub}>{hostToken ? (realCatalog && poll.config.mode==='食事' ? 'お店の雰囲気とメニューを見比べて、集まるお店を選んでください。' : '写真とメニューを見比べて、集まるお店を選んでください。') : '幹事がお店を決めると、ここに表示されます。'}</p>
        {jiyugaoka&&poll.candidates.some(c=>c.priceReference)&&<p className={css.note}>「価格は店舗で要確認」のお店は、公式の標準価格だけを確認しています。</p>}
        {remainingCandidates.length > 0 && <p className={css.candidateCount}>
          まず{visibleCandidates.length}軒を表示。<a href={`#${moreCandidatesId}`}>残り{remainingCandidates.length}軒へ</a>
        </p>}
        {renderCandidates(visibleCandidates)}
        {remainingCandidates.length > 0 && <details className={css.moreCandidates}>
          <summary id={moreCandidatesId} className={css.moreCandidatesToggle}>
            <span className={css.moreClosed}>残り{remainingCandidates.length}軒を見る</span>
            <span className={css.moreOpen}>追加の候補を閉じる</span>
            <ChevronDown size={21} aria-hidden="true"/>
          </summary>
          {renderCandidates(remainingCandidates)}
        </details>}
      </> : <div className={css.panel}><h3>今の条件に合うお店がありません</h3>
        <p>{realCatalog?'この試用範囲で、全員が利用できると確認できる候補はありません。':'このエリアのサンプル店舗では、全員の必須条件に合う候補が見つかりませんでした。'}</p>
        <p>入力を確かめたい方は、自分の回答を見直せます。</p>
      </div>}
    </>}
    {!realCatalog && poll.candidates.length > 0 && <p className={css.note}>この試作のお店・メニュー・口コミはサンプルです。写真はイメージです。</p>}
    {!!poll.suggestions.length && <details className={css.suggestions}><summary>参加者が紹介したお店（{poll.suggestions.length}件）</summary>
      <p className={css.note}>リンク先のメニューや予算はお店のページで確認できます。</p>
      <ul>{poll.suggestions.map((item, i) => {
        const link = suggestionLink(item.text);
        return <li key={i}>{link ? <a href={link} target="_blank" rel="noopener noreferrer">{item.text}</a> : item.text}</li>;
      })}</ul>
    </details>}
  </section>;
}
