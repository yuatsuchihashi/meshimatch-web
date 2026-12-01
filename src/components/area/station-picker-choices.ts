export type StationChoice = {id:string;name:string;operator?:string;lines?:string[]};
export type StationGroup = {id:string;name:string;stationIds:readonly string[]};
export type PickerChoice = {kind:'station'; station:StationChoice} | {kind:'group'; group:StationGroup; stations:StationChoice[]};

export function stationPickerChoices(matches:StationChoice[], groups:readonly StationGroup[],
  getStation:(id:string)=>StationChoice|undefined):PickerChoice[] {
  const byId = new Map(groups.flatMap(group => group.stationIds.map(id => [id,group] as const)));
  const seen = new Set<string>();
  const choices: PickerChoice[] = [];
  for (const station of matches) {
    const group = byId.get(station.id);
    if (!group) { choices.push({kind:'station',station}); continue; }
    if (seen.has(group.id)) continue;
    seen.add(group.id);
    const stations = group.stationIds.map(getStation).filter((entry):entry is StationChoice=>entry!==undefined);
    if (stations.length > 1) choices.push({kind:'group',group,stations});
    else choices.push({kind:'station',station});
  }
  return choices;
}
