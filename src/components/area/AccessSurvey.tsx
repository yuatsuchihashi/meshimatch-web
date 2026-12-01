import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { accessAreas, accessStations, type AccessTrip, type ShopSuggestion } from '@/lib/area-access';
import { meetingAreas } from '@/lib/meeting-areas';
import type { CatalogStation } from '@/lib/station-catalog';
import { railStationInterchangeGroups } from '@/lib/rail-station-interchanges';
import styles from './AreaPollFlow.module.css';
import fields from './AccessSurvey.module.css';
import { RailEndpointHint, type EndpointCoverage } from './RailEndpointHint';
import { stationPickerChoices, type StationChoice, type StationGroup } from './station-picker-choices';

export const emptyTrip: AccessTrip = { origin: '', onward: '', wish: '' };
const readings: Record<string, string> = {
  tokyo: 'とうきょう', omiya: 'おおみや', shinjuku: 'しんじゅく', shibuya: 'しぶや',
  ueno: 'うえの', asakusa: 'あさくさ', kuramae: 'くらまえ', ikebukuro: 'いけぶくろ',
};
function stationTerm(text: string) {
  return text.normalize('NFKC').toLowerCase().trim().replace(/駅$/, '')
    .replace(/[ァ-ヶ]/g, char => String.fromCharCode(char.charCodeAt(0) - 96));
}
function stationAliases(station: typeof accessStations[number]) {
  return [station.label, station.label.split('（')[0], station.id, readings[station.id]].map(stationTerm);
}

type StationSearch = typeof import('@/lib/station-catalog');
const groups: readonly StationGroup[] = railStationInterchangeGroups.map(group=>({
  id:group.members[0].stationId, name:group.name, stationIds:group.members.map(member=>member.stationId),
}));
const interchangeMembers = new Map<string,{label:string;lines:readonly string[]}>(railStationInterchangeGroups.flatMap(group=>[...group.members]).map(member=>[member.stationId,member]));

