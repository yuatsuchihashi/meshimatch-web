import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { asHost, createGroup, findSlot, groupStore, parseAnswer, recordAnswer } from './group-store';
import { reviewGroup } from './group-review';

let root:string;
beforeEach(()=>{root=mkdtempSync(join(tmpdir(),'meshimatch-groups-'));});
afterEach(()=>{rmSync(root,{recursive:true,force:true});});

describe('shared meetup pilot',()=>{
  it('binds each capability to its own group and its role',()=>{
    const a=createGroup('17:00',2,false,false)!;
    const b=createGroup('17:00',2,false,false)!;
    expect(asHost(a,a.host)).toBe(a);
    expect(asHost(a,a.slots[0].token)).toBeNull();
    expect(asHost(a,b.host)).toBeNull();
    expect(findSlot(a,a.host)).toBeUndefined();
    expect(findSlot(a,b.slots[0].token)).toBeUndefined();
    expect(findSlot(a,a.slots[1].token)).toBe(a.slots[1]);
  });
  it('stores one answer per slot, invalidates stale comparison and freezes once chosen',()=>{
    const g=createGroup('17:00',2,false,false)!;
    const store=groupStore(root);
    store.save(g);
    expect(statSync(join(root,g.id+'.json')).mode&0o777).toBe(0o600);
    expect(reviewGroup(g)).toBeNull();
    const [a,b]=g.slots;
    expect(store.update(g.id,current=>recordAnswer(current,a.token,parseAnswer('E09','any')!))).toBe(true);
    expect(store.update(g.id,current=>recordAnswer(current,b.token,parseAnswer('E11','drink')!))).toBe(true);
    expect(store.read(g.id)?.slots.map(x=>x.answer?.origin)).toEqual(['E09','E11']);
    expect(store.read(g.id)?.revision).toBe(2);
    expect(store.update(g.id,current=>recordAnswer(current,b.token,parseAnswer('E11','drink')!))).toBe(true);
    expect(store.read(g.id)?.revision).toBe(2);
    expect(store.update(g.id,current=>recordAnswer(current,b.token,parseAnswer('A17','any')!))).toBe(true);
    const current=store.read(g.id)!;
    expect(current.revision).toBe(3);
    expect(reviewGroup(current)?.eligible.length).toBeGreaterThan(0);
    store.update(g.id,group=>{group.chosen='dandelion-kuramae';return true;});
    expect(store.update(g.id,group=>recordAnswer(group,b.token,parseAnswer('E11','food')!))).toBe(false);
    expect(store.read(g.id)?.revision).toBe(3);
  });
  it('rejects invalid inputs and stale or malformed group IDs',()=>{
    const g=createGroup('16:00',2,false,false,1)!;
    const store=groupStore(root);
    store.save(g);
    expect(store.read(g.id,2)).not.toBeNull();
    expect(store.read(g.id,g.expires)).toBeNull();
    expect(store.read('../private')).toBeNull();
    expect(createGroup('19:01',3,false,false)).toBeNull();
    expect(createGroup('17:00',2.5,false,false)).toBeNull();
    expect(parseAnswer('constructor','any')).toBeNull();
    expect(parseAnswer('E08','anything')).toBeNull();
  });
});
