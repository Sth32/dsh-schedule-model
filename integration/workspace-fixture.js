import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const exec=agent=>({agent,signal:new AbortController().signal});
const base={prompt:'workspace identity check',model:'ds',thinking:'低',intervalMinutes:60,sessionMode:'fresh_each_run'};

export async function verifyStrictDelivery(ctx,log,agent){
  const creator=ctx.tools.get('schedule_create_with_model'), query=ctx.tools.get('schedule_view_model');
  const actor=exec(agent), task=JSON.parse(await creator.execute({...base,title:'Strict probe',prompt:'workspace-reservation-sentinel'},actor));
  const file=join(process.env.DSH_HOME,'profiles','web','schedule-model-overrides',task.id+'.json');
  const saved=await readFile(file); await writeFile(file,'{');
  await assert.rejects(ctx.schedule.run({id:task.id}),/blocked \(override_unreadable\)/);
  const state=JSON.parse(await query.execute({identifier:task.id},actor));
  assert.equal(state.pending?.status,'reserved');assert.equal(state.lastSkipped?.status,'blocked_before_delivery');
  assert.equal((await ctx.schedule.history({id:task.id,limit:1})).records.length,0);
  const sent=async()=>(await readFile(process.env.DSH_E2E_LOG,'utf8')).trim().split('\n').map(JSON.parse).filter(x=>x.event==='strict_probe_request');
  assert.equal((await sent()).length,0);
  let bad=JSON.parse(saved);bad.selection.provider='provider-that-does-not-exist';
  await writeFile(file,JSON.stringify(bad));
  await assert.rejects(ctx.schedule.run({id:task.id}),/blocked \(route_unavailable\)/);
  assert.equal((await sent()).length,0);
  await writeFile(file,saved);
  const run=await ctx.schedule.run({id:task.id});
  assert.equal(run.lastDelivery.targetSessionId,state.pending.targetSessionId);
  for(let i=0;i<30&&!(await sent()).length;i++)await new Promise(r=>setTimeout(r,100));
  assert.deepEqual((await sent()).map(x=>x.value),[{provider:'deepseek-test',model:'alpha',effort:'low'}]);
  await ctx.schedule.edit({id:task.id,action:'delete'},agent.session.id);
  log('strict_blocked_and_resumed',{corruptRequests:0,unavailableRequests:0,resumedRequests:1,sameReservation:true});
}

export async function verifyModernWorkspaceIds(ctx,log,first,grouped,unassigned){
  const registry=ctx.workspaceRegistry;
  const main=registry.environments.mainDirectory(first.defaultEnvironmentId);
  const secondPath=join(process.env.DSH_HOME,'other-original-root');
  await mkdir(secondPath,{recursive:true});
  const second=await registry.create(secondPath,'Second shared main');
  await registry.environments.setResources(second.defaultEnvironmentId,[{kind:'dir',path:main},{kind:'dir',path:secondPath}]);
  const creator=ctx.tools.get('schedule_create_with_model');
  assert.equal((await registry.findByMainDirectory(main)).length,2);
  const before=(await ctx.schedule.list()).total;
  await assert.rejects(creator.execute({...base,title:'Ambiguous',cwd:main},exec(unassigned)),/Multiple workspaces/);
  assert.equal((await ctx.schedule.list()).total,before);
  const result=JSON.parse(await creator.execute({...base,title:'Exact shared-main workspace'},exec(grouped)));
  const row=await ctx.schedule.view({id:result.id});
  assert.equal(row.target.create.workspaceId,first.id);assert.equal(row.target.create.cwd,undefined);
  const delivered=await ctx.schedule.run({id:row.id}), id=delivered.lastDelivery.targetSessionId;
  assert.ok(first.sessionIds.includes(id));assert.ok(!second.sessionIds.includes(id));
  await ctx.schedule.edit({id:row.id,action:'delete'},grouped.session.id);
  await registry.environments.setResources(second.defaultEnvironmentId,[{kind:'dir',path:secondPath}]);
  log('multi_workspace_ids',{matchedExactId:true,siblingNotChosen:true,ambiguousCreates:0});
}
