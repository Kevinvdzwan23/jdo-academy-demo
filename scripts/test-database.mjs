import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
export const accounts={beheerder:'4c85ad78-ad06-420e-9f94-40ea08406805',agent:'45ffd7b4-5553-4856-9998-576cf3f1fa51',guest:'d10cddcc-fc11-4be7-92bd-c8d243c97954'};
export async function fixture(directory) {
 const db=new PGlite(directory);
 const installed=(await db.query("select to_regclass('jdo.config') present")).rows[0].present;
 if(!installed){
  await db.exec('create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key,email text unique);');
  for(const f of ['01-schema','02-seed'])await db.exec(await readFile(new URL('../supabase/'+f+'.sql',import.meta.url),'utf8'));
  for(const [role,id] of Object.entries(accounts)){await db.query('insert into auth.users values($1,$2)',[id,role+'@example.org']);if(role!=='guest')await db.query('insert into jdo.staff values($1,$2,$3)',[id,role,'Test '+role]);}
 }
 async function handle(path,headers,body){
  if(path.startsWith('/auth/v1/token')){const role=body.email?.split('@')[0];return accounts[role]&&body.password==='fixture'?Response.json({access_token:'fixture-'+role,expires_in:3600,user:{id:accounts[role]}}):Response.json({}, {status:401});}
  if(path==='/auth/v1/user'){const role=headers.get('authorization')?.replace('Bearer fixture-','');return accounts[role]?Response.json({id:accounts[role]}):Response.json({}, {status:401});}
  if(path.startsWith('/auth/v1/logout'))return Response.json({});
  if(!path.startsWith('/rest/v1/rpc/jdo_')||headers.get('apikey')!=='fixture-service')return Response.json({},{status:403});
  const fn=path.split('/').at(-1);const params=Object.keys(body);
  if(!/^jdo_[a-z_]+$/.test(fn)||params.some(p=>!/^p_[a-z_]+$/.test(p)))throw Error('Ongeldige test-RPC');
  const sql='select public.'+fn+'('+params.map((p,i)=>p+' => $'+(i+1)).join(',')+') value';
  const args=params.map(p=>typeof body[p]==='object'&&body[p]!==null?JSON.stringify(body[p]):body[p]);
  try{return Response.json((await db.query(sql,args)).rows[0].value);}catch(e){console.error('Postgres-test',fn,e.message);return Response.json({},{status:500});}
 }
 const server=createServer(async(req,res)=>{try{
   const chunks=[];for await(const c of req)chunks.push(c);
   const raw=Buffer.concat(chunks).toString(),response=await handle(req.url,new Headers(req.headers),raw?JSON.parse(raw):{});
   res.writeHead(response.status,{'Content-Type':'application/json'});res.end(await response.text());
 }catch{res.writeHead(500);res.end('{}');}});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 return {db,url:'http://127.0.0.1:'+server.address().port,close:async()=>{await new Promise(ok=>server.close(ok));await db.close();}};
}
export const sandboxEnv=url=>({SUPABASE_URL:url,SUPABASE_SECRET_KEY:'fixture-service',SUPABASE_PUBLISHABLE_KEY:'fixture-public',OPENAI_API_KEY:'',OPENAI_DAILY_LIMIT:'0',APP_ORIGIN:'http://127.0.0.1:3000'});

