// Generates the client pages as plain HTML (so Google can read every word):
//   index.html, services/, how-it-works/, contact/, privacy/
// Run it after changing any text below:   node scripts/client-pages.mjs
// The newsletter (insights/index.html) and the dashboard (admin/) are not touched.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2] || '.';
const SITE = 'https://mohamedyacoub.com';
const BOOK = 'https://bookings.cloud.microsoft/book/BookMe@mohamedyacoub.com/';
const EMAIL = 'yacoub@mohamedyacoub.com';
const LI = 'https://www.linkedin.com/in/mohamedryacoub/';
const NEWS = '/insights/';
const OG = `${SITE}/assets/og-client.png`;

// Optional: paste the codes Google gives you, then run this script again.
const GOOGLE_SITE_VERIFICATION = ''; // Search Console → HTML tag → the content="…" value
const GA4_ID = 'G-BZ9JHBEVQV';                 // Google Analytics 4 → Measurement ID, e.g. G-XXXXXXXXXX

const year = new Date().getFullYear();
const e = s => String(s).replace(/&(?!amp;|lt;|gt;|quot;|#)/g, '&amp;');

/* ---------- icons (simple line icons, inherit colour) ---------- */
const ICON = {
  ledger: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M9 8h6M9 11h4"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  forecast: '<path d="M3 17l5-5 4 3 7-8"/><path d="M15 7h4v4"/><path d="M3 21h18" stroke-dasharray="2 3"/>',
  auto: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const icon = n => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------- shared pieces ---------- */
const mark = `<img class="mark" src="/assets/mark.svg" alt="" width="42" height="42">`;
const brand = `<a class="brand" href="/" aria-label="Finance Insights by Mohamed Yacoub, home">${mark}<div class="wordmark"><span class="chev">▲</span><b>FINANCE</b><b>INSIGHTS</b><small>by Mohamed Yacoub</small></div></a>`;
const bookBtn = (label = 'Book your free Health Check', cls = '') =>
  `<a class="cta ${cls}" href="${BOOK}" target="_blank" rel="noopener">${label} <span aria-hidden="true">→</span></a>`;
const NAV = [['/', 'Home'], ['/how-it-works/', 'How it works'], ['/services/', 'Services & pricing'], ['/contact/', 'About & contact'], [NEWS, 'Insights']];

const header = cur => `<a class="skip" href="#main">Skip to content</a>
<header class="hd" id="hd"><div class="wrap">${brand}
  <nav class="dnav" aria-label="Main">${NAV.map(([h, t]) => `<a href="${h}"${h === cur ? ' aria-current="page"' : ''}>${e(t)}</a>`).join('')}</nav>
  <a class="cta sm" href="${BOOK}" target="_blank" rel="noopener"><span class="long">Book your free Health Check</span><span class="short">Free Health Check</span></a>
  <button class="menu" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mnav" onclick="var h=document.getElementById('hd');h.classList.toggle('open');this.setAttribute('aria-expanded',h.classList.contains('open'))">☰</button></div>
  <nav class="mnav" id="mnav" aria-label="Mobile">${NAV.map(([h, t]) => `<a href="${h}"${h === cur ? ' aria-current="page"' : ''}>${e(t)}</a>`).join('')}</nav>
</header>`;

const footer = (bandExtra = '') => `<section class="band"><div class="wrap">
  <h2>Let’s talk about your numbers</h2>
  <p>Start with a free Financial Health Check: a 30-minute call and a short written summary of what is working, where the gaps are and what to fix first, whether or not you work with me.</p>
  ${bookBtn()}
${bandExtra ? bandExtra + '\n' : ''}</div></section>
<footer class="ft"><div class="wrap">
  <div class="cols">
    <div>${brand}<p>QuickBooks bookkeeping, monthly close and Business Partner CFO support for growing small and mid-sized businesses.</p></div>
    <div><h4>Services</h4><a href="/services/#plans">Monthly plans</a><a href="/dealerships/">Car dealerships</a><a href="/services/#projects">Fixed-price projects</a><a href="/how-it-works/">How it works</a><a href="/how-it-works/#faq">FAQ</a></div>
    <div><h4>Finance Insights</h4><a href="/">Home</a><a href="/contact/#about">About Yacoub</a><a href="/how-it-works/#client-story">Client story</a><a href="${NEWS}">Newsletter</a><a href="${LI}" target="_blank" rel="noopener">LinkedIn</a></div>
    <div><h4>Get in touch</h4><a href="mailto:${EMAIL}">${EMAIL}</a>${bookBtn('Book your free Health Check', 'sm')}</div>
  </div>
  <div class="legal"><span>© ${year} Mohamed Yacoub · Finance Insights · <a href="/privacy/">Privacy</a> · <a href="/privacy/#cookies" data-cookie-settings>Cookie settings</a></span><span>We don’t provide tax, VAT or Zakat advice, tax filings or audit services.</span></div>
</div></footer>
<div class="mbar">${bookBtn()}</div>`;

const crumbs = list => `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a>${list.map(([h, t], i) => i === list.length - 1 ? `<span aria-hidden="true">›</span><span aria-current="page">${e(t)}</span>` : `<span aria-hidden="true">›</span><a href="${h}">${e(t)}</a>`).join('')}</nav>`;
const crumbLD = list => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['/', 'Home'], ...list].map(([h, t], i) => ({ '@type': 'ListItem', position: i + 1, name: t, item: SITE + h })) });

