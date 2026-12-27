import 'server-only'
export type SeoOperation = 'organic' | 'rankedKeywords' | 'competitors'
const endpoints: Record<SeoOperation,string> = {
 organic: '/v3/serp/google/organic/live/advanced',
 rankedKeywords: '/v3/dataforseo_labs/google/ranked_keywords/live',
 competitors: '/v3/dataforseo_labs/google/competitors_domain/live'
}
export async function queryDataForSeo(operation: SeoOperation, target: string, location_code = 2840) {
 const login = process.env.DATAFORSEO_LOGIN
 const password = process.env.DATAFORSEO_PASSWORD
 if (!login || !password) throw new Error('DataForSEO credentials not configured')
 const task = operation === 'organic' ? {keyword:target,location_code,language_code:'en',depth:10} : {target,location_code,language_code:'en',limit:20}
 const response = await fetch('https://api.dataforseo.com'+endpoints[operation],{
 method:'POST',headers:{Authorization:'Basic '+Buffer.from(login+':'+password).toString('base64'),'Content-Type':'application/json'},
 body:JSON.stringify([task]),cache:'no-store',signal:AbortSignal.timeout(30000)
 })
 if(!response.ok) throw new Error('DataForSEO HTTP '+response.status)
 const data = await response.json()
 if(data.status_code !== 20000 || data.tasks?.[0]?.status_code !== 20000) throw new Error('DataForSEO task failed')
 return {cost:data.cost, result:data.tasks[0].result}
}
