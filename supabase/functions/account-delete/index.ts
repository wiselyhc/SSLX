import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});

Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'POST required'},405);
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!anon||!service)return json({error:'Account deletion is temporarily unavailable'},503);
 const authorization=req.headers.get('Authorization')||'';
 if(!authorization.startsWith('Bearer '))return json({error:'Sign in required'},401);
 const token=authorization.slice(7);
 const userClient=createClient(url,anon,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:{user},error:userError}=await userClient.auth.getUser(token);
 if(userError||!user)return json({error:'Your session could not be verified'},401);
 const serviceClient=createClient(url,service,{auth:{persistSession:false}});
 const {error}=await serviceClient.auth.admin.deleteUser(user.id);
 if(error)return json({error:'Your account could not be deleted. Please try again later.'},500);
 return json({ok:true});
});
