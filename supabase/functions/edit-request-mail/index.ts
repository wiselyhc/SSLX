import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'POST required'},405);
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 const adminEmail=(Deno.env.get('ADMIN_EMAIL')||'').trim().toLowerCase(),resendKey=Deno.env.get('RESEND_API_KEY');
 if(!url||!anon||!service)return json({error:'Server configuration is incomplete'},500);
 const authorization=req.headers.get('Authorization')||'';
 if(!authorization.startsWith('Bearer '))return json({error:'Sign in required'},401);
 const token=authorization.slice(7);
 const authClient=createClient(url,anon,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:{user},error:userError}=await authClient.auth.getUser(token);
 if(userError||!user)return json({error:'Invalid session'},401);
 let payload:Record<string,unknown>;
 try{payload=await req.json()}catch{return json({error:'Invalid JSON'},400)}
 const serviceClient=createClient(url,service,{auth:{persistSession:false}});
 const sendEmail=async(to:string,subject:string,html:string)=>{
  if(!resendKey)return {sent:false,reason:'Email provider is not configured'};
  try{
   const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${resendKey}`,'Content-Type':'application/json'},body:JSON.stringify({from:Deno.env.get('EMAIL_FROM')||'South Sudan Archive <onboarding@resend.dev>',to:[to],subject,html})});
   if(!response.ok)return {sent:false,reason:`Email provider returned ${response.status}`};
   return {sent:true};
  }catch{return {sent:false,reason:'Email provider request failed'}}
 };
 const action=payload.action;
 if(action==='notify_admin'&&!adminEmail)return json({error:'ADMIN_EMAIL is not configured'},503);
 if(action==='notify_admin'||action==='notify_submitter'){
  const id=String(payload.request_id||'');if(!/^[0-9a-f-]{36}$/i.test(id))return json({error:'Invalid request id'},400);
  const {data:request,error}=await serviceClient.from('edit_requests').select('id,user_id,article_title,proposed_correction,reason_and_sources,status,admin_notified_at').eq('id',id).maybeSingle();
  if(error||!request)return json({error:'Request not found'},404);
  const isAdmin=Boolean(adminEmail&&user.email?.toLowerCase()===adminEmail);
  if(action==='notify_admin'&&request.user_id!==user.id)return json({error:'Not allowed'},403);
  if(action==='notify_submitter'&&!isAdmin)return json({error:'Admin access required'},403);
  if(action==='notify_admin'){
   if(!resendKey)return json({sent:false,configured:false,message:'Email provider is not configured'});
   if(request.admin_notified_at)return json({sent:false,configured:Boolean(resendKey),message:'Admin notification already attempted'});
   const {data:claimed,error:claimError}=await serviceClient.from('edit_requests').update({admin_notified_at:new Date().toISOString()}).eq('id',id).is('admin_notified_at',null).select('id').maybeSingle();
   if(claimError)return json({error:'Could not queue notification'},500);if(!claimed)return json({sent:false,configured:Boolean(resendKey),message:'Admin notification already attempted'});
  }
  const target=action==='notify_admin'?adminEmail:user.email;
  if(!target)return json({sent:false,configured:false});
  const subject=action==='notify_admin'?`Edit suggestion awaiting review: ${request.article_title}`:`Your edit request was ${request.status}: ${request.article_title}`;
  const safe=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
  const html=`<h2>South Sudan Historical Archive</h2><p>${action==='notify_admin'?'A reader submitted an edit suggestion. Review it in the authenticated account moderation queue.':'Your correction request status has changed.'}</p><p><strong>${safe(request.article_title)}</strong></p><p>${safe(request.proposed_correction).replace(/\n/g,'<br>')}</p><p>${safe(request.reason_and_sources).replace(/\n/g,'<br>')}</p><p>Status: ${safe(request.status)}</p>`;
  const sent=await sendEmail(target,subject,html);if(action==='notify_admin'&&!sent.sent)await serviceClient.from('edit_requests').update({admin_notified_at:null}).eq('id',id);return json({sent:sent.sent,configured:Boolean(resendKey),...(sent.reason?{message:sent.reason}:{})});
 }
 if(action==='admin_list'){
  if(!adminEmail||user.email?.toLowerCase()!==adminEmail)return json({error:'Admin access required'},403);
  const status=String(payload.status||'pending');if(!['pending','all','approved','rejected'].includes(status))return json({error:'Invalid review filter'},400);
  let query=serviceClient.from('edit_requests').select('id,user_id,article_id,article_title,proposed_correction,reason_and_sources,status,admin_note,created_at');if(status!=='all')query=query.eq('status',status);
  const {data,error}=await query.order('created_at',{ascending:status==='pending'}).limit(200);
  if(error)return json({error:'Could not load requests'},500);return json({requests:data||[]});
 }
 if(action==='admin_review'){
  if(!adminEmail||user.email?.toLowerCase()!==adminEmail)return json({error:'Admin access required'},403);
  const id=String(payload.request_id||''),status=payload.status,note=String(payload.admin_note||'').slice(0,2000);
  if(!/^[0-9a-f-]{36}$/i.test(id)||!['approved','rejected'].includes(String(status)))return json({error:'Invalid moderation action'},400);
  const {data:request,error}=await serviceClient.from('edit_requests').update({status,admin_note:note,reviewed_at:new Date().toISOString()}).eq('id',id).eq('status','pending').select('id,user_id,article_title,proposed_correction,reason_and_sources,status').maybeSingle();
  if(error)return json({error:'Could not review request'},500);if(!request)return json({error:'Request no longer pending'},409);
  const {data:{user:submitter}}=await serviceClient.auth.admin.getUserById(request.user_id);
  const sent=submitter?.email?await sendEmail(submitter.email,`Your edit request was ${status}: ${request.article_title}`,`<h2>South Sudan Historical Archive</h2><p>Your edit request for <strong>${request.article_title.replace(/[&<>]/g,'')}</strong> was ${status}.</p><p>${note.replace(/[&<>]/g,'')}</p>`):{sent:false,reason:'Submitter email unavailable'};
  return json({ok:true,emailSent:sent.sent,emailConfigured:Boolean(resendKey)});
 }
 return json({error:'Unknown action'},400);
});
