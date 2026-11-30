import { makeReview, type Requirement, type ReviewInput } from '../overnight-pilot/review-model';

export type Need = 'any' | 'food' | 'drink';
export type Criteria = {needs: Need[]; together: boolean; kids: boolean};
export function decideMeetup(input:ReviewInput,criteria:Criteria) {
  const requirements: Requirement[] = [];
  if (criteria.needs.includes('food')) requirements.push('food');
  if (criteria.needs.includes('drink')) requirements.push('drink');
  if (criteria.kids) requirements.push('children');
  const base=makeReview(input,'none').withTravel;
  const byRequirement=requirements.map(key=>({key, list:makeReview(input,key).withTravel}));
  const out=base.map(candidate=>{
    const fact=input.facts.find(f=>f.id===candidate.id);
    const date=input.travel.scenario.date;
    const [h,m]=input.travel.scenario.meetingAt.split(':').map(Number);
    const at=h*60+m;
    const dated=fact?.hours.filter(s=>s.localDate===date)??[];
    const day=new Date(date+'T12:00:00Z').getUTCDay();
    const hours=dated.length?dated:(fact?.hours.filter(s=>s.weekday===day)??[]);
    const row=hours.length===1?hours[0]:undefined;
    const missing:string[]=[];
    const failed:string[]=[];
    const positive:string[]=[];
    if(!row || (!row.closed && (row.opensMin===null || row.closesMin===null))) missing.push('集合時刻の営業時間');
    else if(row.closed || at<row.opensMin! || at>=row.closesMin!) failed.push('登録上、集合時刻は営業時間外');
    else positive.push('通常の営業時間内');
    for(const {key,list} of byRequirement) {
      const c=list.find(v=>candidate.id===v.id);
      if(!c) continue;
      if(c.condition.signal==='fail') failed.push(c.condition.reason);
      else if(c.condition.signal==='unknown') missing.push(key==='food'?'集合時刻に食事を注文できるか':key==='drink'?'集合時刻に飲み物を注文できるか':c.condition.reason);
      else positive.push(c.condition.reason);
    }
    if(criteria.together){
      const capacities=fact?.maxTogether??[];
      if(capacities.length!==1) missing.push(`${criteria.needs.length}人が同じテーブルに座れるか`);
      else if(capacities[0].count<criteria.needs.length) failed.push('同じテーブルに全員が座れない');
      else positive.push('同じテーブルに全員が座れる（空席は未確認）');
    }
    return {...candidate,url:fact?.url,missing:[...new Set(missing)],failed:[...new Set(failed)],positive:[...new Set(positive)]};
  });
  return {eligible:out.filter(x=>!x.failed.length&&!x.missing.length),
    uncertain:out.filter(x=>!x.failed.length&&x.missing.length),excluded:out.filter(x=>x.failed.length)};
}

export function canChooseMeetupVenue(
  venue:{failed:readonly string[];missing:readonly string[]}, checked:readonly string[],
) {
  return venue.failed.length===0 && venue.missing.every(condition=>checked.includes(condition));
}
