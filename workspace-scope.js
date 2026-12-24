// Workspace is descriptive only. It never confers or widens authorization.
// Resolve the current execution destination, not where a task was authored.
// Since DSH 0.4, a bare cwd denotes an ungrouped destination. Membership is
// independent of directory; duplicate main directories and titles are valid.
export const usesWorkspaceIds=registry=>typeof registry?.environments?.mainDirectory==='function';
export const mainDirectoryOf=(registry,workspace)=>usesWorkspaceIds(registry)
  ?registry.environments.mainDirectory(workspace.defaultEnvironmentId):workspace.path;

export async function targetLocation(registry,actorId,cwd,explicit){
  if(!usesWorkspaceIds(registry))return cwd===undefined?{}:{cwd};
  const owners=registry.list().filter(row=>row.sessionIds.includes(actorId));
  if(owners.length>1)throw Error('Ambiguous source workspace; no task was created.');
  if(!explicit&&!owners.length)return cwd===undefined?{}:{cwd};
  if(cwd===undefined)throw Error('Cannot verify source working directory; no task was created.');
  const matches=await registry.findByMainDirectory(cwd);
  if(owners.length&&matches.some(row=>row.id===owners[0].id))return {workspaceId:owners[0].id};
  if(!explicit)throw Error('Source working directory differs from its workspace; specify a directory. No task was created.');
  if(matches.length>1)throw Error('Multiple workspaces use this directory; choose the intended workspace. No task was created.');
  return matches.length?{workspaceId:matches[0].id}:{cwd};
}

export async function classifyScheduleWorkspace(registry,task,actorId){
  if(!registry)return {scope:'unknown'};
  try{
    const workspaces=registry.list();
    const belongs=id=>typeof id==='string'?workspaces.filter(row=>row.sessionIds.includes(id)):[];
    const actors=belongs(actorId);
    if(actors.length>1)return {scope:'unknown'};
    const target=task?.target;
    let workspace;
    if(target?.kind==='session'){
      if(typeof target.sessionId!=='string'||!target.sessionId)return {scope:'unknown'};
      const matches=belongs(target.sessionId);
      if(matches.length>1)return {scope:'unknown'};
      workspace=matches[0];
    }else if(target?.kind==='new'||target?.kind==='new_once'){
      if(usesWorkspaceIds(registry)){
        const {workspaceId,cwd}=target.create??{};
        if(workspaceId!==undefined){
          if(typeof workspaceId!=='string'||!workspaceId||cwd!==undefined)return {scope:'unknown'};
          workspace=workspaces.find(row=>row.id===workspaceId);
          if(!workspace)return {scope:'unknown'};
        }else if(cwd!==undefined&&(typeof cwd!=='string'||!cwd))return {scope:'unknown'};
      }else if(target.create?.cwd!==undefined){
        if(typeof target.create.cwd!=='string'||!target.create.cwd)return {scope:'unknown'};
        workspace=workspaces.find(row=>row.path===target.create.cwd)??await registry.resolveByPath(target.create.cwd);
      }
    }else return {scope:'unknown'};
    if(!workspace)return {scope:'unassigned'};
    // Some directory roots have the absolute path as the native fallback title.
    // Avoid emitting a raw path; the stable Workspace ID is sufficient to
    // distinguish these or two otherwise identically titled workspaces.
    const title=typeof workspace.title==='string'&&workspace.title!==mainDirectoryOf(registry,workspace)
      ?workspace.title.replace(/[\p{Cc}\p{Cf}]/gu,' ').slice(0,120):null;
    return {scope:workspace.id===actors[0]?.id?'current':'other',id:workspace.id,...(title?{title}:{})};
  }catch{return {scope:'unknown'};}
}
