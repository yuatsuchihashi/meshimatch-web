import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { RailEndpointHint } from './RailEndpointHint';

describe('private endpoint coverage',()=>{
  it('states direct and walking coverage without estimating travel time',()=>{
    expect(renderToStaticMarkup(<RailEndpointHint coverage="direct"/>)).toContain('対象です');
    const walk=renderToStaticMarkup(<RailEndpointHint coverage="walk-connection"/>);
    expect(walk).toContain('歩いて乗り継ぐ');
    expect(walk).not.toContain('分');
  });
  it('retains the unsupported answer and explains the optional onward fallback',()=>{
    const html=renderToStaticMarkup(<RailEndpointHint coverage="unsupported" onward/>);
    expect(html).toContain('まだ未定');
    expect(html).toContain('このまま希望を送ることもできます');
  });
});