function StationField({ label, value, onChange, catalog, coverage, onward=false }: {
  label: string; value: string; onChange: (id: string) => void; catalog?: StationSearch; coverage?: EndpointCoverage; onward?: boolean;
}) {
  const legacy = !catalog;
  const legacySelected = legacy ? accessStations.find(station => station.id === value) : undefined;
  const selected:StationChoice|undefined = catalog?.getCatalogStation(value) ?? (legacySelected && { id:legacySelected.id, name:legacySelected.label });
  const [query, setQuery] = useState(selected?.name ?? '');
  const [expanded, setExpanded] = useState(false);
  const [openedGroup, setOpenedGroup] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const resultsId = useId();
  const term = stationTerm(query);
  const matches:StationChoice[] = catalog?.findCatalogStations(query)
    ?? accessStations.filter(station => stationAliases(station).some(alias => alias.includes(term)))
      .map(station => ({ id:station.id, name:station.label }));
  const choices = stationPickerChoices(matches, catalog ? groups : [], id => catalog?.getCatalogStation(id));
  const showResults = expanded && !selected && (legacy || Boolean(term));

  function type(text: string, composition: boolean) {
    setQuery(text);
    setOpenedGroup('');
    setExpanded(true);
    const match = legacy && !composition && accessStations.find(station => stationAliases(station).includes(stationTerm(text)));
    onChange(match ? match.id : '');
  }
  function choose(station: StationChoice) {
    setQuery(station.name); setExpanded(false); setOpenedGroup(''); onChange(station.id);
  }
  function details(station: StationChoice | CatalogStation) {
    const member = interchangeMembers.get(station.id);
    return [member?.label ?? station.operator, (member?.lines ?? station.lines)?.join('・')].filter(Boolean).join(' / ');
  }
  return <div className={styles.stationField}>
    <label className={styles.tripField}><span>{label}</span>
      <span className={fields.inputWrap}><input ref={input} autoComplete="off" maxLength={80} placeholder={legacy ? "駅名を入力（例：東京）" : "駅名を入力（例：広尾）"} value={query}
        aria-controls={showResults ? resultsId : undefined}
        onFocus={event => { if (selected) event.currentTarget.select(); else setExpanded(true); }}
        onCompositionStart={() => { composing.current = true; }}
        onCompositionEnd={event => { composing.current = false; type(event.currentTarget.value, false); }}
        onChange={event => type(event.target.value, composing.current)}
        onKeyDown={event => {
          if (composing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
          if (event.key === 'Escape') { setExpanded(false); setOpenedGroup(''); return; }
          if (event.key !== 'Enter') return;
          event.preventDefault();
          if (selected) { setQuery(selected.name); setExpanded(false); input.current?.blur(); }
          else if (choices.length === 1) {
            const choice = choices[0];
            if (choice.kind === 'station') { choose(choice.station); input.current?.blur(); }
            else { setOpenedGroup(choice.group.id); setExpanded(true); }
          }
          else setExpanded(true);
        }} />
        {selected && <Check className={fields.selected} size={18} aria-label="選択済み" />}
      </span>
    </label>
    {!!selected?.operator && <p className={fields.selectedDetails}>{details(selected)}</p>}
    {selected && coverage && <RailEndpointHint coverage={coverage} onward={onward} />}
    {legacy && !query && <button className={fields.browse} type="button" aria-expanded={showResults} aria-controls={showResults ? resultsId : undefined}
      onClick={() => setExpanded(current => !current)}>サンプル駅から選ぶ<ChevronDown size={14} /></button>}
    <span className={styles.srOnly} role="status">{showResults && choices.length ? '駅の候補：'+choices.length+'件' : ''}</span>
    {showResults && <div id={resultsId} className={catalog ? fields.stationResults : styles.tripChips}>
      {choices.map(choice => choice.kind === 'station' ? <button type="button" key={choice.station.id} onClick={() => choose(choice.station)}>
        <span>{choice.station.name}</span>{choice.station.operator && <small>{details(choice.station)}</small>}
      </button> : <div key={choice.group.id} className={fields.stationGroup}>
        <button type="button" aria-expanded={openedGroup===choice.group.id}
          onClick={() => setOpenedGroup(current => current===choice.group.id ? '' : choice.group.id)}>
          <span>{choice.group.name}</span><small>{[...new Set(choice.stations.map(details))].join(' ／ ')}</small>
        </button>
        {openedGroup===choice.group.id && <fieldset className={fields.stationGroupChoices}>
          <legend>使う路線・改札側を選んでください</legend>
          {choice.stations.map(station => <button type="button" key={station.id} onClick={() => choose(station)}>
            <span>{details(station)}</span>
          </button>)}
        </fieldset>}
      </div>)}
      {!matches.length && <div className={fields.empty} role="status">
        {catalog ? '該当する駅がありません。漢字など正式な駅名で検索してください。' : 'この駅はサンプルの対象外です。'}
      </div>}
    </div>}
  </div>;
}

export function AccessSurvey({ trip, change, mode, legacy = false }: { trip: AccessTrip; change: (trip: AccessTrip) => void; mode: string | null; legacy?: boolean }) {
  const suggestion = trip.suggestion;
  const label = mode === '食事' ? 'レストラン' : 'カフェ';
  const [showOnward, setShowOnward] = useState(Boolean(trip.onward && !['return', 'unknown'].includes(trip.onward)));
  const [otherStation, setOtherStation] = useState(showOnward ? trip.onward : '');
  const previousSuggestion = useRef<ShopSuggestion | undefined>(suggestion);
  const routeSelected = trip.anywhere === false || (!trip.anywhere && Boolean(trip.origin));
  const [catalog, setCatalog] = useState<StationSearch>();
  const [catalogError, setCatalogError] = useState(false);
  const [coverageFor, setCoverageFor] = useState<(id: string) => EndpointCoverage>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (legacy || !routeSelected || catalog) return;
    let disposed = false;
    import('@/lib/station-catalog').then(value => { if (!disposed) setCatalog(value); },
      () => { if (!disposed) setCatalogError(true); });
    return () => { disposed = true; };
  }, [legacy, routeSelected, retry, catalog]);
  useEffect(() => {
    if (legacy || !routeSelected || coverageFor) return;
    let disposed = false;
    import('@/lib/rail-area-recommendations').then(value => {
      if (!disposed) setCoverageFor(() => value.railEndpointCoverage);
    }, () => {});
    return () => { disposed = true; };
  }, [legacy, routeSelected, coverageFor]);
  const originCoverage = !legacy && trip.origin ? coverageFor?.(trip.origin) : undefined;
  const onwardCoverage = !legacy && trip.onward && trip.onward !== 'unknown'
    ? trip.onward === 'return' ? originCoverage : coverageFor?.(trip.onward)
    : undefined;
  return <>
    <fieldset className={fields.routeChoices}>
      <legend className={styles.srOnly}>集まる場所の希望</legend>
      <label><input type="radio" name="areaPreference" checked={trip.anywhere === true}
        onChange={() => change({ ...trip, anywhere: true })} /><span><strong>どこでも大丈夫</strong><small>場所はみんなに合わせる</small></span></label>
      <label><input type="radio" name="areaPreference" checked={routeSelected}
        onChange={() => change({ ...trip, anywhere: false, onward: showOnward ? otherStation : trip.onward || 'unknown' })} /><span><strong>行きやすい場所がいい</strong><small>{legacy ? '出発駅や帰り道から候補を探す' : '出発駅や解散後の行き先を伝える'}</small></span></label>
    </fieldset>
    {routeSelected && !legacy && !catalog && <p role="status">{catalogError
      ? <>駅データを読み込めませんでした。<button type="button" onClick={() => { setCatalogError(false); setRetry(x=>x+1); }}>もう一度読み込む</button></>
      : '駅データを読み込み中…'}</p>}
    {routeSelected && (legacy || catalog) && <>
    <StationField catalog={catalog} coverage={originCoverage} label="当日、どこから来る？" value={trip.origin} onChange={origin => change({ ...trip, origin })} />
    <fieldset className={styles.choicesField}><legend className={fields.legend}>解散後の行き先 <small>任意</small></legend>
      <div className={styles.tripChips}>
        {[['return', '出発駅に戻る'], ['unknown', 'まだ未定'], ['station', '別の駅へ']].map(([id, title]) =>
          <button type="button" key={id} aria-pressed={id === 'station' ? showOnward : trip.onward === id}
            onClick={() => { setShowOnward(id === 'station'); change({ ...trip, onward: id === 'station' ? otherStation : id }); }}>{title}</button>)}
      </div>
      {!showOnward && trip.onward === 'return' && onwardCoverage && <RailEndpointHint coverage={onwardCoverage} onward />}
      {showOnward && <StationField catalog={catalog} coverage={onwardCoverage} onward label="解散後の駅" value={trip.onward} onChange={onward => {
        setOtherStation(onward); change({ ...trip, onward });
      }} />}
    </fieldset>
    <p className={fields.privacy}>行き帰りの駅はほかの参加者に公開されません。{!legacy && ' 対応する駅のみ経路を比較します。所要時間は計算しません。'}</p>
    {catalog && <p className={fields.privacy}>駅データ：<a href={catalog.stationDataSource.url} target="_blank" rel="noopener noreferrer">国土交通省 国土数値情報（鉄道）</a>を加工（2025年12月時点・CC BY 4.0）。</p>}</>}
    {routeSelected && !legacy && <fieldset className={styles.choicesField}><legend className={fields.legend}>希望のエリア <small>任意</small></legend>
      <div className={styles.tripChips}>{accessAreas.map(id => <button key={id} type="button" aria-pressed={trip.wish === id}
        onClick={() => change({ ...trip, wish: trip.wish === id ? '' : id })}>{meetingAreas.find(area => area.id === id)?.label}</button>)}</div>
      <p className={styles.help}>エリア候補の並びに反映されます。幹事が最後に決められます。</p></fieldset>}
    {mode && <label className={styles.recommendCheck}><input type="checkbox" checked={Boolean(suggestion)}
      onChange={event => {
        if (suggestion) previousSuggestion.current = suggestion;
        change({ ...trip, suggestion: event.target.checked ? previousSuggestion.current ?? { text: '', areaId: '' } : undefined });
      }} />
      おすすめの{label}はある？ <small>任意</small></label>}
    {mode && suggestion && <div className={styles.suggestionBox}>
      <label className={styles.tripField}>みんなに共有する店名・リンク
        <input required maxLength={2000} placeholder="店名を入力、または地図のリンクを貼る" value={suggestion.text}
          onChange={event => change({ ...trip, suggestion: { ...suggestion, text: event.target.value } })} /></label>
      <fieldset className={styles.choicesField}><legend>お店のエリア（わかれば）</legend><div className={styles.tripChips}>
        {accessAreas.map(id => <button type="button" key={id} aria-pressed={id === suggestion.areaId}
          onClick={() => change({ ...trip, suggestion: { ...suggestion, areaId: id === suggestion.areaId ? '' : id } })}>
          {meetingAreas.find(area => area.id === id)?.label}</button>)}
      </div></fieldset><p className={styles.help}>エリアを選ぶと街の候補にも反映されます。</p>
    </div>}
  </>;
}
