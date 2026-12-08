# Website & admin: what to improve, in the order I'd do it

Audited 8 Dec against the live code (not a wishlist — each item names what is
actually missing today). Effort is my estimate for you building it, not for me.

## What's already good — leave it alone

- Sitemap and robots are right: `/sitemap.xml` returns 19 URLs, `/admin/` is
  disallowed, and the build script regenerates it.
- Responsive: the site has breakpoints at 980/640/440px, the admin at
  1250/1000/860px, and both set a viewport. Mobile is not an afterthought.
- Performance is a non-issue: 18KB homepage HTML, one external request (GA).
- Structured data exists where it matters: ProfessionalService + OfferCatalog on
  the homepage and services, FAQPage on how-it-works, BreadcrumbList on services.
- The admin already surfaces send failures (`not sent: <error>`) and guards
  against double-send by claiming the row before sending.

---

## Admin — 6 improvements

### A1. Show the reply, not just the word "Replied"  (1–2 hours)
When a lead replies, `reply_events` now stores the subject, the snippet and the
time — but `assets/clients.js` never reads that table. So the Replied tab tells
you *that* someone answered, then you go to Outlook to find out *what* they said.

Render the snippet on the lead card with a "Open in Outlook" link. This is the
one item that closes the loop on the work already done, and it removes a context
switch from your most time-sensitive moment.

### A2. A Telegram digest of the queue  (1 hour)
You have 43 drafts waiting and no signal about them. A daily 08:30 message —
"12 drafts ready to send · 3 replies waiting · 2 calls this week" — reuses the
cron job and bot already running. Cheap, and it means the tracker comes to you
instead of you remembering to open it.

### A3. Approve in batches  (2–4 hours)
`clApprove(id)` handles one draft, and the Approve button sits inside each card.
Approving 43 notes is 43 taps. The send function already processes up to 25
approved rows per call, so most of this is UI: checkboxes, a select-all, one
"Approve N" button, and a review pass where you still read each body.

Keep the single-approve path too — batch is for the ones you trust.

### A4. Search across the pipeline  (2 hours)
Today you filter by status tabs only. With 50+ prospects, finding "Kelly" or
"the dealer who mentioned floor plan" means scrolling. A single search box over
company, contact and signal, plus a saved "due today" view that mixes email and
LinkedIn in one list, would cut the most common daily friction.

### A5. One-handed mobile approve  (half a day)
The breakpoints exist, but approving on a phone still means hitting small
buttons inside dense cards. A bottom sheet per draft, with the body readable and
two large buttons (Approve / Skip), turns a 3-minute sofa task into a 30-second
one. This matters specifically because you said you want to work from mobile.

### A6. Automatic follow-ups  (1 day)
Step 2 and step 3 drafts are created by the agent, not the system. Nobody
enforces that a step 2 goes out three days after a connection is accepted. A
scheduled job that creates the follow-up draft when `due_at` passes — and marks
the prospect `contacted` — removes the discipline requirement entirely.

---

## Website — 6 improvements

### W1. Testimonials and one case study  (content, not code — but the biggest lever)
There are zero testimonials and zero case studies anywhere on the site. For a
solo adviser selling to US/UK SMEs who cannot meet you, that is the weakest part
of the page. You are asking a stranger to trust a one-person practice at a
distance, and the only proof on offer is your own description of your standards.

Three short stories with numbers beat any design change: "two-rooftop dealer
group, close from 10 days to 3, cash forecast caught a $180k floor plan gap".
One can be anonymised. Put them on the homepage above the plans and on
`/services/`.

### W2. Own your audience  (3–4 hours)
The "Enjoyed this issue?" block on every post links to LinkedIn — there is no
email capture anywhere on the site. You write weekly and hand the list to a
platform you do not control. A one-field signup writing to Supabase (a table and
a confirm email) turns 13 posts into an asset you can mail, and it is the same
stack already running.

### W3. A contact form next to the mailto  (2 hours)
`/contact/` offers a mailto and a booking link. Anyone reading on a phone with
webmail has no mail client configured, so the link does nothing. A three-field
form writing to Supabase and pinging Telegram costs an afternoon and recovers
enquiries that are currently silent.

### W4. Article schema on the blog  (30 minutes)
Posts have no `Article` structured data, so 13 issues are ineligible for rich
results. Author, datePublished, headline and image are all already in the data.

### W5. A credibility strip  (30 minutes)
"Mentions MBA once" is the current state of credentials across the site. A
single row on the homepage — years in practice, number of clients, industries,
systems (QuickBooks Online), any certification you actually hold — answers the
"who are you" objection before the first call. Only claim what is true.

### W6. Gate the 90-day plan  (2 hours, after W2)
Your how-it-works page describes a strong first 90 days. Offering it as a
one-page PDF in exchange for an email converts a reader into a contact, and it
gives the discovery call a shared agenda.

---

## If you only do two things

**A1 and A2.** A1 because you now have reply data and cannot see it — that is a
waste of the work. A2 because a daily one-line message is the cheapest possible
answer to "what needs me today", and it costs an hour.

Then **W1**, because pricing is settled and the page is honest, but a stranger
still has no reason to believe you. Proof is the next thing that moves
conversion, not design.

---

## Not recommended

- Redesigning the site. It is fast, consistent and accessible; the gap is
  content and proof, not layout.
- Adding a client portal before there are 20 clients. The monthly pack by email
  plus the scorecard is enough at your size.
- Moving the admin to a framework. 58KB of plain HTML with no build step is an
  advantage for a one-person practice — it will still work in three years.
