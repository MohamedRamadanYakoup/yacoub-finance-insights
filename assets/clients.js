/* =====================================================================
   Finance Insights — Client Finder (dashboard views)
   Prospects and outreach drafts are prepared by the daily agent
   (agents/client-finder/PLAYBOOK.md). You review, edit and send with one click.
   Tables: agents/client-finder/schema.sql
   ===================================================================== */
const CL = {loaded:false, loading:null, error:'', prospects:[], outreach:[], signals:[], runs:[], replies:[], profile:{}};
const CL_STATUS = {new:'To review',contacted:'Contacted',replied:'Replied',call_booked:'Call booked',won:'Won',lost:'Lost',skipped:'Skipped'};
const CL_CH = {email:'✉ Email',linkedin_connect:'in Connect note',linkedin_message:'in Message'};
let clFilter = 'new', clQuery = '', clSel = new Set();
function clSelToggle(id, on){ on ? clSel.add(id) : clSel.delete(id); clSelBar(); }
function clSelClear(){ clSel.clear(); route() }
const clSelRows = () => [...clSel].map(clO).filter(Boolean);
function clSelBar(){
  const el = document.getElementById('clSelBar'); if(!el) return;
  const rows = clSelRows(), mail = rows.filter(o=>o.channel==='email'), li = rows.filter(o=>o.channel!=='email');
  el.innerHTML = !rows.length ? '' :
    `<div class="selbar"><b>${rows.length} selected</b>
      ${mail.length?`<button class="abtn sm gold" onclick="clApproveSelected()">✓ Approve &amp; send ${mail.length} email${mail.length===1?'':'s'}</button>`:''}
      ${li.length?`<button class="abtn sm" onclick="clSentSelected()">Mark ${li.length} LinkedIn as sent</button>`:''}
      <button class="abtn sm danger" onclick="clSkipSelected()">Skip ${rows.length}</button>
      <button class="abtn sm" onclick="clSelClear()">Clear</button></div>`;
}
async function clApproveSelected(){
  const mail = clSelRows().filter(o=>o.channel==='email' && ['draft','failed'].includes(o.status));
  if(!mail.length) return toast('No email drafts selected');
  if(!confirm(`Send ${mail.length} email${mail.length===1?'':'s'} from your Outlook mailbox now?`)) return;
  const t = now().toISOString();
  await clDo(async()=>{
    for(const o of mail){ await clUpd('outreach',o.id,{status:'approved',approved_at:t,error:null}); o.status='approved' }
  }, `Approved ${mail.length}`);
  clSel.clear(); clSendApproved();
}
function clSentSelected(){
  const rows = clSelRows().filter(o=>o.channel!=='email' && ['draft','failed'].includes(o.status));
  const t = now().toISOString();
  clDo(async()=>{
    for(const o of rows){ await clUpd('outreach',o.id,{status:'sent',sent_at:t});
      const p = clP(o.prospect_id);
      if(p && ['new','skipped'].includes(p.status)){
        await clUpd('prospects',p.id,{status:'contacted',last_contact_at:t,updated_at:t}); p.status='contacted' }
      o.status='sent'; o.sent_at=t }
    clSel.clear();
  }, `${rows.length} marked as sent`);
}
function clSkipSelected(){
  const rows = clSelRows();
  clDo(async()=>{ for(const o of rows){ await clUpd('outreach',o.id,{status:'skipped'}); o.status='skipped' } clSel.clear() },
    `${rows.length} skipped`);
}

const PROFILE_FIELDS = [
  ['name','Your name'],['brand','Brand'],['title','Title'],['email','Email you send from'],
  ['website','Website'],['booking_link','Booking link (Health Check)'],['linkedin','LinkedIn profile'],
  ['mailing_address','Mailing address (required in US commercial email)'],
  ['offer','What you offer',1],['entry_offer','Entry offer',1],['plans','Plans & prices',1],
  ['proof','Proof & results (real numbers only)',1],['quality','How you keep the service high quality (used in emails; real practices only)',1],['quote','Client quote (real words only)',1],
  ['background','Your background',1],['regions','Regions',1],
  ['icp','Ideal client (who the agent hunts)',1],['avoid','Never contact',1],
  ['tone','Tone of voice',1],['signature','Email signature',1]
];

