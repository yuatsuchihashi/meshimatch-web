import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AccessCards } from './AccessCards';

const rail = {
  areaId: 'rail:sample',
  stationLabel: '代々木上原駅',
  reason: '乗り換えと駅数の目安',
  worst: null,
  inboundRange: null,
  travelSummary: { worstStops: 10, totalStops: 17, worstTransfers: 1, totalTransfers: 1 },
};
const manual = { areaId: 'ueno', reason: '手動で選べます', worst: null, inboundRange: null };

describe('real rail candidate cards', () => {
  it('shows sourced station name and estimates in stops and transfers, not minutes', () => {
    const html = renderToStaticMarkup(<AccessCards options={[rail]} suggestions={[]} canConfirm disabled={false} confirm={() => {}} />);
    expect(html).toContain('代々木上原駅に決める');
    expect(html).toContain('10駅');
    expect(html).toContain('17駅');
    expect(html).toContain('乗り換え');
    expect(html).not.toMatch(/移動時間|rail:sample/);
  });

  it('does not present decisions for suggestions or rail evidence for manual choices', () => {
    const html = renderToStaticMarkup(<AccessCards options={[rail, manual]} suggestions={[]} canConfirm={false} disabled={false} confirm={() => {}} />);
    expect(html).not.toContain('に決める');
    expect(html.match(/1区間で最多の駅数/g)).toHaveLength(1);
    expect(html).toContain('手動で選べます');
  });
});

it('only offers confirmation for enabled individual rail cards',()=>{
  const options=[rail,{...rail,areaId:'jiyugaoka-demo-id',stationLabel:'自由が丘'}];
  const html=renderToStaticMarkup(<AccessCards options={options} suggestions={[]}
    canConfirm={id=>id==='jiyugaoka-demo-id'} disabled={false} confirm={()=>{}}/>);
  expect(html).toContain('自由が丘に決める');
  expect(html).not.toContain('代々木上原駅に決める');
});