const page = ({ file, url, title, desc, cur, body, ld = [], head = '', band = '', tail = '' }) => {
  const lds = (Array.isArray(ld) ? ld : [ld]).map(x => `<script type="application/ld+json">${JSON.stringify(x)}</script>`).join('\n');
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
${GA4_ID ? `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA4_ID}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    analytics_storage: (function () { try { return localStorage.getItem('fi-consent') === 'granted' ? 'granted' : 'denied'; } catch (e) { return 'denied'; } })() });
  gtag('js', new Date());
  gtag('config', '${GA4_ID}');
</script>
<script src="/assets/consent.js" defer></script>
` : ''}<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Finance Insights">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${OG}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${SITE}${url}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0A4840">
${GOOGLE_SITE_VERIFICATION ? `<meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}">\n` : ''}<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/common.css">
<link rel="stylesheet" href="/assets/site.css">
${head ? head + '\n' : ''}${url === '/' ? `<script>/* old #/ links from the first version of the site */(function(){var h=location.hash;if(h.indexOf('#/admin')===0)location.replace('/admin/'+h.replace('#/admin','#'));else if(h.indexOf('#/post/')===0)location.replace('/post/'+h.slice(7))})();</script>\n` : ''}${lds}
</head>
<body>
${header(cur)}
<main id="main">
${body.trim()}
</main>
${footer(band)}
${tail ? tail + '\n' : ''}</body>
</html>
`;
  const out = path.join(ROOT, file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
};

const tick = (a, cls = '') => `<ul class="ticks ${cls}">${a.map(x => `<li>${x}</li>`).join('')}</ul>`;
const org = {
  '@context': 'https://schema.org', '@type': 'ProfessionalService', name: 'Finance Insights by Mohamed Yacoub',
  url: SITE + '/', email: EMAIL, image: OG, logo: SITE + '/assets/mark.svg', priceRange: '$900–$3,200 per month',
  description: 'QuickBooks Online bookkeeping, monthly close, financial reporting and Business Partner CFO services for growing SMEs.',
  areaServed: ['North America', 'Europe', 'Middle East'], sameAs: [LI],
  founder: { '@type': 'Person', name: 'Mohamed Yacoub', jobTitle: 'Business Partner CFO', sameAs: [LI] },
};

/* ---------- photo, quote, credentials ---------- */
// Photo: upload a square photo as /assets/yacoub.jpg. It appears automatically; until then the "MY" initials show.
const PHOTO = `<div class="photo"><span aria-hidden="true">MY</span><img src="/assets/yacoub.jpg" alt="Mohamed Yacoub" width="260" height="260" loading="lazy" onerror="this.remove()"></div>`;
// Quote: only real words from a real client. Fill in, remove the comment markers, then run this script.
// Quote: only real words from a real client (supplied by the owner, December 2026).
const QUOTE = `<figure class="quote"><blockquote>“Thanks for saving my money.”</blockquote>
      <figcaption>Car dealership client, United States</figcaption></figure>`;
const CREDS = ['QuickBooks Online', 'SAP S/4HANA &amp; SAP BPC', 'Microsoft Business Central', 'Power BI', 'Power Automate', 'CFI Financial Analysis &amp; Modelling', 'McKinsey Forward Program', 'Bachelor of Accounting &amp; Audit'];
const credStrip = `<div class="creds" aria-label="Tools and training">${CREDS.map(c => `<span>${c}</span>`).join('')}</div>`;

const STATS6 = [['~40K', 'entries recorded and reconciled'], ['~$10M', 'recovered for our clients'], ['10 → 3 days', 'monthly close, now with a P&amp;L review every month'], ['5×', 'improvement in client cash flow'], ['5×', 'faster average process lead time through automation'], ['2×', 'more invested back into the business']];
const steps3 = `<div class="grid g3 steps">
    <div class="card">${icon('call')}<h3>30-minute call</h3><p>We talk about your business, goals and current setup.</p></div>
    <div class="card">${icon('search')}<h3>Read-only review</h3><p>With read-only access I review your books for accuracy, gaps and quick wins.</p></div>
    <div class="card">${icon('doc')}<h3>Your summary &amp; plan</h3><p>A written summary, a fixed-price clean-up quote if needed, and a recommended monthly plan.</p></div>
  </div>`;

/* ---------- next chapter: each page hands the reader to the next one ---------- */
const nextStep = (href, label, title, text) => `<section class="sec next-sec"><div class="wrap">
  <a class="next-step" href="${href}"><span class="eyebrow">Next: ${label}</span><b>${title}</b><span>${text}</span><i aria-hidden="true">→</i></a>
</div></section>`;

/* ---------- hero visual: a sample report, clearly labelled ---------- */
const bars = [42, 55, 48, 61, 58, 66, 72, 69, 77, 74, 81, 86, 90];
const chart = `<svg viewBox="0 0 260 90" class="spark" role="img" aria-label="Sample 13-week cash forecast trending upward">
  ${bars.map((v, i) => `<rect x="${i * 20 + 2}" y="${90 - v}" width="12" height="${v}" rx="2" fill="${i < 6 ? '#2d9b9d' : 'rgba(201,168,106,.85)'}"/>`).join('')}
  <line x1="${6 * 20 - 4}" y1="0" x2="${6 * 20 - 4}" y2="90" stroke="rgba(10,46,47,.35)" stroke-dasharray="3 3"/></svg>`;
const report = `<figure class="report" aria-label="Example of a monthly insights report">
  <div class="rp-top"><b>Monthly insights report</b><span class="tag">Sample · illustrative figures</span></div>
  <div class="kpis">
    <div><small>Revenue</small><b>$184.2k</b><i class="up">▲ 6.1%</i></div>
    <div><small>Gross margin</small><b>31.4%</b><i class="up">▲ 1.2 pts</i></div>
    <div><small>Cash on hand</small><b>$96.8k</b><i class="up">▲ $12.4k</i></div>
    <div><small>Days to collect</small><b>34</b><i class="dn">▼ 9 days</i></div>
  </div>
  <div class="rp-chart"><div class="rp-h"><span>13-week cash forecast</span><span class="lg"><i style="background:#2d9b9d"></i>Actual <i style="background:#C9A86A"></i>Forecast</span></div>${chart}</div>
  <ul class="rp-notes"><li><b>What changed:</b> collections improved after weekly follow-ups.</li><li><b>Watch:</b> software costs up 18% vs. budget; two unused subscriptions flagged.</li></ul>
</figure>`;


/* ---------- page-specific extras (kept as exact strings) ---------- */
// Home: loads published client quotes from Supabase public.case_studies; the section stays hidden when there are none.
const HOME_TAIL = "<script src=\"/config.js\"></script>\n<script src=\"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2\"></script>\n<script>\n/* Client quotes render only when published rows exist in public.case_studies.\n   Nothing is invented: an empty table leaves the section hidden. */\n(async function(){\n  if(!window.FI_CONFIG || !FI_CONFIG.supabaseUrl) return;\n  try{\n    const sb = window.supabase.createClient(FI_CONFIG.supabaseUrl, FI_CONFIG.supabaseAnonKey);\n    const {data,error} = await sb.from('case_studies')\n      .select('client_label,sector,headline_metric,story,quote,quote_author,sort')\n      .order('sort',{ascending:true});\n    if(error || !data || !data.length) return;\n    const esc = s => String(s==null?'':s).replace(/[&<>\"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));\n    document.getElementById('csList').innerHTML = data.map(c => `\n      <article class=\"cs-card\">\n        ${c.quote ? `<blockquote>“${esc(c.quote)}”</blockquote>` : `<p style=\"margin:0;font-size:16px;line-height:1.6\">${esc(c.story||'')}</p>`}\n        ${c.headline_metric ? `<div class=\"cs-metric\">${esc(c.headline_metric)}</div>` : ''}\n        <div class=\"cs-meta\">${esc(c.client_label)}${c.quote_author ? ' · '+esc(c.quote_author) : ''}</div>\n      </article>`).join('');\n    document.getElementById('csSec').hidden = false;\n  }catch(e){ /* stay hidden */ }\n})();\n</script>";
// Contact: enquiry form styles, form markup (inside the closing band) and the submit script (Supabase rpc submit_enquiry).
const CONTACT_STYLE = "<style>\n.cform{max-width:620px;margin-top:26px;text-align:left}\n.cf-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}\n.cform input,.cform textarea{width:100%;padding:13px 15px;border-radius:12px;border:1px solid rgba(0,0,0,.18);font:inherit;background:#fff;color:inherit}\n.cform textarea{resize:vertical;min-height:110px}\n.cf-actions{display:flex;align-items:center;gap:14px;margin-top:12px;flex-wrap:wrap}\n.cf-note{font-size:14px;opacity:.7}\n.cf-msg{margin-top:12px;font-size:15px;font-weight:600}\n@media(max-width:640px){.cf-row{grid-template-columns:1fr}}\n</style>";
const CONTACT_FORM = "  <form class=\"cform\" id=\"cform\" onsubmit=\"return sendEnquiry(event)\">\n    <div class=\"cf-row\">\n      <input name=\"name\" autocomplete=\"name\" placeholder=\"Your name\">\n      <input name=\"email\" type=\"email\" required autocomplete=\"email\" placeholder=\"you@company.com\">\n    </div>\n    <textarea name=\"message\" rows=\"4\" required minlength=\"10\" placeholder=\"What are you trying to fix? A sentence or two is enough.\"></textarea>\n    <div class=\"cf-actions\"><button class=\"cta\" type=\"submit\">Send message</button><span class=\"cf-note\">or use the booking link above</span></div>\n    <p class=\"cf-msg\" id=\"cf-msg\" role=\"status\" aria-live=\"polite\"></p>\n  </form>";
const CONTACT_TAIL = "<script src=\"/config.js\"></script>\n<script src=\"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2\"></script>\n<script>\nasync function sendEnquiry(e){\n  e.preventDefault();\n  const f = e.target, btn = f.querySelector('button'), msg = document.getElementById('cf-msg');\n  const name = f.elements['name'].value.trim(), email = f.elements['email'].value.trim(), text = f.elements['message'].value.trim();\n  btn.disabled = true; btn.textContent = 'Sending…'; msg.textContent = '';\n  try {\n    const sb = window.supabase.createClient(FI_CONFIG.supabaseUrl, FI_CONFIG.supabaseAnonKey);\n    const { data, error } = await sb.rpc('submit_enquiry', { p_name: name, p_email: email, p_message: text });\n    if (error) throw error;\n    if (!data || !data.ok) throw new Error((data && data.error) || 'Could not send that.');\n    f.innerHTML = '<p class=\"cf-msg\">Thank you — your message is with me. I reply within one business day.</p>';\n  } catch (err) {\n    msg.textContent = err.message || 'Could not send just now. Email yacoub@mohamedyacoub.com instead.';\n    btn.disabled = false; btn.textContent = 'Send message';\n  }\n  return false;\n}\n</script>";

/* ================= HOME ================= */
page({
  file: 'index.html', url: '/', cur: '/', tail: HOME_TAIL,
  title: 'QuickBooks bookkeeping &amp; Business Partner CFO for SMEs | Finance Insights',
  desc: 'Accurate books, clear numbers, confident decisions for growing SMEs. QuickBooks Online bookkeeping, monthly close, reporting and Business Partner CFO support from $900/month. Book a free Health Check.',
  ld: org,
  body: `
<section class="hero home"><div class="wrap split">
  <div>
    <span class="eyebrow">QuickBooks bookkeeping &amp; Business Partner CFO</span>
    <h1>Accurate books, clear numbers, <span>confident decisions</span> for growing SMEs</h1>
    <p class="lead">Accounting, financial planning and automation for growing small and mid-sized businesses. Accurate books every month, and the insight to act on them.</p>
    <div class="actions">${bookBtn()}<a class="ghost" href="/services/">See services &amp; pricing</a></div>
    <p class="note">Free and no obligation: a 30-minute call, a read-only review and a written summary of your books.</p>
  </div>
  ${report}
</div></section>

<section class="proof" id="results" aria-labelledby="proof-h"><div class="wrap">
  <h2 id="proof-h" class="sr">Results</h2>
  <div class="proof-row">
    <div><b>~$10M</b><span>recovered for our clients</span></div>
    <div><b>10 → 3 days</b><span>to close the month</span></div>
    <div><b>5×</b><span>stronger cash flow</span></div>
    <div><b>~40K</b><span>entries reconciled</span></div>
  </div>
  <p class="proof-note">Anonymised results for our US car dealership clients · <a href="/how-it-works/#client-story">Read the client story →</a> · <a href="/dealerships/">Accounting for dealerships →</a></p>
  ${QUOTE}
</div></section>

<section class="sec"><div class="wrap">
  <span class="eyebrow">Sound familiar?</span>
  <h2>When the books run late, every decision is a guess</h2>
  <p class="intro">Most growing businesses don’t have a numbers problem. They have a visibility problem: the books are weeks behind, reports arrive as raw spreadsheets, and nobody explains what changed or why.</p>
  <div class="card pains">${tick(['Profit looks healthy, yet cash keeps running short', 'Unpaid invoices sit uncollected for months', 'Rising and duplicate costs go unnoticed', 'Year-end, tax advisor and bank requests turn into a scramble'], 'bad cols')}</div>
  <p class="bridge">The fix isn’t another app. It’s one person who owns your numbers from the first entry to the final decision.</p>
</div></section>
<section class="sec alt"><div class="wrap">
  <span class="eyebrow">The proof</span>
  <h2>What changing the books actually changed</h2>
  <p class="intro">Not a promise — the numbers from the dealership books I run.</p>
  <div class="grid g3">
    <div class="stat"><b>10 → 3</b><span>days to close the month, with a P&amp;L review every month</span></div>
    <div class="stat"><b>~40K</b><span>entries recorded and reconciled</span></div>
    <div class="stat"><b>~$10M</b><span>recovered for clients</span></div>
  </div>
  <p class="intro" style="margin-top:22px"><a href="/how-it-works/#client-story" style="color:var(--gold-d);font-weight:700">Read the full client story →</a></p>
  <div class="trustrow">
    <span>MBA-qualified</span><span>QuickBooks Online</span><span>Senior review of every close</span><span>Fixed monthly fee</span>
  </div>
</div></section>
<section class="sec" id="csSec" hidden><div class="wrap">
  <span class="eyebrow">In their words</span>
  <h2>What clients say</h2>
  <div class="grid g3" id="csList"></div>
</div></section>

<section class="sec alt"><div class="wrap">
  <span class="eyebrow">The solution</span>
  <h2>One partner for your entire finance function</h2>
  <p class="intro">Instead of juggling a bookkeeper, a consultant and a pile of spreadsheets, you get one accountable partner who runs the full accounting cycle and turns it into decisions.</p>
  <div class="grid g4">
    <div class="card">${icon('ledger')}<h3>Accurate books</h3><p>The full accounting cycle in QuickBooks Online: recording, reconciliations, accruals, payables and receivables, and a clean monthly close.</p></div>
    <div class="card">${icon('chart')}<h3>Clear insight</h3><p>A plain-language monthly report and KPI dashboard: margins, spending, collections, cash, and what changed and why.</p></div>
    <div class="card">${icon('forecast')}<h3>A plan ahead</h3><p>Annual budget, budget vs. actual, a rolling 13-week cash forecast and scenarios for hires, prices, expansion or financing.</p></div>
    <div class="card">${icon('auto')}<h3>Less manual work</h3><p>Bank rules, receipt and bill capture, invoice reminders, approval flows and reports that refresh themselves.</p></div>
  </div>
</div></section>

<section class="sec"><div class="wrap">
  <span class="eyebrow">Your first step</span>
  <h2>It starts with a free Financial Health Check</h2>
  <p class="intro">Before you commit to anything, I review your books. You leave with a short written summary of what is working, where the gaps are, and what to fix first.</p>
  ${steps3}
  <p class="more"><a class="link" href="/how-it-works/">See what happens in your first 90 days →</a></p>
</div></section>

<section class="sec alt"><div class="wrap">
  <span class="eyebrow">Then, a plan that fits</span>
  <h2>Fixed monthly fees, no hourly surprises</h2>
  <p class="intro">After the Health Check, you choose the level of support you need. Prices in USD, confirmed on your real accounts and volume. Pay annually and save 8%.</p>
  <div class="grid g3 mini">
    <a class="card" href="/services/#plans"><h3>Core Books</h3><div class="price">$900<small>/mo</small></div><p>Accurate, on-time books for owner-run businesses.</p></a>
    <a class="card pop" href="/services/#plans"><span class="badge">Most popular</span><h3>Control</h3><div class="price">$1,600<small>/mo</small></div><p>Books, monthly insights and a cash forecast for growing SMEs.</p></a>
    <a class="card" href="/services/#plans"><h3>Finance Partner</h3><div class="price">$3,200<small>/mo</small></div><p>Books plus CFO-level planning for growth, financing or expansion.</p></a>
  </div>
  <p class="more"><a class="link" href="/services/">Compare what each plan includes →</a></p>
</div></section>

<section class="sec"><div class="wrap">
  <span class="eyebrow">Who you’ll work with</span>
  <h2>Hi, I’m Yacoub</h2>
  <div class="about">
    ${PHOTO}
    <div>
      <p>I’m a Business Partner CFO with a background in FP&amp;A and financial reporting. I run the books and financial planning for US car dealerships in QuickBooks Online, and I bring years of reporting, budgeting and close experience to every client.</p>
      <p>You work with me directly: one point of contact who knows your business, books closed on a fixed schedule, and reports in plain language.</p>
      ${credStrip}
      <p class="more"><a class="link" href="/contact/#about">More about me →</a></p>
    </div>
  </div>
</div></section>

${nextStep('/how-it-works/', 'How it works', 'From messy books to a clear plan in 90 days', 'Walk through the Health Check, your first 90 days, and the results clients have seen.')}</div></section>`,
});

/* ================= SERVICES ================= */
const plan = o => `<div class="plan${o.pop ? ' pop' : ''}">${o.pop ? '<span class="badge">Most popular</span>' : ''}
      <h3>${o.name}</h3><p class="for">${o.for}</p>
      <div class="price">${o.price}<small>/mo</small></div><div class="annual">${o.annual}/mo paid annually (save 8%)</div>
      <div class="limits"><div><span>Bank, card &amp; loan accounts</span><b>up to ${o.acc}</b></div><div><span>Transactions / month</span><b>up to ${o.tx}</b></div><div><span>Review meetings</span><b>${o.meet}</b></div><div><span>Automation workflows</span><b>${o.auto}</b></div></div>
      <ul class="ticks">${o.items.map(([t, y]) => `<li${y ? '' : ' class="no"'}>${y ? '' : '<span class="sr">Not included: </span>'}${t}</li>`).join('')}</ul>
      ${bookBtn('Book your free Health Check')}
    </div>`;
const feats = lvl => [
  ['Bookkeeping, reconciliations &amp; monthly close', 1], ['P&amp;L, balance sheet &amp; cash flow statement', 1], ['Senior review of every close', 1],
  ['Payables, receivables &amp; payroll coordination', lvl >= 2], ['Monthly insights report &amp; KPI dashboard', lvl >= 2], ['Budget vs. actual &amp; 13-week cash forecast', lvl >= 2],
  ['Annual budget, 12-month forecast &amp; scenarios', lvl >= 3], ['Margin, pricing &amp; profitability analysis', lvl >= 3], ['Bank, lender &amp; investor reporting packs', lvl >= 3],
];
const svcCrumb = [['/services/', 'Services & pricing']];
page({
  file: 'services/index.html', url: '/services/', cur: '/services/',
  title: 'Bookkeeping &amp; CFO services and pricing for SMEs | Finance Insights',
  desc: 'QuickBooks bookkeeping and Business Partner CFO plans for SMEs: Core Books $900, Control $1,600, Finance Partner $3,200 per month. $500 setup fee. 8% off annually. Fixed-price clean-up, setup, automation and forecasting projects.',
  ld: [{ ...org, hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Monthly plans', itemListElement: [['Core Books', 900], ['Control', 1600], ['Finance Partner', 3200]].map(([n, p]) => ({ '@type': 'Offer', name: n, price: p, priceCurrency: 'USD', priceSpecification: { '@type': 'UnitPriceSpecification', price: p, priceCurrency: 'USD', unitText: 'MONTH' } })) } }, crumbLD(svcCrumb)],
  body: `
<section class="hero page"><div class="wrap">
  ${crumbs(svcCrumb)}
  <span class="eyebrow">Services &amp; pricing</span>
  <h1>Choose the level of support you need</h1>
  <p class="lead">Fixed monthly fees with clear limits, no hourly surprises. Prices in USD. Your final fee is confirmed after a free review of your books and volume.</p>
  <ol class="path" aria-label="How clients usually start">
    <li><b>1 · Free Health Check</b><span>30-minute call and a written summary</span></li>
    <li><b>2 · Clean-up, if needed</b><span>a fixed-price project to get the books right</span></li>
    <li><b>3 · Monthly plan</b><span>keep them accurate and turn them into decisions</span></li>
  </ol>
  <div class="actions">${bookBtn()}</div>
</div></section>

<section class="sec" id="plans"><div class="wrap">
  <span class="eyebrow">Monthly plans</span>
  <h2>Three plans, one accountable partner</h2>
  <p class="intro">Every plan includes accurate bookkeeping in QuickBooks Online and a senior review of every monthly close. <strong>Pay annually and save 8%.</strong></p>
  <div class="plans">
    ${plan({ name: 'Core Books', for: 'Owner-run businesses that need accurate, on-time books — and nothing they won\'t use', price: '$900', annual: '$828', tx: '150', acc: '4', meet: 'Quarterly, 30 min', auto: 'Bank rules', items: feats(1) })}
    ${plan({ name: 'Control', pop: 1, for: 'Growing SMEs that want insight and control of cash', price: '$1,600', annual: '$1,472', tx: '400', acc: '6', meet: 'Monthly, 30 min', auto: '1 per quarter', items: feats(2) })}
    ${plan({ name: 'Finance Partner', for: 'Established SMEs planning growth, financing or expansion', price: '$3,200', annual: '$2,944', tx: '1,000', acc: '12', meet: 'Monthly, 60 min', auto: '1 per month', items: feats(3) })}
  </div>
  <p class="callout">Your plan is set on your accounts, entities and volume at the free Health Check. If your business grows past a plan’s limits, we move you to the next plan or agree a fair add-on before any extra work starts.</p>
</div></section>

<section class="sec alt" id="projects"><div class="wrap">
  <span class="eyebrow">Fixed-price projects</span>
  <h2>Books behind or messy? Start with a clean-up</h2>
  <p class="intro">If the Health Check shows the books need work first, a fixed-price project gets them right. Then your monthly plan keeps them that way.</p>
  <div class="table"><table>
    <thead><tr><th scope="col">Project</th><th scope="col">Price</th></tr></thead>
    <tbody>
      <tr><td>QuickBooks clean-up or catch-up <small>(depends on months behind and volume)</small></td><td>$1,000–$4,000</td></tr>
      <tr><td>QuickBooks setup or migration</td><td>$750–$2,000</td></tr>
      <tr><td>AI &amp; automation build</td><td>$1,500–$5,000</td></tr>
      <tr><td>Budget, forecast or lender pack</td><td>$2,500–$5,000</td></tr>
    </tbody></table></div>
  <p class="small">Paid by milestone: 50% at kickoff, 30% at midpoint, 20% at handover. The final price is fixed in writing before we start.</p>
  <div class="grid g2">
    <div class="card"><h3>Simple terms</h3>${tick(['Monthly plans: 3-month minimum, then month to month', 'Pay annually and save 8%, on a 12-month term', 'One-time setup fee of $500, credited against month 4 if you stay three months', 'Upgrade or downgrade any month', 'Small requests outside your plan are quoted in advance, from $75/hour'])}</div>
    <div class="card"><h3>Regional pricing</h3><p>Prices shown are standard rates for North America and Europe (in USD or EUR). For businesses in the Gulf, Egypt and the wider Middle East, a regional price list is available. Ask for it when you book your Health Check.</p></div>
  </div>
  <div class="notice"><h3>What’s not included</h3><p>I don’t provide tax advice or tax filings, including income or corporate tax, VAT, sales tax or Zakat, and I don’t provide audit or assurance services. Instead, I keep your books accurate and tax-ready, and give your tax advisor or auditor the reports and schedules they need, on time.</p></div>
</div></section>

${nextStep('/contact/', 'About &amp; contact', 'Meet the person behind your numbers', 'Learn about my background, then book your free Health Check or send me an email.')}`,
});

/* ================= HOW IT WORKS ================= */
const FAQ = [
  ['Do I need to use QuickBooks Online?', 'All monthly plans run on QuickBooks Online. If you use another system, or QuickBooks Desktop, I can move you with a fixed-price QuickBooks setup or migration project ($750–$2,000) before the monthly plan starts.'],
  ['How do you keep my financial data secure?', 'I work under strict confidentiality and use secure, read-only access wherever possible, starting with the Health Check. You stay the owner of your QuickBooks company and your bank accounts, and you can remove my access at any time. See the privacy policy for details.'],
  ['Is there a minimum contract?', 'Monthly plans have a 3-month minimum, then run month to month. You can upgrade or downgrade any month, and paying annually saves 10%.'],
  ['What happens in the first 90 days?', 'Days 1–30 make the books accurate, days 31–60 deliver your first insights report and quick wins, and days 61–90 add a budget, a 13-week cash forecast and the first automations.'],
  ['My books are behind or messy. Can you still help?', 'Yes. Most clients start with a fixed-price clean-up or catch-up project ($1,000–$4,000, depending on months behind and volume), then move to a monthly plan to keep the books accurate.'],
  ['Do you handle tax, VAT or Zakat?', 'No. I don’t provide tax advice or filings, including VAT, sales tax and Zakat, or audit services. I keep your books tax-ready and give your tax advisor or auditor the reports and schedules they need, on time.'],
  ['Which regions do you work with?', 'Clients in North America, Europe and the Middle East, across time zones. Standard prices are in USD or EUR, and a regional price list is available for the Gulf, Egypt and the wider Middle East.'],
];
const hiwCrumb = [['/how-it-works/', 'How it works']];
page({
  file: 'how-it-works/index.html', url: '/how-it-works/', cur: '/how-it-works/',
  title: 'How it works: Health Check, 90-day plan &amp; FAQ | Finance Insights',
  desc: 'How working with Finance Insights works: a free Financial Health Check, then a 90-day plan to get accurate QuickBooks books, monthly insights, a cash forecast and automation. Client results and FAQ.',
  ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, crumbLD(hiwCrumb)],
  body: `
<section class="hero page"><div class="wrap">
  ${crumbs(hiwCrumb)}
  <span class="eyebrow">How it works</span>
  <h1>Value from the first month, a clear plan by day 90</h1>
  <p class="lead">Three steps: a free Health Check, a focused first 90 days, then a steady monthly rhythm. Each one builds on clean, accurate data.</p>
  <div class="actions">${bookBtn()}</div>
</div></section>

<section class="sec"><div class="wrap">
  <span class="eyebrow">Why it matters</span>
  <h2>Your books are the dashboard of your business</h2>
  <p class="intro">Every decision about hiring, pricing, stock, loans and growth rests on your numbers. When the recording is late or inaccurate, you are steering with a broken dashboard.</p>
  <div class="grid g2">
    <div class="card"><h3>When the books are inaccurate</h3>${tick(['Profit looks healthy while cash runs short', 'Unpaid invoices sit uncollected for months', 'Duplicate, unused or rising costs go unnoticed', 'Margins by product, service or location are unknown', 'Tax filings, VAT and audits become stressful and costly', 'Banks and investors don’t trust the numbers'], 'bad')}</div>
    <div class="card"><h3>When the books are accurate</h3>${tick(['You know exactly where every dollar comes from and goes', 'You see who owes you, and collect faster', 'You spot spending leaks and cut them early', 'You know which offers and customers really make money', 'Year-end, tax advisor and lender requests are calm and quick', 'You plan growth with a budget and cash forecast you trust'])}</div>
  </div>
</div></section>

<section class="sec alt"><div class="wrap">
  <span class="eyebrow">Step 1 · Free</span>
  <h2>Your free Financial Health Check</h2>
  <p class="intro">Moving from the first picture to the second starts with an honest look at where your books stand today.</p>
  ${steps3}
</div></section>

<section class="sec" id="90-days"><div class="wrap">
  <span class="eyebrow">Step 2 · Days 1–90</span>
  <h2>Your first 90 days</h2>
  <p class="intro" style="margin-bottom:24px">Once you choose a plan, we work in three phases. You see value from the first month.</p>
  <div class="phase"><div><div class="when">Days 1–30</div><h3>Get it right</h3></div><div>${tick(['Review and clean up the existing books, chart of accounts and opening balances', 'Reconcile every bank, card and loan account', 'Set up bank rules, receipt capture and a monthly close calendar'])}<p class="get">You get: an accurate set of financial statements you can trust, often for the first time.</p></div></div>
  <div class="phase"><div><div class="when">Days 31–60</div><h3>See clearly</h3></div><div>${tick(['First monthly insights report and KPI dashboard', 'Receivables review: who owes what, and a collections plan', 'Spending review: duplicate, unused and rising costs flagged'])}<p class="get">You get: a clear picture of how you earn, spend and collect, and a list of quick wins.</p></div></div>
  <div class="phase"><div><div class="when">Days 61–90</div><h3>Plan &amp; automate</h3></div><div>${tick(['Budget and 13-week cash forecast', 'Margin analysis by product, service, customer or location', 'First automations live: invoice reminders, approvals, self-refreshing reports'])}<p class="get">You get: a plan for growth, fewer manual hours, and early warning on cash gaps.</p></div></div>
  <p class="callout"><strong>After 90 days</strong> the books close on time every month, you review one clear report, and decisions about pricing, hiring and spending are made on real numbers.</p>
</div></section>

<section class="sec alt"><div class="wrap">
  <span class="eyebrow">Step 3 · Every month after</span>
  <h2>A steady monthly rhythm</h2>
  <p class="intro">After 90 days, the hard work is done. From then on, every month looks like this.</p>
  ${tick(['Books closed and reported on a fixed schedule every month', 'One point of contact who knows your business', 'Plain-language reports, not just spreadsheets', 'Strict confidentiality and secure, read-only access where possible', 'Work across time zones for clients in North America, Europe and the Middle East'])}
</div></section>

<section class="sec dark" id="client-story"><div class="wrap">
  <span class="eyebrow">The proof · Client story</span>
  <h2>How we helped US car dealerships take control of their numbers</h2>
  <p class="intro">Dealerships are among the hardest businesses to account for: high volume, inventory, floor plan financing and thin margins. Here is what changed when we took over their books.</p>
  <div class="grid g3">${STATS6.map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
  <div class="story">
    <div><h3>The challenge</h3><p>A large volume of transactions, a 10-day monthly close, cash that was hard to see and plan, and manual processes that slowed every step.</p></div>
    <div><h3>What we did</h3><p>Reconciled around 40,000 entries, set a close calendar with monthly P&amp;L reviews, put controls on every area of the books, automated repetitive work and tightened inventory management.</p></div>
    <div><h3>The result</h3><p>Around $10M recovered, close cut from 10 days to 3, stronger cash flow, faster processes and tax-ready statements their advisors rely on.</p></div>
  </div>
  ${QUOTE}
  <p class="fine">Results are anonymised and come from current US car dealership clients.</p>
</div></section>



<section class="sec" id="faq"><div class="wrap">
  <span class="eyebrow">FAQ</span>
  <h2>Common questions</h2>
  <div class="faq">${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a.replace('the privacy policy', '<a class="link" href="/privacy/">the privacy policy</a>')}</p></details>`).join('\n    ')}</div>
</div></section>

${nextStep('/services/', 'Services &amp; pricing', 'Choose the level of support you need', 'Compare the three monthly plans and the fixed-price projects, with clear limits and no hourly surprises.')}`,
});

/* ================= CONTACT ================= */
const ctCrumb = [['/contact/', 'About & contact']];
page({
  file: 'contact/index.html', url: '/contact/', cur: '/contact/', head: CONTACT_STYLE, band: CONTACT_FORM, tail: CONTACT_TAIL,
  title: 'Contact &amp; about Mohamed Yacoub | Finance Insights',
  desc: 'Book a free Financial Health Check or email Mohamed Yacoub, Business Partner CFO for SMEs using QuickBooks Online. Background, credentials and LinkedIn.',
  ld: [{ '@context': 'https://schema.org', '@type': 'Person', name: 'Mohamed Yacoub', url: SITE + '/contact/', email: EMAIL, sameAs: [LI], jobTitle: 'Business Partner CFO', alumniOf: 'Helwan University' }, crumbLD(ctCrumb)],
  body: `
<section class="hero page"><div class="wrap">
  ${crumbs(ctCrumb)}
  <span class="eyebrow">Contact</span>
  <h1>Let’s talk about your numbers</h1>
  <p class="lead">Book a time directly, or send me an email. I’ll prepare your free Financial Health Check.</p>
  <div class="contact">
    <dl>
      <dt>Book</dt><dd><a href="${BOOK}" target="_blank" rel="noopener">Book your free Health Check →</a></dd>
      <dt>Email</dt><dd><a href="mailto:${EMAIL}">${EMAIL}</a></dd>
      <dt>LinkedIn</dt><dd><a href="${LI}" target="_blank" rel="noopener">linkedin.com/in/mohamedryacoub</a></dd>
      <dt>Newsletter</dt><dd><a href="${NEWS}">Finance Insights</a></dd>
    </dl>
    <div><div class="actions" style="margin-top:0">${bookBtn()}</div><p class="note">Clients in North America, Europe and the Middle East, across time zones.</p></div>
  </div>
</div></section>

<section class="sec" id="about"><div class="wrap">
  <span class="eyebrow">About Yacoub</span>
  <h2>A Business Partner CFO who turns books into decisions</h2>
  <div class="about">
    ${PHOTO}
    <div>
      <h3>Mohamed Yacoub</h3>
      <p class="role">Business Partner CFO · Finance Insights</p>
      <p>I manage the books for car dealerships in the United States: their QuickBooks Online, the full accounting cycle and their financial planning. For those clients we reconciled around 40,000 entries, recovered around $10M and cut the monthly close from 10 days to 3.</p>
      <p>My background is FP&amp;A and financial reporting: budgeting, forecasting and cash flow planning, monthly management reporting, month-end and year-end close, balance sheet reconciliations and audit support. I also build Power BI dashboards and automations, and I’ve implemented and migrated finance systems, so your reporting can refresh itself.</p>
      <p>I also write <a class="link" href="${NEWS}">Finance Insights</a>, a newsletter on FP&amp;A, controls, month-end close and AI in finance.</p>
      ${credStrip}
      <p class="langs">Arabic (native) · English (C2)</p>
      <p class="more"><a class="link" href="${LI}" target="_blank" rel="noopener">View my LinkedIn profile →</a></p>
    </div>
  </div>
</div></section>`,
});

/* ================= CAR DEALERSHIPS ================= */
// No prices on this page on purpose: the dealership fee is set on volume at the free Health Check.
const DEAL_FAQ = [
  ['Do you work with dealerships on QuickBooks?', 'Yes. I run the books for US car dealerships in QuickBooks Online today: deal and funding posting, floor plan, vehicle costs and department P&amp;Ls.'],
  ['Can you work from our DMS?', 'I work from your DMS reports and deal jackets and post them to QuickBooks. We confirm the exact setup during the free Health Check.'],
  ['How is the monthly fee set?', 'On your volume: vehicles sold, transactions and accounts per month. You get a fixed monthly fee in writing after the Health Check, and a fixed-price quote if the books need a clean-up first.'],
  ['Do you file taxes?', 'No. I don’t provide tax advice, tax filings or audits. I keep your books accurate and tax-ready and give your CPA the reports and schedules they need, on time.'],
];
const dealCrumb = [['/dealerships/', 'Car dealerships']];
page({
  file: 'dealerships/index.html', url: '/dealerships/', cur: '/dealerships/',
  title: 'Car dealership bookkeeping &amp; accounting in QuickBooks | Finance Insights',
  desc: 'Dealership accounting in QuickBooks Online: deal and funding posting, floor plan reconciliation, vehicle-level gross, a 3-day close and a Business Partner CFO. Book a free dealership Health Check.',
  ld: [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: DEAL_FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, crumbLD(dealCrumb)],
  body: `
<section class="hero page"><div class="wrap">
  ${crumbs(dealCrumb)}
  <span class="eyebrow">For car dealerships on QuickBooks</span>
  <h1>Know your true gross. Close in days. Grow with confidence.</h1>
  <p class="lead">Accounting, financial planning and automation for car dealerships. Accurate books every month, from deal posting to floor plan, and the insight to act on them.</p>
  <div class="actions">${bookBtn('Book your free dealership Health Check')}<a class="ghost" href="#results">See client results</a></div>
</div></section>

<section class="sec"><div class="wrap">
  <span class="eyebrow">Why it matters</span>
  <h2>Dealership books need dealership discipline</h2>
  <p class="intro">Small posting errors add up fast across hundreds of deals. Every decision about what to buy, how to price, when to wholesale and how much to borrow rests on your numbers.</p>
  <div class="grid g2">
    <div class="card"><h3>When the books are inaccurate</h3>${tick(['Floor plan balances don’t match the lender’s statement', 'Deals funded late, and contracts in transit not tracked', 'Recon, transport and auction costs missing from the unit, so gross looks better than it is', 'Aged inventory hides cash sitting on the lot', 'Month-end takes weeks, and the numbers still aren’t trusted'], 'bad')}</div>
    <div class="card"><h3>When the books are accurate</h3>${tick(['True front and back gross for every vehicle', 'Floor plan reconciled to the lender every month', 'Funding tracked from contract to cash', 'Inventory ageing you can act on before it costs you', 'Department P&amp;Ls for sales, service and parts, and a fast close'])}</div>
  </div>
</div></section>

<section class="sec alt"><div class="wrap">
  <span class="eyebrow">What I deliver</span>
  <h2>One partner for your dealership’s finance</h2>
  <p class="intro">Instead of juggling a bookkeeper, an accountant and a consultant, you get one accountable partner who knows how a dealership’s books work, from deal jacket to financial statement.</p>
  <div class="grid g4">
    <div class="card">${icon('ledger')}<h3>Books &amp; close</h3><p>Deal posting, funding, floor plan and bank reconciliations, vehicle costs capitalised to each unit, payables and receivables, and a clean monthly close.</p></div>
    <div class="card">${icon('chart')}<h3>Dealer dashboard</h3><p>Units sold, gross per vehicle, inventory ageing, floor plan exposure and cash position, with a monthly review call.</p></div>
    <div class="card">${icon('forecast')}<h3>Budget &amp; forecast</h3><p>Annual budget, budget vs. actual, a 13-week cash forecast and scenarios for inventory, hiring, expansion or financing.</p></div>
    <div class="card">${icon('auto')}<h3>Automation</h3><p>Bank rules, deal and funding workflows, bill capture and reports that refresh themselves, built around your DMS and QuickBooks.</p></div>
  </div>
</div></section>

<section class="sec dark" id="results"><div class="wrap">
  <span class="eyebrow">Results</span>
  <h2>What changed for our US dealership clients</h2>
  <p class="intro">High volume, inventory, floor plan financing and thin margins. Here is what happened when we took over their books.</p>
  <div class="grid g3">${STATS6.map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
  ${QUOTE}
  <p class="fine">Results are anonymised and come from current US car dealership clients. <a class="link" href="/how-it-works/#client-story">Read the full client story →</a></p>
</div></section>

<section class="sec"><div class="wrap">
  <span class="eyebrow">How we start</span>
  <h2>A free dealership Health Check</h2>
  <p class="intro">Before you commit to anything, I review your books. You get a written summary, a fixed-price clean-up quote if the books need it, and a fixed monthly fee set on your volume.</p>
  ${steps3}
  <p class="more"><a class="link" href="/how-it-works/#90-days">See what happens in your first 90 days →</a></p>
</div></section>

<section class="sec alt" id="faq"><div class="wrap">
  <span class="eyebrow">FAQ</span>
  <h2>Dealership questions</h2>
  <div class="faq">${DEAL_FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n    ')}</div>
</div></section>

${nextStep('/contact/', 'About &amp; contact', 'Meet the person behind your numbers', 'Learn about my background, then book your free Health Check or send me an email.')}`,
});

/* ================= PRIVACY ================= */
const pvCrumb = [['/privacy/', 'Privacy']];
page({
  file: 'privacy/index.html', url: '/privacy/', cur: '',
  title: 'Privacy policy | Finance Insights',
  desc: 'How Finance Insights by Mohamed Yacoub collects, uses and protects personal and financial information.',
  ld: crumbLD(pvCrumb),
  body: `
<section class="hero page"><div class="wrap">
  ${crumbs(pvCrumb)}
  <span class="eyebrow">Privacy</span>
  <h1>Privacy policy</h1>
  <p class="lead">How I collect, use and protect your information. Last updated: December 2026.</p>
</div></section>

<section class="sec"><div class="wrap prose-lite">
  <h2>Who I am</h2>
  <p>This website and the services on it are provided by Mohamed Yacoub, trading as Finance Insights (“I”, “me”). For any privacy question, email <a class="link" href="mailto:${EMAIL}">${EMAIL}</a>.</p>

  <h2>What I collect</h2>
  <ul class="ticks">
    <li><strong>When you book a call:</strong> your name, email, phone number if you give it, and anything you write in the booking form. Bookings are handled by Microsoft Bookings, under Microsoft’s own privacy terms.</li>
    <li><strong>When you email me:</strong> your message and contact details.</li>
    <li><strong>When you become a client:</strong> the financial records needed to do the work, such as access to your QuickBooks Online company, bank and card statements, invoices and receipts.</li>
    <li><strong>When you visit this site:</strong> if you accept cookies, the site uses Google Analytics to count visits and see which pages are read. Google Analytics then receives your IP address and basic device and browser information. I only see totals, not who you are. The site also loads fonts from Google Fonts, which receives your IP address, and the newsletter section may store your light or dark theme choice in your browser.</li>
  </ul>

  <h2 id="cookies">Cookies and analytics</h2>
  <p>With your consent, this site uses Google Analytics cookies to count visits and see which pages are read. Until you click “Accept”, no analytics cookies are set. Google may still receive basic, cookieless signals (such as that a page was loaded) so visits can be estimated without identifying you. No advertising cookies are used.</p>
  <p>Your choice is saved in your browser. You can change it at any time with <a class="link" href="/privacy/#cookies" data-cookie-settings>Cookie settings</a>, also linked at the bottom of every page.</p>

  <h2>How I use it</h2>
  <p>Only to answer you, prepare your Health Check, deliver the services you engage me for, and send invoices. I don’t sell your information, and I don’t use your financial data for anything except your engagement.</p>

  <h2>How I protect your financial data</h2>
  <ul class="ticks">
    <li>Strict confidentiality on everything I see.</li>
    <li>Read-only access wherever possible, including for the Health Check.</li>
    <li>You stay the owner of your QuickBooks company and bank accounts, and you can remove my access at any time.</li>
    <li>I share reports with your tax advisor, auditor, bank or investors only when you ask me to.</li>
  </ul>

  <h2>How long I keep it</h2>
  <p>For as long as we work together, and afterwards only as long as needed for legal and accounting records. When the engagement ends, you can ask me to return or delete your records, except what I must keep by law.</p>

  <h2>Your rights</h2>
  <p>You can ask to see, correct or delete the personal information I hold about you, or object to how it is used. Email <a class="link" href="mailto:${EMAIL}">${EMAIL}</a> and I’ll reply within 30 days.</p>

  <h2>Changes</h2>
  <p>If this policy changes, the new version will be posted on this page with a new date.</p>
</div></section>`,
});

console.log('Client pages written to', path.resolve(ROOT));