async function clLoad(force){
  if(!CLOUD){ CL.loaded = true; CL.error = 'local'; return }
  if(CL.loading) return CL.loading;
  if(CL.loaded && !force) return;
  CL.loading = (async()=>{
    try{
      const q = t => sb.from(t);
      const [p,o,s,r,pr,re] = await Promise.all([
        q('prospects').select('*').order('fit_score',{ascending:false}).limit(1000),
        q('outreach').select('*').order('step').limit(3000),
        q('market_signals').select('*').order('created_at',{ascending:false}).limit(200),
        q('agent_runs').select('*').order('at',{ascending:false}).limit(10),
        q('agent_profile').select('data').eq('id',1).maybeSingle(),
        q('reply_events').select('*').order('received_at',{ascending:false}).limit(500)
      ]);
      const err = [p,o,s,r,pr,re].find(x=>x.error);
      if(err) throw err.error;
      Object.assign(CL,{prospects:p.data,outreach:o.data,signals:s.data,runs:r.data,
        profile:pr.data?.data||{},replies:re.data||[],error:''});
    }catch(e){ CL.error = /relation|does not exist|schema cache/i.test(e.message||'') ? 'setup' : (e.message||'Could not load') }
    CL.loaded = true; CL.loading = null;
  })();
  return CL.loading;
}
/* views are synchronous; load once, then re-render */
function clEnsure(){ if(!CL.loaded){ clLoad().then(()=>route()); return false } return true }
function clRefresh(){ CL.loaded = false; return clLoad(true).then(()=>route()) }

const clDrafts = pid => CL.outreach.filter(o=>o.prospect_id===pid && ['draft','approved','failed'].includes(o.status));
const clSent = pid => CL.outreach.filter(o=>o.prospect_id===pid && o.status==='sent');
/* latest inbound reply for a prospect (reply_events is written by the reply watcher) */
const clReplyOf = pid => CL.replies.find(r=>r.prospect_id===pid);
function clReplyHTML(p){
  const r = clReplyOf(p.id); if(!r) return '';
  const when = r.received_at ? fmtDT(r.received_at) : '';
  return `<div style="margin-top:10px;border-left:3px solid #8fe0d0;background:rgba(143,224,208,.10);border-radius:0 10px 10px 0;padding:9px 12px">
    <div style="font-size:12px;color:#8fe0d0;font-weight:800;letter-spacing:.04em">REPLIED${when?' · '+when:''}</div>
    ${r.subject?`<div style="font-size:13px;font-weight:600;margin-top:3px">${esc(r.subject)}</div>`:''}
    <div style="font-size:13px;color:#cfe0de;margin-top:3px">${esc((r.snippet||'').slice(0,300))}</div>
    <a href="https://outlook.office.com/mail/0/inbox?q=${encodeURIComponent(r.from_email||'')}" target="_blank" rel="noopener" style="font-size:12px;color:var(--gold-l)">open in Outlook ↗</a></div>`;
}
const clDue = () => CL.outreach.filter(o=>{
  if(!['draft','failed'].includes(o.status) || new Date(o.due_at) > now()) return false;
  const p = CL.prospects.find(x=>x.id===o.prospect_id);
  return p && ['new','contacted'].includes(p.status);
});
function clCounts(){
  const c = {}; CL.prospects.forEach(p=>c[p.status]=(c[p.status]||0)+1);
  c.due = new Set(clDue().map(o=>o.prospect_id)).size; return c;
}

