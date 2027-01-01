// In-session progress that outlives a street rebuild (a walk and overview switch rebuilds the street).
// Plain module variables: nothing is stored, and a page load starts empty.
export const session={found:new Set(),tip:-1,held:null,fast:false};
export function resetSession(){session.found.clear();session.tip=-1;session.held=null;session.fast=false;}
