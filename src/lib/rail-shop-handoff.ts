// A rail result is not itself evidence of restaurant coverage. Opt in only
// the exact N02 station and mode for which the shared catalogue is verified.
export const jiyugaokaRailStationId = 'n02:station:90688c34fe556aeded37d321';
export function isJiyugaokaMealHandoff(area: { method?: string; shopPlan?: string; mode: string }, stationId: unknown): boolean {
  return area.method === 'station-catalog' && area.shopPlan === 'adjust' && area.mode === '食事'
    && stationId === jiyugaokaRailStationId;
}