function clGate(title){
  if(CL.error==='local') return `<div class="topbar"><div><h1>${title}</h1></div></div><div class="alert warn">The Client Finder needs Supabase (online mode). Add your keys to config.js.</div>`;
  if(CL.error==='setup') return `<div class="topbar"><div><h1>${title}</h1></div></div><div class="alert gold"><div><b>One-time setup.</b> Open Supabase → SQL Editor, paste all of <code>agents/client-finder/schema.sql</code> and run it. Then reload this page. Full steps are in <code>agents/client-finder/README.md</code>.</div></div>`;
  if(CL.error) return `<div class="topbar"><div><h1>${title}</h1></div></div><div class="alert warn">⚠ ${esc(CL.error)} <button class="abtn sm" onclick="clRefresh()">Retry</button></div>`;
  return '';
}
function clLastRun(){
  const r = CL.runs[0];
  if(!r) return `<span style="color:#e8a2b0">The agent has not run yet.</span>`;
  const hrs = (now()-new Date(r.at))/36e5;
  return `Agent last ran <b>${fmtDT(r.at)}</b>${hrs>36?' <span style="color:#e8a2b0">(over a day ago)</span>':''} · +${r.prospects_added} prospects, +${r.drafts_added} drafts, +${r.signals_added} market signals`;
}

