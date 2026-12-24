import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyScheduleWorkspace as classify} from './workspace-scope.js';
const one={id:'workspace-1',title:'One',path:'/profile/one',sessionIds:['actor','own-target']};
const two={id:'workspace-2',title:'Two',path:'/profile/two',sessionIds:['other-target']};
const registry={
  list:()=>[one,two],
  resolveByPath:async path=>{
    if(path==='/runtime/alias-two')return two;
    if(path==='/missing')throw Error('not available');
  },
};
const fresh=cwd=>({target:{kind:'new',create:cwd===undefined?{}:{cwd}},involvedSessionIds:['actor']});
test('new task scope uses canonical execution cwd, never the creating session',async()=>{
  assert.deepEqual(await classify(registry,fresh(one.path),'actor'),{scope:'current',id:one.id,title:one.title});
  assert.deepEqual(await classify(registry,fresh('/runtime/alias-two'),'actor'),{scope:'other',id:two.id,title:two.title});
  assert.deepEqual(await classify(registry,fresh('/runtime/unregistered'),'actor'),{scope:'unassigned'});
  assert.deepEqual(await classify(registry,fresh(),'actor'),{scope:'unassigned'});
  assert.deepEqual(await classify(registry,fresh('/missing'),'actor'),{scope:'unknown'});
});
test('reused task scope uses registered Session membership and a caller with no workspace can still see other scopes',async()=>{
  const task={target:{kind:'session',sessionId:'other-target'},involvedSessionIds:['actor']};
  assert.deepEqual(await classify(registry,task,'actor'),{scope:'other',id:two.id,title:two.title});
  assert.deepEqual(await classify(registry,{target:{kind:'session',sessionId:'unbound'}},'actor'),{scope:'unassigned'});
  assert.deepEqual(await classify(registry,fresh(one.path),'free-agent'),{scope:'other',id:one.id,title:one.title});
});
test('failed or ambiguous membership is unknown; absolute native root title stays private',async()=>{
  assert.deepEqual(await classify(null,fresh(),'actor'),{scope:'unknown'});
  assert.deepEqual(await classify({list:()=>[one,{...two,sessionIds:['actor']}]},fresh(),'actor'),{scope:'unknown'});
  const root={id:'w-root',title:'/mnt/root',path:'/mnt/root',sessionIds:[]};
  assert.deepEqual(await classify({list:()=>[root]},fresh(root.path),'free-agent'),{scope:'other',id:root.id});
});

import {targetLocation} from './workspace-scope.js';
const modernOne={id:'workspace-A',defaultEnvironmentId:'env-A',title:'A',sessionIds:['actorA']};
const modernTwo={id:'workspace-B',defaultEnvironmentId:'env-B',title:'B',sessionIds:['actorB']};
const modern={list:()=>[modernTwo,modernOne],environments:{mainDirectory:()=>'/edition/shared'},
  findByMainDirectory:async path=>path==='/edition/shared'?[modernTwo,modernOne]:[]};
test('new Host: native ID defines membership even with identical main directories',async()=>{
  const fresh=create=>({target:{kind:'new',create}});
  assert.deepEqual(await classify(modern,fresh({workspaceId:modernOne.id}),'actorA'),{scope:'current',id:modernOne.id,title:'A'});
  assert.deepEqual(await classify(modern,fresh({workspaceId:modernTwo.id}),'actorA'),{scope:'other',id:modernTwo.id,title:'B'});
  assert.deepEqual(await classify(modern,fresh({cwd:'/edition/shared'}),'actorA'),{scope:'unassigned'});
  assert.deepEqual(await classify(modern,fresh({workspaceId:'missing'}),'actorA'),{scope:'unknown'});
  assert.deepEqual(await classify(modern,fresh({workspaceId:modernOne.id,cwd:'/edition/shared'}),'actorA'),{scope:'unknown'});
});
test('new Host: duplicate main preserves source identity and never guesses the first registration',async()=>{
  for(const explicit of [true,false])
    assert.deepEqual(await targetLocation(modern,'actorA','/edition/shared',explicit),{workspaceId:modernOne.id});
  await assert.rejects(targetLocation(modern,'unassigned','/edition/shared',true),/Multiple workspaces/);
  assert.deepEqual(await targetLocation(modern,'unassigned','/edition/shared',false),{cwd:'/edition/shared'});
  assert.deepEqual(await targetLocation(modern,'actorA','/unregistered',true),{cwd:'/unregistered'});
  await assert.rejects(targetLocation(modern,'actorA','/unexpected',false),/differs/);
});
test('new Host: a single explicit directory retains its unique registered workspace; optional legacy APIs unchanged',async()=>{
  const single={...modern,findByMainDirectory:async()=>[modernTwo]};
  assert.deepEqual(await targetLocation(single,'unassigned','/edition/shared',true),{workspaceId:modernTwo.id});
  assert.deepEqual(await targetLocation(registry,'actor',one.path,false),{cwd:one.path});
  assert.deepEqual(await targetLocation(registry,'actor',undefined,false),{});
});
