# Client Finder: setup and daily use

The Client Finder is a sales agent that works for you every day. It:
1. **Reads the market:** dealership, lending, tax and QuickBooks news from the
   last two weeks, and why each item matters to your clients. It is saved under
   **Dashboard → Market pulse**, with a content idea for your newsletter.
2. **Hunts prospects:** US car dealerships with a reason to need you now (hiring
   an office manager or controller, a new rooftop, new ownership). Each one gets
   a fit score, the evidence and the plan to pitch.
3. **Writes the outreach:** an email (only if the dealer publishes an address),
   a LinkedIn connection note and a LinkedIn follow-up. Each message is
   personal, short and leads to your free Health Check.
4. **Follows up:** contacted prospects who haven't replied after 4 days get a
   value-first follow-up, then one polite last note.
5. **Learns:** it reads which prospects replied, booked or became clients, and
   your notes on lost ones, and adjusts who it hunts.

**It never sends anything.** You review every message in **Dashboard → Clients**
and send it with one click.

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

**5. Daily run.** A Claude scheduled task runs `agents/client-finder/PLAYBOOK.md` once a day.

## Your daily routine (10–15 minutes)

1. Open **Dashboard → Clients → Send today**.
2. For each prospect, read **Why now** and the draft. Edit it if needed.
3. To send:
   - **Email:** click **✉ Open email & mark sent**. Your email app opens with
     the message filled in. Click Send.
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
| `agents/client-finder/PLAYBOOK.md` | The agent's instructions: research, scoring and sales method |