/* ---------------- Clients (pipeline) ---------------- */
function viewClients(){
  if(!clEnsure()) return `<div class="topbar"><div><h1>Clients</h1><p>Loading…</p></div></div>`;
  const g = clGate('Clients'); if(g) return g;
  const c = clCounts();
  const k = (l,v,col,sub) => `<div class="kpi" style="--c:${col}"><span>${l}</span><b>${v||0}</b><small>${sub}</small></div>`;
  const tabs = [['due','Send today'],['new','To review'],['contacted','Contacted'],['replied','Replied'],['call_booked','Call booked'],['won','Won'],['lost','Lost'],['skipped','Skipped'],['all','All']];
  return `<div class="topbar"><div><h1>Clients</h1><p>${clLastRun()}</p></div>
    <div style="display:flex;gap:10px"><button class="abtn" onclick="clRefresh()">↻ Refresh</button><button class="abtn" onclick="clAddModal()">＋ Add prospect</button></div></div>
  <div class="kpis">${k('Send today',c.due,'#C9A86A','drafts due now')}${k('To review',c.new,'#9dc9ca','new from the agent')}${k('Contacted',c.contacted,'#2d9b9d','waiting for reply')}${k('Replies',(c.replied||0)+(c.call_booked||0),'#8fe0d0',`${c.call_booked||0} calls booked`)}${k('Won',c.won,'#1b7d69','new clients')}</div>
  <div class="ftabs" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">${tabs.map(([v,l])=>`<button class="abtn sm ${clFilter===v?'gold':''}" onclick="clFilter='${v}';route()">${l}${v==='due'||c[v]?` <span style="opacity:.7">${v==='due'?c.due||0:c[v]}</span>`:''}</button>`).join('')}
    <input class="ainput" style="max-width:240px;margin-left:auto;padding:6px 11px" placeholder="Search company, city…" value="${esc(clQuery)}" oninput="clQuery=this.value;clRenderList()"></div>
  <div id="clSelBar"></div>
  <div id="clList">${clListHTML()}</div>`;
}
function clRenderList(){ const el = $('#clList'); if(el) el.innerHTML = clListHTML() }
function clListHTML(){
  const q = clQuery.toLowerCase(); const due = new Set(clDue().map(o=>o.prospect_id));
  let rows = CL.prospects.filter(p => clFilter==='all' || (clFilter==='due' ? due.has(p.id) : p.status===clFilter));
  if(q) rows = rows.filter(p => [p.company,p.city,p.region,p.contact_name,p.signal].join(' ').toLowerCase().includes(q));
  if(!rows.length) return `<div class="panel" style="text-align:center;color:#8eaaa7;padding:40px">${clFilter==='due'?'Nothing to send right now. New drafts arrive after the agent’s daily run.':'No prospects here yet.'}</div>`;
  return rows.map(clCard).join('');
}
function clCard(p){
  const d = clDrafts(p.id), s = clSent(p.id);
  const col = p.fit_score>=75?'#1b7d69':p.fit_score>=55?'#C9A86A':'#6f8b89';
  return `<div class="panel" style="margin-bottom:14px">
  <div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">
    <div title="Fit score" style="min-width:52px;height:52px;border-radius:14px;background:${col};display:grid;place-items:center;font-weight:900;font-size:18px;color:#fff">${p.fit_score??'–'}</div>
    <div style="flex:1;min-width:240px">
      <div style="font-size:17px;font-weight:800">${esc(p.company)} <small style="font-weight:500;color:#8eaaa7">${esc([p.city,p.region,p.country].filter(Boolean).join(', '))}${p.size_hint?' · '+esc(p.size_hint):''}</small></div>
      <div style="font-size:13px;color:#9fbab7;margin-top:3px">${p.contact_name?`<b style="color:#e3eeec">${esc(p.contact_name)}</b>${p.contact_role?' · '+esc(p.contact_role):''} · `:''}
        ${p.website?`<a href="${esc(safeUrl(p.website))}" target="_blank" rel="noopener" style="color:var(--gold-l)">website</a> · `:''}${p.linkedin_url?`<a href="${esc(safeUrl(p.linkedin_url))}" target="_blank" rel="noopener" style="color:var(--gold-l)">LinkedIn</a> · `:''}${p.email?esc(p.email)+' · ':''}${p.phone?esc(p.phone):''}</div>
      ${clReplyHTML(p)}
      ${p.signal?`<div style="margin-top:10px;font-size:14px"><b style="color:var(--gold-l)">Why now:</b> ${esc(p.signal)} ${p.signal_url?`<a href="${esc(safeUrl(p.signal_url))}" target="_blank" rel="noopener" style="color:#8fe0d0">source ↗</a>`:''}</div>`:''}
      ${p.fit_reasons?`<div style="margin-top:6px;font-size:13px;color:#cfe0de"><b>Why they fit:</b> ${esc(p.fit_reasons)}</div>`:''}
      ${p.problem?`<div style="margin-top:6px;font-size:13px;color:#cfe0de"><b>Problem:</b> ${esc(p.problem)}${p.problem_evidence?` <span style="color:#9fbab7">(${esc(p.problem_evidence)})</span>`:''}</div>`:''}
      ${p.qualification==='unconfirmed'?`<div style="margin-top:6px;font-size:13px;color:var(--gold-l)"><b>Problem not confirmed yet:</b> the first email asks how they run their books today.</div>`:''}
      ${p.recommended_plan?`<div style="margin-top:6px;font-size:13px;color:#cfe0de"><b>Pitch:</b> ${esc(p.recommended_plan)}</div>`:''}
      ${p.found_via?`<div class="hint" style="margin-top:6px">Found via ${esc(p.found_via)}</div>`:''}
    </div>
    <div style="display:flex;flex-direction:column;gap:6px;min-width:150px">
      <select class="ainput" style="padding:6px 10px" onchange="clSetStatus('${p.id}',this.value)">${Object.entries(CL_STATUS).map(([v,l])=>`<option value="${v}" ${p.status===v?'selected':''}>${l}</option>`).join('')}</select>
      <button class="abtn sm" onclick="clNotes('${p.id}')">✎ Notes${p.notes?' •':''}</button>
    </div>
  </div>
  ${d.map(o=>clDraftHTML(p,o)).join('')}
  ${s.length?`<div class="hint" style="margin-top:10px">Sent: ${s.map(o=>`${CL_CH[o.channel]} #${o.step} (${fmtD(o.sent_at)})`).join(' · ')}</div>`:''}
  ${p.notes?`<div class="hint">Notes: ${esc(p.notes)}</div>`:''}
  </div>`;
}
function clDraftHTML(p,o){
  const future = new Date(o.due_at) > now();
  if(o.status==='approved') return `<div style="margin-top:14px;border-top:1px solid rgba(255,255,255,.07);padding-top:12px;font-size:13px;color:var(--gold-l)">✓ Approved · sending from Outlook… <button class="abtn sm" onclick="clSendApproved()">↻ Send now</button></div>`;
  const send = o.channel==='email'
    ? (p.email?`<button class="abtn sm gold" onclick="clApprove('${o.id}')">✓ Approve & send from Outlook</button><button class="abtn sm" onclick="clSendEmail('${o.id}')">✉ Open in email app</button>`:`<span class="hint" style="margin:0">No public email — use LinkedIn or add one.</span>`)
    : `<button class="abtn sm li" onclick="clSendLinkedIn('${o.id}')">${LI} Copy & open LinkedIn</button>`;
  return `<div style="margin-top:14px;border-top:1px solid rgba(255,255,255,.07);padding-top:12px">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px;color:#9fbab7;margin-bottom:8px">
      <input type="checkbox" class="ck" ${clSel.has(o.id)?'checked':''} onchange="clSelToggle('${o.id}',this.checked)" aria-label="Select this draft">
      <b style="color:#e3eeec">${CL_CH[o.channel]}</b>${o.kind==='discovery'?' · discovery question':''} · step ${o.step} · ${o.status==='failed'?`<span style="color:#e8a2b0">not sent: ${esc(o.error||'error')}</span> · `:''}${future?`due ${fmtDT(o.due_at)}`:'<span style="color:var(--gold-l)">ready to send</span>'}
      ${o.channel==='linkedin_connect'?`· ${o.body.length}/300 chars`:''}</div>
    ${o.subject?`<div style="font-weight:700;font-size:14px;margin-bottom:4px">${esc(o.subject)}</div>`:''}
    <div style="white-space:pre-wrap;font-size:14px;line-height:1.55;background:rgba(0,0,0,.18);border-radius:11px;padding:12px 14px">${esc(o.body)}</div>
    <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">${send}
      <button class="abtn sm" onclick="clEdit('${o.id}')">✎ Edit</button>
      <button class="abtn sm" onclick="clCopy('${o.id}')">⧉ Copy</button>
      <button class="abtn sm danger" onclick="clSkipDraft('${o.id}')">Skip</button></div></div>`;
}

