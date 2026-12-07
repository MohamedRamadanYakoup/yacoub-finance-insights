# Client Finder: setup and daily use

The Client Finder is a sales agent that works for you every day. It:
1. **Reads the market:** dealership, lending, tax and QuickBooks news from the
   last two weeks, and why each item matters to your clients. It is saved under
   **Dashboard → Market pulse**, with a content idea for your newsletter.
2. **Hunts prospects** in many places, not only LinkedIn: job boards (Indeed,
   ZipRecruiter, Glassdoor), Google Maps and dealer listings (Cars.com,
   CarGurus, DealerRater), dealer associations and Chambers of Commerce, local
   news, business journals, press releases, buy-sell reports and reviews. Each
   lead shows where it was found.
3. **Qualifies every lead:** it keeps only businesses you can serve well (right
   size, a plan that fits, QuickBooks-ready, your regions) and writes down the
   problem they have today with the evidence. If the problem isn't proven, the
   lead is marked **Problem not confirmed** and gets a short, friendly
   discovery email that asks how they run their books today, instead of a pitch.
4. **Writes the outreach:** a professional, friendly email (only if the dealer
   publishes an address) that shows which plan suits them and why, and how the
   work is kept to a high standard; plus a LinkedIn connection note and
   follow-up. Each message leads to your free Health Check.
5. **Follows up:** contacted prospects who haven't replied after 4 days get a
   value-first follow-up, then one polite last note.
6. **Learns:** it reads which prospects replied, booked or became clients, and
   your notes on lost ones, and adjusts who it hunts.

**Nothing is sent without your approval.** You review every message in
**Dashboard → Clients**. Click **✓ Approve & send from Outlook** and the email
goes out from `yacoub@mohamedyacoub.com` straight away, with a copy in your
Outlook Sent Items. LinkedIn messages are still copied and sent by you.

**It runs in the cloud.** The daily run is a Claude scheduled task, and the
sending is a Supabase function, so neither needs your computer. To run the agent
now from anywhere (phone or laptop), open claude.ai → **Code → Scheduled** →
"Client Finder daily run" → **Run now**. The dashboard works in any browser.

## One-time setup (about 10 minutes)

**1. Create the tables.** In Supabase, open **SQL Editor → New query**, paste
all of `agents/client-finder/schema.sql`, and select **Run**.

**2. Create the agent key.** In the same SQL Editor, run:
```sql
select public.agent_new_key();
```
Copy the result (it starts with `fia_`). It is shown only once. Running the
command again replaces the old key.

**3. Give the key to the agent.** Claude asks for it in a secure form. Use
these settings:
- **host:** `iybmvgqfhuyotbbodiae.supabase.co`
- **header:** `x-agent-key`
- **no prefix**

Never paste the key into chat or into a file.

**4. Check your profile.** Open **Dashboard → Business profile**. It is
pre-filled from your website. Add your **mailing address**: US commercial email
(CAN-SPAM) requires one, and the dashboard adds it under your signature in every email. Also choose
whether emails open in Outlook on the web (the default, since your mailbox is Microsoft 365), Gmail or your default email app.

**5. Describe your quality standard.** In **Business profile → How you keep the
service high quality**, write how you deliver the work, for example how often
accounts are reconciled, who reviews each close and what report the client
gets. Write only what you really do: the emails quote it.

**6. Send from Outlook (one time, about 15 minutes).** This lets approved
emails go out from your Microsoft 365 mailbox.
1. In the [Microsoft Entra admin center](https://entra.microsoft.com), open
   **App registrations → New registration**. Name it `Finance Insights mailer`,
   keep "single tenant" and select **Register**. Copy the **Application (client)
   ID** and **Directory (tenant) ID**.
2. Open **API permissions → Add a permission → Microsoft Graph → Application
   permissions**, choose **Mail.Send**, then **Grant admin consent**.
3. Open **Certificates & secrets → New client secret**. Copy the **Value** (shown
   once).
4. Limit the app to your one mailbox, so it can't send as anyone else. In
   Exchange Online PowerShell, run:
   ```powershell
   New-ApplicationAccessPolicy -AppId <client-id> -PolicyScopeGroupId yacoub@mohamedyacoub.com -AccessRight RestrictAccess -Description "Finance Insights mailer"
   ```
5. In Supabase, open **Edge Functions → Secrets** and add `MS_TENANT_ID`,
   `MS_CLIENT_ID`, `MS_CLIENT_SECRET` and `MAIL_FROM` (`yacoub@mohamedyacoub.com`).
   Never paste these into chat or a file.
6. Deploy the function from this repository:
   ```powershell
   npx supabase functions deploy send-approved-email --project-ref iybmvgqfhuyotbbodiae
   ```
   Or, in Supabase, open **Edge Functions → Deploy a new function → Via editor**,
   name it `send-approved-email` and paste `supabase/functions/send-approved-email/index.ts`.

The function refuses to send until your **mailing address** is in the Business
profile, adds your signature, address and the opt-out line to every email, and
can never send the same email twice. If an email fails, the draft shows why;
fix it and approve again.

**7. Daily run.** A Claude scheduled task runs `agents/client-finder/PLAYBOOK.md` once a day.

## Your daily routine (10–15 minutes)

1. Open **Dashboard → Clients → Send today**.
2. For each prospect, read **Why now** and the draft. Edit it if needed.
3. To send:
   - **Email:** click **✓ Approve & send from Outlook**, then confirm. It is
     sent from your mailbox at once. (**✉ Open in email app** still opens it in
     Outlook for you to send yourself.)
   - **Problem not confirmed:** these leads get a discovery email. When they
     reply, read the answer: set **Replied** if there's a real need, or
     **Skipped** with a note if not.
   - **LinkedIn:** click **Copy & open LinkedIn**. The message is copied and the
     profile opens. Click Connect, then Add a note, then paste and send.
4. When someone replies, set their status to **Replied**, **Call booked** or
   **Won**.
5. If a prospect isn't right, choose **Skipped** and add a note saying why. The
   agent learns from it.

You can also click **＋ Add prospect** for someone you met or were referred to.
The agent researches them and writes the first message on its next run.

## Rules the agent follows
- It uses facts about you only from your Business profile. It never invents
  results.
- It uses email addresses only when they are published on the prospect's own
  site. It never guesses them.
- Every email ends with an easy opt-out line.
- It writes at most 3 touches per prospect.
- It skips large public dealer groups and anyone on your "Never contact" list.

To change who it hunts (for example, to add SMEs in Europe), edit **Ideal client**
and **Regions** in the Business profile. The next run follows the new profile.

## Files
| File | Purpose |
|---|---|
| `agents/client-finder/schema.sql` | Tables, security and the agent's two API functions |
| `assets/clients.js` | The Clients, Market pulse and Business profile pages in the dashboard |
| `supabase/functions/send-approved-email/index.ts` | Sends approved emails from your Outlook mailbox (Microsoft Graph) |
| `agents/client-finder/PLAYBOOK.md` | The agent's instructions: research, scoring and sales method |
