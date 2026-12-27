import { NextRequest, NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
const COOKIE = '__Host-signal-access';
const base = 'https://supabase.signal.mjhcompanies.us';
const origin = 'https://signal.mjhcompanies.us';
function response(body: unknown, status = 200) {
  return NextResponse.json(body, {status, headers:{'Cache-Control':'no-store'}});
}
function config() { return process.env.SIGNAL_SUPABASE_ANON_KEY?.trim(); }
function headers(key: string, token?: string) {
  return {'apikey':key,'Authorization':'Bearer '+(token||key),'Content-Type':'application/json'};
}
async function request(path: string, key: string, token?: string, init?: RequestInit) {
  return fetch(base+path,{...init,headers:{...headers(key,token),...init?.headers},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
}
function clear(r: NextResponse) {r.cookies.set(COOKIE,'',{httpOnly:true,secure:true,sameSite:'strict',path:'/',maxAge:0});return r;}
export async function POST(req: NextRequest) {
  const from=req.headers.get('origin');
  if(from!==origin && !(process.env.NODE_ENV!=='production'&&from===req.nextUrl.origin)) return response({error:'Origin not allowed'},403);
  const key=config(); if(!key)return response({error:'Dashboard authentication is not configured.'},503);
  try {
    const d=await req.json();
    if(d.action==='signout'){
      const token=req.cookies.get(COOKIE)?.value;
      if(token) await request('/auth/v1/logout?scope=local',key,token,{method:'POST'}).catch(()=>null);
      return clear(response({ok:true}));
    }
    if(d.action!=='signin'||typeof d.email!=='string'||typeof d.password!=='string'||d.email.length>320||d.password.length>1024)return response({error:'Invalid login request'},400);
    const auth=await request('/auth/v1/token?grant_type=password',key,undefined,{method:'POST',body:JSON.stringify({email:d.email.trim(),password:d.password})});
    if(!auth.ok)return response({error:auth.status===429?'Too many sign-in attempts. Try again later.':'Unable to sign in. Check your credentials.'},auth.status===429?429:401);
    const j=await auth.json();
    if(typeof j.access_token!=='string'||!Number.isFinite(j.expires_in))return response({error:'Invalid authentication response'},502);
    const r=response({ok:true});
    r.cookies.set(COOKIE,j.access_token,{httpOnly:true,secure:true,sameSite:'strict',path:'/',maxAge:Math.max(0,Math.min(3600,j.expires_in))});
    return r;
  } catch {return response({error:'Authentication service unavailable.'},503);}
}
const collections = {
  signals:{table:'signal_market_signals',fields:'id,business_id,category,title,summary,source_name,source_url,observed_at',order:'observed_at.desc'},
  leads:{table:'signal_business_leads',fields:'id,business_id,company_name,website,business_email,business_phone,source_name,source_url,qualification_score,state,observed_at',order:'observed_at.desc'},
  proposals:{table:'signal_campaign_proposals',fields:'id,business_id,platform,title,budget_cents,currency,state,created_at',order:'created_at.desc'},
  jobs:{table:'signal_job_runs',fields:'id,business_id,workflow_name,state,started_at,finished_at,records_processed',order:'started_at.desc'},
  integrations:{table:'signal_integrations',fields:'id,business_id,provider,state,last_checked_at,status_message',order:'provider.asc'}
} as const;
export async function GET(req: NextRequest) {
  const key=config(); if(!key)return response({error:'Dashboard authentication is not configured.'},503);
  const token=req.cookies.get(COOKIE)?.value;if(!token)return response({error:'Sign in required'},401);
  try{
    const userResult=await request('/auth/v1/user',key,token);
    if(userResult.status===401||userResult.status===403)return clear(response({error:'Session expired'},401));
    if(!userResult.ok)return response({error:'Authentication service unavailable'},502);
    const user=await userResult.json();
    const ws=await request('/rest/v1/signal_businesses?select=id,slug,name&order=name.asc',key,token);
    if(!ws.ok)return response({error:'Workspace registry unavailable'},502);
    const workspaces=await ws.json() as {id:string;slug:string;name:string}[];
    const workspace=req.nextUrl.searchParams.get('workspace')||'all';
    const selected=workspaces.find(w=>w.slug===workspace);
    if(workspace!=='all'&&!selected)return response({error:'Workspace not authorized'},403);
    if(!workspaces.length)return response({email:user.email,workspaces,collections:{},membershipRequired:true});
    const entries=await Promise.all(Object.entries(collections).map(async ([name,def])=>{
      const q=new URLSearchParams({select:def.fields,order:def.order,limit:'50'});
      if(selected)q.set('business_id','eq.'+selected.id);
      const r=await request('/rest/v1/'+def.table+'?'+q.toString(),key,token,{headers:{Prefer:'count=exact'}});
      if(!r.ok)throw new Error('Collection unavailable');
      const data=await r.json();
      const total=r.headers.get('content-range')?.split('/').pop();
      return [name,{rows:data,total:total&&/^\d+$/.test(total)?Number(total):null}];
    }));
    return response({email:user.email,workspaces,collections:Object.fromEntries(entries),membershipRequired:false});
  }catch{return response({error:'Unable to load SIGNAL data. Try again.'},502);}
}