const clO = id => CL.outreach.find(o=>o.id===id);
const clP = id => CL.prospects.find(p=>p.id===id);
async function clDo(fn,msg){ try{ await fn(); if(msg) toast(msg); route() }catch(e){ toast('⚠ '+(e.message||e)) } }
async function clUpd(table,id,patch){ const {error} = await sb.from(table).update(patch).eq('id',id); if(error) throw error }

function clBody(o){
  if(o.channel!=='email') return o.body;
  const sig = (CL.profile.signature||'').trim(), addr = (CL.profile.mailing_address||'').trim();
  let body = o.body;
  if(sig && !body.includes(sig.split('\n')[0])) body += `\n\n${sig}`;
  if(addr && !body.includes(addr)) body += `\n${addr}`;   // CAN-SPAM: postal address in every commercial email
  return body;
}
function clMailUrl(p,o){
  const body = clBody(o), su = o.subject||'';
  if(CL.profile.mail_client==='outlook')
    return `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(p.email)}&subject=${encodeURIComponent(su)}&body=${encodeURIComponent(body)}`;
  if(CL.profile.mail_client==='gmail')
    return `https://mail.google.com/mail/?view=cm&fs=1&authuser=${encodeURIComponent(CL.profile.email||'')}&to=${encodeURIComponent(p.email)}&su=${encodeURIComponent(su)}&body=${encodeURIComponent(body)}`;
  return `mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent(su)}&body=${encodeURIComponent(body)}`;
}
async function clMarkSent(o){
  const t = now().toISOString();
  await clUpd('outreach',o.id,{status:'sent',sent_at:t});
  const p = clP(o.prospect_id);
  await clUpd('prospects',p.id,{status:['new','skipped'].includes(p.status)?'contacted':p.status,last_contact_at:t,updated_at:t});
  o.status='sent'; o.sent_at=t; if(p.status==='new') p.status='contacted'; p.last_contact_at=t;
}
function clSendEmail(id){
  const o = clO(id), p = clP(o.prospect_id);
  window.open(clMailUrl(p,o), ['gmail','outlook'].includes(CL.profile.mail_client)?'_blank':'_self');
  clDo(()=>clMarkSent(o), `Marked as sent to ${p.company}. Change status if you didn’t send it.`);
}
/* Approve → the send-approved-email function sends it from your Outlook mailbox (supabase/functions). */
function clApprove(id){
  const o = clO(id), p = clP(o.prospect_id);
  if(!confirm(`Send this email to ${p.email} (${p.company}) from your Outlook mailbox now?`)) return;
  clDo(async()=>{ await clUpd('outreach',id,{status:'approved',approved_at:now().toISOString(),error:null}); o.status='approved' })
    .then(clSendApproved);
}
async function clSendApproved(){
  try{
    const {data,error} = await sb.functions.invoke('send-approved-email',{body:{}});
    if(error){ let m = error.message; try{ m = (await error.context.json()).error || m }catch(e){} throw new Error(m) }
    toast(data.failed ? `⚠ Sent ${data.sent}, not sent ${data.failed}: ${data.results.find(r=>!r.ok).error}` : `Sent ${data.sent} email${data.sent===1?'':'s'} from Outlook`);
  }catch(e){ toast('⚠ Not sent: '+(e.message||e)+' The email stays approved; fix it and press Send now.') }
  clRefresh();
}
async function clSendLinkedIn(id){
  const o = clO(id), p = clP(o.prospect_id);
  try{ await navigator.clipboard.writeText(o.body) }catch(e){}
  window.open(safeUrl(p.linkedin_url)!=="#" ? safeUrl(p.linkedin_url) : `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([p.contact_name,p.company].filter(Boolean).join(' '))}`,'_blank','noopener');
  clDo(()=>clMarkSent(o), 'Message copied. Paste it in LinkedIn and send.');
}
async function clCopy(id){ const o = clO(id); try{ await navigator.clipboard.writeText((o.subject?o.subject+'\n\n':'')+clBody(o)); toast('Copied') }catch(e){ toast('⚠ Copy blocked by the browser') } }
function clSkipDraft(id){ const o = clO(id); clDo(async()=>{ await clUpd('outreach',id,{status:'skipped'}); o.status='skipped' },'Draft skipped') }
function clSetStatus(id,v){ const p = clP(id); clDo(async()=>{ const t=now().toISOString(); await clUpd('prospects',id,{status:v,updated_at:t}); p.status=v },`${p.company}: ${CL_STATUS[v]}`) }

