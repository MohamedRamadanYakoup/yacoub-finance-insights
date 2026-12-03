/* =====================================================================
   Finance Insights — Content agent (dashboard view #/content)
   The agent (agents/content-writer/PLAYBOOK.md) writes drafts, plans the
   calendar, suggests improvements and asks questions. Nothing goes live
   or changes on a published issue until you approve it here.
   Tables: agents/content-writer/schema.sql
   ===================================================================== */
const CT = {loaded:false, loading:null, error:'', recs:[]};
const CT_KIND = {new_post:'✍ New issue to approve', edit_post:'✎ Improve a published issue', plan_change:'▦ Plan change', style:'★ Writing rule', question:'? Question for you'};
const CT_STRATEGY = [['content_pillars','Topics (content pillars)',150],['content_audience','Audience',70],['content_voice','Voice & storytelling style',100],
  ['content_cadence','Cadence',50],['content_length','Length',40],['content_never','Never do',70]];

async function ctLoad(force){
  if(!CLOUD){ CT.loaded = true; CT.error = 'local'; return }
  if(CT.loading) return CT.loading;
  if(CT.loaded && !force) return;
  CT.loading = (async()=>{
    try{
      const {data, error} = await sb.from('content_recs').select('*').order('created_at',{ascending:false}).limit(300);
      if(error) throw error; CT.recs = data; CT.error = '';
      if(!CL.loaded) await clLoad();
    }catch(e){ CT.error = /relation|does not exist|schema cache/i.test(e.message||'') ? 'setup' : (e.message||'Could not load') }
    CT.loaded = true; CT.loading = null;
  })();
  return CT.loading;
}
function ctRefresh(){ CT.loaded = false; return ctLoad(true).then(()=>route(true)) }
const ctPending = () => CT.recs.filter(r=>r.status==='pending');

function viewContent(){
  if(!CT.loaded){ ctLoad().then(()=>route()); return `<div class="topbar"><div><h1>Content agent</h1><p>Loading…</p></div></div>` }
  if(CT.error==='local') return `<div class="topbar"><div><h1>Content agent</h1></div></div><div class="alert warn">The content agent needs Supabase (online mode).</div>`;
  if(CT.error==='setup') return `<div class="topbar"><div><h1>Content agent</h1></div></div><div class="alert gold"><div><b>One-time setup.</b> In Supabase → SQL Editor, paste all of <code>agents/content-writer/schema.sql</code> and run it, then reload.</div></div>`;
  if(CT.error) return `<div class="topbar"><div><h1>Content agent</h1></div></div><div class="alert warn">⚠ ${esc(CT.error)} <button class="abtn sm" onclick="ctRefresh()">Retry</button></div>`;
  const pend = ctPending(), done = CT.recs.filter(r=>r.status!=='pending').slice(0,15);
  const planned = drafts().filter(p=>p.publishAt), written = planned.filter(p=>words(p.content)>=600);
  const nextLive = scheduled()[0];
  const k = (l,v,col,sub) => `<div class="kpi" style="--c:${col}"><span>${l}</span><b>${v}</b><small>${sub}</small></div>`;
  return `<div class="topbar"><div><h1>Content agent</h1><p>Your writer and editor. It drafts, plans and suggests. Nothing goes live until you approve it.</p></div>
    <button class="abtn" onclick="ctRefresh()">↻ Refresh</button></div>
  <div class="kpis">${k('Waiting for you',pend.length,'#C9A86A','approvals & questions')}${k('Scheduled',scheduled().length,'#2d9b9d',nextLive?'next '+fmtD(nextLive.publishAt):'none yet')}
    ${k('Planned',planned.length,'#9dc9ca','in the writing plan')}${k('Fully written',written.length,'#8fe0d0','drafts ≥ 600 words')}${k('Published',S.posts.filter(isLive).length,'#1b7d69','issues live')}</div>
  ${pend.length?pend.map(ctCard).join(''):`<div class="panel" style="text-align:center;color:#8eaaa7;padding:34px;margin-bottom:20px">Nothing waiting. New drafts and suggestions arrive after the agent’s next run.</div>`}
  <div class="panels" style="margin-top:20px"><div class="panel"><h3>Content strategy <small>the agent reads this every run</small></h3>
    ${CT_STRATEGY.map(([key,l,h])=>`<div class="field"><label for="cs_${key}">${l}</label><textarea class="ainput" id="cs_${key}" style="min-height:${h}px">${esc(CL.profile[key])}</textarea></div>`).join('')}
    <button class="abtn gold" onclick="ctSaveStrategy()">Save strategy</button></div>
  <div class="panel"><h3>Writing rules you approved</h3>
    ${CT.recs.filter(r=>r.kind==='style'&&['approved','applied'].includes(r.status)).map(r=>`<div style="font-size:14px;margin-bottom:8px">★ ${esc(r.proposal.rule||r.title)}</div>`).join('')||'<p class="hint">None yet.</p>'}
    <h3 style="margin-top:20px">Recent decisions</h3>
    ${done.map(r=>`<div class="hint">${fmtD(r.decided_at||r.created_at)} · ${esc(CT_KIND[r.kind])} · <b>${esc(r.status.replace('_',' '))}</b> — ${esc(r.title)}</div>`).join('')||'<p class="hint">None yet.</p>'}</div></div>`;
}

