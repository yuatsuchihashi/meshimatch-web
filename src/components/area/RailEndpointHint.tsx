import styles from './AccessSurvey.module.css';

export type EndpointCoverage = 'direct' | 'walk-connection' | 'unsupported';

export function RailEndpointHint({ coverage, onward=false }: {coverage: EndpointCoverage; onward?: boolean}) {
  return <p className={coverage==='unsupported' ? styles.coverageWarning : styles.coverage} role="status">
    {coverage==='direct' ? 'この駅は経路比較の対象です。'
      : coverage==='walk-connection' ? 'JRと東急の武蔵小杉駅間を歩いて乗り継ぐ経路として比較できます。'
      : <>この駅は現在の経路比較の対象外です。{onward ? '近くの対象駅に変更するか、「まだ未定」で行きだけを比べられます。' : '近くに使える対象駅があれば、そちらに変えられます。'}このまま希望を送ることもできます。</>}
  </p>;
}