function clEdit(id){ const o = clO(id);
  openModal(`<h3>Edit ${CL_CH[o.channel]}</h3><p class="sub">Your edits are saved for this prospect.</p>
  ${o.channel==='email'?`<div class="field"><label for="ce_s">Subject</label><input class="ainput" id="ce_s" value="${esc(o.subject)}"></div>`:''}
  <div class="field"><label for="ce_b">Message</label><textarea class="ainput" id="ce_b">${esc(o.body)}</textarea>${o.channel==='linkedin_connect'?'<div class="hint">LinkedIn connection notes are limited to 300 characters.</div>':''}</div>
  <div class="row"><button class="abtn" onclick="closeModal()">Cancel</button><button class="abtn gold" onclick="clSaveEdit('${id}')">Save</button></div>`) }
function clSaveEdit(id){ const o = clO(id), patch = {body:$('#ce_b').value}; if($('#ce_s')) patch.subject = $('#ce_s').value;
  closeModal(); clDo(async()=>{ await clUpd('outreach',id,patch); Object.assign(o,patch) },'Draft saved') }
function clNotes(id){ const p = clP(id);
  openModal(`<h3>Notes · ${esc(p.company)}</h3><p class="sub">What happened, objections, next step. The agent reads notes on lost and skipped prospects to learn what to avoid.</p>
  <div class="field"><textarea class="ainput" id="cn_b" style="min-height:180px">${esc(p.notes)}</textarea></div>
  <div class="field"><label for="cn_e">Email</label><input class="ainput" id="cn_e" value="${esc(p.email)}"></div>
  <div class="field"><label for="cn_l">LinkedIn URL</label><input class="ainput" id="cn_l" value="${esc(p.linkedin_url)}"></div>
  <div class="row"><button class="abtn" onclick="closeModal()">Cancel</button><button class="abtn gold" onclick="clSaveNotes('${id}')">Save</button></div>`) }