function ctCard(r){
  const p = r.post_id && S.posts.find(x=>x.id===r.post_id), pr = r.proposal||{};
  let body = '', act = '';
  if(r.kind==='new_post'){
    if(!p) return '';
    const slot = ctSlot(p);
    body = `<div style="font-size:17px;font-weight:800">${p.issue?'#'+p.issue+' · ':''}${esc(p.title)}</div>
      <div class="hint" style="margin:4px 0 8px">${esc(p.category)} · ${words(p.content)} words · ${readTime(p.content)} min read · goes live <b>${fmtDT(slot)}</b> if approved</div>
      ${p.excerpt?`<p style="font-family:var(--serif);font-size:16px;color:#cfe0de;border-left:3px solid var(--gold);padding-left:12px">${esc(p.excerpt)}</p>`:''}`;
    act = `<a class="abtn sm" href="#/edit/${p.id}">👁 Read & edit</a><button class="abtn sm gold" onclick="ctApprovePost('${r.id}')">✓ Approve & schedule</button>`;
  } else if(r.kind==='edit_post' || r.kind==='plan_change'){
    const fields = Object.keys(pr).filter(f=>!['id'].includes(f));
    body = `<div style="font-size:16px;font-weight:800">${esc(r.title)}</div>
      <div class="hint" style="margin:4px 0 8px">${p?`On ${p.issue?'#'+p.issue+' ':''}“${esc(p.title)}” (${esc(effStatus(p))})`:'Adds a new planned issue'}</div>
      ${fields.map(f=>`<div style="font-size:13px;margin-top:8px"><b style="color:var(--gold-l);text-transform:capitalize">${esc(f.replace('_',' '))}</b>
        ${p&&f!=='content'?`<div style="color:#e8a2b0;text-decoration:line-through">${esc(ctVal(p,f))}</div>`:''}
        <div style="white-space:pre-wrap;color:#8fe0d0">${esc(f==='content'?String(pr[f]).slice(0,700)+(String(pr[f]).length>700?'… ('+words(pr[f])+' words — Preview to read all)':''):ctFmt(f,pr[f]))}</div></div>`).join('')}`;
    act = `${pr.content?`<button class="abtn sm" onclick="ctPreview('${r.id}')">👁 Preview</button>`:''}<button class="abtn sm gold" onclick="ctApply('${r.id}')">✓ Approve & apply</button>`;
  } else if(r.kind==='style'){
    body = `<div style="font-size:16px;font-weight:800">${esc(r.title)}</div><p style="font-size:14px;margin-top:6px">★ ${esc(pr.rule||'')}</p>`;
    act = `<button class="abtn sm gold" onclick="ctDecide('${r.id}','approved')">✓ Adopt this rule</button>`;
  } else if(r.kind==='question'){
    body = `<div style="font-size:16px;font-weight:800">${esc(r.title)}</div><p style="font-size:14px;margin-top:6px;white-space:pre-wrap">${esc(pr.question||'')}</p>
      ${(pr.options||[]).length?`<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${pr.options.map(o=>`<button class="abtn sm" onclick="$('#ans_${r.id}').value=this.textContent">${esc(o)}</button>`).join('')}</div>`:''}
      <textarea class="ainput" id="ans_${r.id}" style="min-height:70px;margin-top:6px" placeholder="Your answer"></textarea>`;
    act = `<button class="abtn sm gold" onclick="ctAnswer('${r.id}')">Send answer</button>`;
  }
  return `<div class="panel" style="margin-bottom:14px"><div class="hint" style="margin:0 0 8px;text-transform:uppercase;letter-spacing:1px;font-weight:700">${CT_KIND[r.kind]} · ${fmtD(r.created_at)}</div>
    ${body}${r.rationale?`<div style="font-size:13px;color:#cfe0de;margin-top:10px"><b>Why:</b> ${esc(r.rationale)}</div>`:''}
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">${act}
      ${r.kind!=='question'?`<button class="abtn sm" onclick="ctFeedback('${r.id}')">↺ Request changes</button><button class="abtn sm danger" onclick="ctDecide('${r.id}','rejected')">✕ Reject</button>`:''}</div></div>`;
}
const ctVal = (p,f) => ({title:p.title,excerpt:p.excerpt,category:p.category,tags:(p.tags||[]).join(', '),publish_at:p.publishAt?fmtDT(p.publishAt):'',issue:p.issue}[f] ?? '');
const ctFmt = (f,v) => f==='publish_at' ? fmtDT(v) : Array.isArray(v) ? v.join(', ') : String(v??'');
function ctSlot(p){ return p.publishAt && new Date(p.publishAt) > now() ? new Date(p.publishAt) : nextSlot(now(), S.settings.weeklyDay, S.settings.weeklyTime) }

