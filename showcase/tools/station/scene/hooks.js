// Cross-lane hook registry. Owners register inside their builder closure with
// hooks.set('<name>',{verb(t0,...){...}}); rebuilds overwrite the entry. Every
// envelope is computed in the owner's per-frame tick from u=t-t0, and
// t0===NEVER yields the final state at once (pause and reduced motion).
export const NEVER=-1e9;
const table=new Map();
export const hooks={set:(name,api)=>void table.set(name,api),call:(name,verb,...a)=>table.get(name)?.[verb]?.(...a)};
