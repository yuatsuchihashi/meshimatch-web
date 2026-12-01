import type { ReactNode } from 'react';
import { Camera, CookingPot, ExternalLink, MapPin, Pizza, Sandwich, Soup, Utensils } from 'lucide-react';
import { formatDiscoveryPrice, type DiscoveryConfig } from '@/lib/instant/discovery';
import type { jiyugaokaMealVenue } from '@/lib/meetup/jiyugaoka-restaurant';
import { jiyugaokaVenueProfile } from '@/lib/meetup/jiyugaoka-venue-profile';
import type { ShopCandidate } from '@/lib/shop-poll';
import css from './shop.module.css';

const categoryIcons = { rice: CookingPot, spice: Utensils, noodles: Soup, pizza: Pizza, burger: Sandwich };

export function JiyugaokaVenueCard({candidate, config, venue, children}: {
  candidate: ShopCandidate;
  config: DiscoveryConfig;
  venue: NonNullable<ReturnType<typeof jiyugaokaMealVenue>>;
  children?: ReactNode;
}) {
  const {shop} = candidate;
  const profile = jiyugaokaVenueProfile(shop.id);
  const atmosphere = profile?.atmosphere;
  const category = profile?.category ?? 'rice';
  const Icon = categoryIcons[category];
  const lowest = shop.menus.reduce<(typeof shop.menus)[number] | undefined>(
    (current, item) => !current || item.price < current.price ? item : current, undefined);
  return <article className={css.venueCard}>
    <header className={css.venueHead}>
      <div className={css.venueIcon} data-category={category} aria-hidden="true"><Icon size={27} strokeWidth={1.7}/></div>
      <div>
        <p className={css.venueGenre}>{profile?.cuisine ?? '食事'}</p>
        <h3>{shop.name}</h3>
        <a className={css.venueStation} href={venue.mapUrl} target="_blank" rel="noreferrer"><MapPin size={15} aria-hidden="true"/>自由が丘駅周辺・地図</a>
      </div>
    </header>
    <div className={css.venueVibe}>
      {atmosphere ? <>
        <p>{atmosphere.description}</p>
        <ul className={css.venueTags} aria-label="店内の特徴">{atmosphere.tags.map(tag => <li key={tag}>{tag}</li>)}</ul>
      </> : <p className={css.note}>店内の雰囲気は未確認</p>}
    </div>
    <div className={css.venuePrice}>
      {lowest ? <><span>{candidate.priceReference ? '標準価格の例' : '掲載メニュー例'}</span>
        <strong>{formatDiscoveryPrice(config,lowest.price)}</strong><small>{lowest.name}</small></>
        : <span>価格は店舗で要確認</span>}
      {lowest && candidate.priceReference && <small className={css.venuePriceWarning}>店舗価格は要確認</small>}
    </div>
    {venue.orderingNote && <p className={css.venueWarning}>{venue.orderingNote}</p>}
    <div className={css.venueLinks}>
      {atmosphere?.photos && <a href={atmosphere.photos} target="_blank" rel="noreferrer"><Camera size={16} aria-hidden="true"/>公式の写真</a>}
      <a href={venue.officialUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} aria-hidden="true"/>公式店舗情報</a>
      {venue.reservationUrl && <a href={venue.reservationUrl} target="_blank" rel="noreferrer">予約ページ<ExternalLink size={13} aria-hidden="true"/></a>}
    </div>
    <details className={css.menu}>
      <summary>メニュー・営業時間・注意点</summary>
      <p>{candidate.groupReason}</p>
      <p>{venue.address}<br/>{venue.hoursLabel}</p>
      {!!shop.menus.length && <ul>{shop.menus.map(item => <li key={item.name}>
        <span>{item.name}<small>{formatDiscoveryPrice(config,item.price)}</small></span>
        <a href={item.evidence.source} target="_blank" rel="noreferrer">価格出典</a>
      </li>)}</ul>}
      {atmosphere && <a href={atmosphere.source} target="_blank" rel="noreferrer">店内情報の出典</a>}
    </details>
    {children}
  </article>;
}