async function ctDo(fn,msg){ try{ await fn(); toast(msg); CT.loaded = false; await ctLoad(true); await route(true) }catch(e){ toast('⚠ '+(e.message||e)) } }
async function ctMark(id,status,note){ const patch = {status,decided_at:now().toISOString()}; if(note!==undefined) patch.admin_note = note;
  const {error} = await sb.from('content_recs').update(patch).eq('id',id); if(error) throw error }

function ctApprovePost(id){
  const r = CT.recs.find(x=>x.id===id), p = S.posts.find(x=>x.id===r.post_id);
  if(words(p.content) < 300 && !confirm('This draft is shorter than 300 words. Schedule it anyway?')) return;
  ctDo(async()=>{ p.status = 'scheduled'; p.publishAt = ctSlot(p).toISOString(); await DB.save(p); await ctMark(id,'applied');
    await DB.log('🗓',`Approved agent draft “${p.title}” for ${fmtDT(p.publishAt)}`) }, `Scheduled for ${fmtDT(ctSlot(p))}`);
}
function ctApply(id){
  const r = CT.recs.find(x=>x.id===id), pr = r.proposal||{};
  ctDo(async()=>{
    let p = r.post_id && S.posts.find(x=>x.id===r.post_id);
    if(!p){ p = {id:uuid(),slug:slugify(pr.title),issue:null,title:'Untitled',excerpt:'',content:'',category:'Finance',tags:[],coverImg:'',series:true,status:'draft',publishAt:'',views:0} }
    if(pr.title) p.title = pr.title; if(pr.excerpt!==undefined) p.excerpt = pr.excerpt; if(pr.content) p.content = pr.content;
    if(pr.category) p.category = pr.category; if(pr.tags) p.tags = Array.isArray(pr.tags)?pr.tags:String(pr.tags).split(',').map(s=>s.trim()).filter(Boolean);
    if(pr.issue) p.issue = +pr.issue; if(pr.publish_at && !isLive(p)) p.publishAt = new Date(pr.publish_at).toISOString();
    await DB.save(p); await ctMark(id,'applied'); await DB.log('✎',`Applied agent suggestion on “${p.title}”`);
  },'Applied');
}
function ctDecide(id,status){ ctDo(()=>ctMark(id,status), status==='rejected'?'Rejected — the agent will learn from it':'Rule adopted') }
function ctAnswer(id){ const a = $('#ans_'+id).value.trim(); if(!a) return toast('Write an answer first'); ctDo(()=>ctMark(id,'answered',a),'Answer sent. The agent reads it on its next run.') }
function ctFeedback(id){
  openModal(`<h3>Request changes</h3><p class="sub">Tell the agent what to change. It revises on its next run.</p>
  <div class="field"><textarea class="ainput" id="ct_fb" style="min-height:140px" placeholder="e.g. Open with a real scene from a month-end close, cut the AI hype, end with a 3-step checklist."></textarea></div>
  <div class="row"><button class="abtn" onclick="closeModal()">Cancel</button><button class="abtn gold" onclick="ctSendFeedback('${id}')">Send</button></div>`) }
function ctSendFeedback(id){ const n = $('#ct_fb').value.trim(); if(!n) return toast('Write what to change'); closeModal(); ctDo(()=>ctMark(id,'changes_requested',n),'Sent. The agent revises on its next run.') }
function ctPreview(id){ const r = CT.recs.find(x=>x.id===id), pr = r.proposal;
  openModal(`<h3>${esc(pr.title||r.title)}</h3>${pr.excerpt?`<p class="sub">${esc(pr.excerpt)}</p>`:''}<div class="prose" style="background:var(--cream-l);color:var(--ink);border-radius:12px;padding:18px 22px;max-height:60vh;overflow:auto">${typeof md==='function'?md(pr.content):esc(pr.content).replace(/\n/g,'<br>')}</div>
  <div class="row"><button class="abtn" onclick="closeModal()">Close</button><button class="abtn gold" onclick="closeModal();ctApply('${id}')">✓ Approve & apply</button></div>`) }
function ctSaveStrategy(){ const d = {...CL.profile}; CT_STRATEGY.forEach(([k])=>{ d[k] = $('#cs_'+k).value });
  ctDo(async()=>{ const {error} = await sb.from('agent_profile').update({data:d,updated_at:now().toISOString()}).eq('id',1); if(error) throw error; CL.profile = d },'Strategy saved') }
