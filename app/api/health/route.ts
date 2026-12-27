export const dynamic='force-dynamic';
export async function GET(){return Response.json({status:'ok',dataforseoConfigured:Boolean(process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD)})}
