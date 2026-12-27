import { NextRequest, NextResponse } from 'next/server';
import { createPublicKey, verify } from 'node:crypto';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const issuer='https://team-workspace.cloudflareaccess.com';
const audience='ad41177f71993eedbe5c15cd325c141900225c05632941bd33108a079db48311';
const base='https://supabase.signal.mjhcompanies.us';
const allowlisted=['ale-housing','cbrs','claims-master','commandhq','feathers','genesis','hhsn','interior-building','level-up','mjh','property-damage','skilled-trades-success','skilled-trades-workforce','supply-circuit'];
function response(body:unknown,status=200){return NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});}
async function identity(req:NextRequest){
  const token=req.headers.get('cf-access-jwt-assertion');
  if(!token||token.length>12000)return null;
  try{
    const parts=token.split('.');if(parts.length!==3)return null;
    const head=JSON.parse(Buffer.from(parts[0],'base64url').toString());
    if(head.alg!=='RS256'||typeof head.kid!=='string')return null;
    const r=await fetch(issuer+'/cdn-cgi/access/certs',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!r.ok)return null;
    const jwks=await r.json();
    const jwk=(jwks.keys||[]).find((k:{kid:string;kty:string})=>k.kid===head.kid&&k.kty==='RSA');
    if(!jwk)return null;
    const pub=createPublicKey({key:jwk,format:'jwk'});
    if(!verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),pub,Buffer.from(parts[2],'base64url')))return null;
    const p=JSON.parse(Buffer.from(parts[1],'base64url').toString());
    const now=Math.floor(Date.now()/1000);
    if(p.iss!==issuer||!Array.isArray(p.aud)||!p.aud.includes(audience)||typeof p.exp!=='number'||p.exp<=now||typeof p.iat!=='number'||p.iat>now+60||(typeof p.nbf==='number'&&p.nbf>now+60)||typeof p.email!=='string'||typeof p.sub!=='string'||!p.sub)return null;
    return p.email.trim().toLowerCase() as string;
  }catch{return null;}
}
async function request(path:string,key:string,extra:Record<string,string>={}){
  return fetch(base+path,{method:'GET',headers:{apikey:process.env.SIGNAL_SUPABASE_ANON_KEY!,Authorization:'Bearer '+key,...extra},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
}
const collections = {
  signals:{table:'signal_market_signals',fields:'id,business_id,category,title,summary,source_name,source_url,observed_at',order:'observed_at.desc'},
  leads:{table:'signal_business_leads',fields:'id,business_id,company_name,website,business_email,business_phone,source_name,source_url,qualification_score,state,observed_at',order:'observed_at.desc'},
  proposals:{table:'signal_campaign_proposals',fields:'id,business_id,platform,title,budget_cents,currency,state,created_at',order:'created_at.desc'},
  jobs:{table:'signal_job_runs',fields:'id,business_id,workflow_name,state,started_at,finished_at,records_processed',order:'started_at.desc'},
  integrations:{table:'signal_integrations',fields:'id,business_id,provider,state,last_checked_at,status_message',order:'provider.asc'}
} as const;

export async function GET(req:NextRequest){
  const email=await identity(req);
  if(!email)return response({error:'Cloudflare Access email-code session required.'},401);
  const owner=process.env.SIGNAL_DASHBOARD_OWNER_EMAIL?.trim().toLowerCase();
  if(!owner||email!==owner)return response({error:'Access not authorized.'},403);
  const key=process.env.SIGNAL_SUPABASE_BACKEND_KEY?.trim();
  if(!key||!process.env.SIGNAL_SUPABASE_ANON_KEY)return response({error:'Dashboard data connection is not configured.'},503);
  try{
    const q=new URLSearchParams({select:'id,slug,name',order:'name.asc',slug:'in.('+allowlisted.join(',')+')'});
    const ws=await request('/rest/v1/signal_businesses?'+q.toString(),key);
    if(!ws.ok)return response({error:'Workspace registry unavailable'},502);
    const workspaces=await ws.json() as {id:string;slug:string;name:string}[];
    const workspace=req.nextUrl.searchParams.get('workspace')||'all';
    const selected=workspaces.find(w=>w.slug===workspace);
    if(workspace!=='all'&&!selected)return response({error:'Workspace not authorized'},403);
    if(!workspaces.length)return response({email,workspaces,collections:{},membershipRequired:true});
    const ids=selected?[selected.id]:workspaces.map(w=>w.id);
    if(ids.some(id=>!/^[0-9a-f-]{36}$/i.test(id)))return response({error:'Invalid workspace registry'},502);
    const entries=await Promise.all(Object.entries(collections).map(async ([name,def])=>{
      const p=new URLSearchParams({select:def.fields,order:def.order,limit:'50',business_id:'in.('+ids.join(',')+')'});
      const r=await request('/rest/v1/'+def.table+'?'+p.toString(),key,{Prefer:'count=exact'});
      if(!r.ok)throw Error('Collection unavailable');
      const rows=await r.json();const total=r.headers.get('content-range')?.split('/').pop();
      return [name,{rows,total:total&&/^\d+$/.test(total)?Number(total):null}];
    }));
    return response({email,workspaces,collections:Object.fromEntries(entries),membershipRequired:false});
  }catch{return response({error:'Unable to load SIGNAL data. Try again.'},502);}
}
