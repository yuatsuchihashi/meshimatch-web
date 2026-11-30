import { decideMeetup } from './decision';
import { buildMeetupTravel } from './local-transit';
import type { Group } from './group-store';
import travel from '../../../data/overnight-travel.json';
import facts from '../../../data/overnight-venue-snapshot.json';

export function reviewGroup(group:Group) {
  const answers=group.slots.flatMap(slot=>slot.answer?[slot.answer]:[]);
  if(answers.length!==group.slots.length)return null;
  return decideMeetup({
    travel:buildMeetupTravel(travel,answers.map(x=>x.origin),group.time),facts,
  },{needs:answers.map(x=>x.need),together:group.together,kids:group.kids});
}