function clSaveNotes(id){ const p = clP(id), patch = {notes:$('#cn_b').value,email:$('#cn_e').value.trim()||null,linkedin_url:$('#cn_l').value.trim()||null,updated_at:now().toISOString()};
  closeModal(); clDo(async()=>{ await clUpd('prospects',id,patch); Object.assign(p,patch) },'Saved') }
function clAddModal(){
  openModal(`<h3>Add a prospect</h3><p class="sub">Met someone or got a referral? Add them here and the agent will research them and write the first message on its next run.</p>
  ${[['ca_c','Company *'],['ca_w','Website'],['ca_city','City'],['ca_r','State / region'],['ca_n','Contact name'],['ca_e','Email'],['ca_l','LinkedIn URL']].map(([i,l])=>`<div class="field"><label for="${i}">${l}</label><input class="ainput" id="${i}"></div>`).join('')}
  <div class="field"><label for="ca_note">How you know them / context</label><textarea class="ainput" id="ca_note" style="min-height:90px"></textarea></div>
  <div class="row"><button class="abtn" onclick="closeModal()">Cancel</button><button class="abtn gold" onclick="clAdd()">Add</button></div>`) }
function clAdd(){
  const v = i => $('#'+i).value.trim(), company = v('ca_c'); if(!company) return toast('Company is required');
  const w = v('ca_w'), dk = (w ? w.replace(/^https?:\/\//,'').replace(/^www\./,'').split('/')[0] : `${company}|${v('ca_city')}`).toLowerCase();
  closeModal();
  clDo(async()=>{ const {error} = await sb.from('prospects').insert({dedupe_key:dk,company,website:w||null,city:v('ca_city')||null,region:v('ca_r')||null,
    contact_name:v('ca_n')||null,email:v('ca_e')||null,linkedin_url:v('ca_l')||null,notes:v('ca_note'),source:'manual',fit_score:null});
    if(error) throw error; await clLoad(true) },'Added. The agent will draft outreach on its next run.') }

/* ---------------- Market pulse ---------------- */
let pulseCat = 'all';
function viewPulse(){
  if(!clEnsure()) return `<div class="topbar"><div><h1>Market pulse</h1><p>Loading…</p></div></div>`;
  const g = clGate('Market pulse'); if(g) return g;
  const cats = ['all',...new Set(CL.signals.map(s=>s.category))];
  const rows = CL.signals.filter(s=>pulseCat==='all'||s.category===pulseCat);
  return `<div class="topbar"><div><h1>Market pulse</h1><p>What changed in your clients’ world, why it matters, and how to use it in outreach and your newsletter.</p></div></div>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">${cats.map(c=>`<button class="abtn sm ${pulseCat===c?'gold':''}" onclick="pulseCat='${esc(c)}';route()">${esc(c)}</button>`).join('')}</div>
  ${rows.length?rows.map(s=>`<div class="panel" style="margin-bottom:12px">
    <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div style="font-weight:800;font-size:15px">${esc(s.title)}</div>
    <div class="hint" style="margin:0">${esc(s.category)} · relevance ${s.relevance}${s.published_on?' · '+fmtD(s.published_on):''}</div></div>
    ${s.summary?`<p style="font-size:14px;margin-top:8px;color:#cfe0de">${esc(s.summary)}</p>`:''}
    ${s.why_it_matters?`<p style="font-size:14px;margin-top:6px"><b style="color:var(--gold-l)">Why it matters:</b> ${esc(s.why_it_matters)}</p>`:''}
    ${s.content_idea?`<p style="font-size:14px;margin-top:6px"><b style="color:#8fe0d0">Content idea:</b> ${esc(s.content_idea)}</p>`:''}
    ${s.url?`<a class="hint" href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener" style="color:#8fe0d0">source ↗</a>`:''}</div>`).join('')
  :`<div class="panel" style="text-align:center;color:#8eaaa7;padding:40px">No market signals yet. They arrive with the agent’s daily run.</div>`}`;
}

/* ---------------- Business profile ---------------- */
function viewProfile(){
  if(!clEnsure()) return `<div class="topbar"><div><h1>Business profile</h1><p>Loading…</p></div></div>`;
  const g = clGate('Business profile'); if(g) return g;
  const pr = CL.profile;
  return `<div class="topbar"><div><h1>Business profile</h1><p>Everything the agent knows about you. It reads this before every run, so changes apply from the next run.</p></div>
    <button class="abtn gold" onclick="clSaveProfile()">Save profile</button></div>
  <div class="panel" style="margin-bottom:20px"><h3>Agent status</h3><p style="font-size:14px">${clLastRun()}</p>
    ${CL.runs.slice(0,5).map(r=>`<div class="hint">${fmtDT(r.at)} — ${esc(r.summary||'')}</div>`).join('')}</div>
  <div class="panels"><div class="panel">
    ${PROFILE_FIELDS.map(([k,l,big])=>`<div class="field"><label for="pf_${k}">${l}</label>${big?`<textarea class="ainput" id="pf_${k}" style="min-height:${k==='signature'?90:70}px">${esc(pr[k])}</textarea>`:`<input class="ainput" id="pf_${k}" value="${esc(pr[k])}">`}</div>`).join('')}
  </div><div><div class="panel"><h3>Sending</h3>
    <div class="field"><label for="pf_mail_client">Open emails in</label><select class="ainput" id="pf_mail_client">
      <option value="outlook" ${pr.mail_client==='outlook'?'selected':''}>Outlook on the web (Microsoft 365)</option>
      <option value="mailto" ${!['gmail','outlook'].includes(pr.mail_client)?'selected':''}>My default email app (Outlook desktop, Apple Mail…)</option>
      <option value="gmail" ${pr.mail_client==='gmail'?'selected':''}>Gmail in the browser</option></select></div>
    <div class="field"><label for="pf_daily_target">New prospects per day</label><input class="ainput" type="number" min="1" max="20" id="pf_daily_target" value="${esc(pr.daily_target||5)}"></div>
    ${pr.mailing_address?'':'<div class="alert warn" style="margin:12px 0 0">Add your mailing address before sending emails. US law (CAN-SPAM) requires a postal address in commercial emails. It is added under your signature.</div>'}
    <p class="hint">Quality beats volume: 5 well-researched dealerships a day is about 100 a month.</p></div></div></div>
  <button class="abtn gold" style="padding:13px 26px" onclick="clSaveProfile()">Save profile</button>`;
}
function clSaveProfile(){
  const d = {...CL.profile};
  PROFILE_FIELDS.forEach(([k])=>{ d[k] = $('#pf_'+k).value });
  d.mail_client = $('#pf_mail_client').value; d.daily_target = Math.max(1,Math.min(20,+$('#pf_daily_target').value||5));
  clDo(async()=>{ const {error} = await sb.from('agent_profile').update({data:d,updated_at:now().toISOString()}).eq('id',1); if(error) throw error; CL.profile = d },'Profile saved');
}
