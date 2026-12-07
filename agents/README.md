# My agents: how to use them anywhere

This folder holds the AI agents built for Finance Insights. Each one is packaged
so you can run it here, copy it into another project, or use it in another app.

| Agent | What it does | Runs here |
|---|---|---|
| [`client-finder/`](client-finder/) | Finds prospects who need you now, scores them, and drafts personal outreach (email, LinkedIn and follow-ups). It also tracks market news. | Daily at 04:47 UTC |
| [`content-writer/`](content-writer/) | Plans your blog calendar, writes full story-led issues, suggests improvements to published issues, and asks you when unsure. | Mondays and Thursdays at 05:23 UTC |

**Both agents follow the same rule: they prepare, and you decide.** They write
drafts and proposals and never send, publish or contact anyone on their own.
Client Finder emails go out from your Outlook only after you approve each one.

## What's in each agent folder

| File | Use it for |
|---|---|
| `README.md` | Setup and the daily routine for this website |
| `PLAYBOOK.md` | The agent's full instructions for this website (Supabase and the dashboard) |
| `subagent.md` | A self-contained version that works in **any** project with plain files |
| `schema.sql` | The database tables and API functions it needs (Supabase or Postgres) |

`business-profile.template.md` holds the facts about you that both agents use.
Fill it in once for each business.

---

## Use an agent in another project (the quickest way)

This works in any folder you open with Claude Code (CLI, desktop, web or IDE).

1. **Copy the agent definition** into the new project:
   ```bash
   mkdir -p .claude/agents
   ```
   ```bash
   cp path/to/agents/client-finder/subagent.md .claude/agents/client-finder.md
   ```
   ```bash
   cp path/to/agents/content-writer/subagent.md .claude/agents/content-writer.md
   ```
   To have the agents in every project on your computer, copy them to
   `~/.claude/agents/` instead.
2. **Copy the business profile and fill it in:**
   ```bash
   cp path/to/agents/business-profile.template.md business-profile.md
   ```
3. **Ask for it by name** in Claude Code, for example:
   - "Use the client-finder agent to find 5 prospects for this week."
   - "Use the content-writer agent to plan next month and write the next 2
     articles."

**Where the output goes:**
- The client finder writes `prospects/pipeline.md`, plus the drafts and market
  news, as dated files.
- The content writer works in `content/plan.md`, `content/drafts/`,
  `content/proposals.md` and `content/questions.md`.

**Giving feedback:**
- **Client finder:** update the status and notes in `prospects/pipeline.md`.
- **Content writer:** write your decisions in `content/feedback.md`.

Each agent reads these files on its next run and learns from them.

## Run it automatically every day (no computer needed)

Ask Claude in a cloud session: *"Create a scheduled task that runs the
client-finder agent every day at 9am, following agents/client-finder/subagent.md."*

Scheduled tasks start a fresh session each time. Keep the agent's files in a
GitHub repository so each run can read and commit them. If you want a dashboard
like this website's instead of files, use the full setup below.

## Full setup with a dashboard (as on mohamedyacoub.com)

1. **Database:** run `client-finder/schema.sql`, then
   `content-writer/schema.sql`, in the Supabase SQL Editor. The content writer
   needs the client finder's tables and key.
2. **Agent key:** run `select public.agent_new_key();`. Save the key as a
   network secret in the agent's cloud environment:
   - **host:** your Supabase host
   - **header:** `x-agent-key`
   - **no prefix**

   **Never paste the key in chat or commit it.** Running the command again
   replaces the key.
3. **Dashboard:** copy `assets/clients.js` and `assets/content.js` and add them
   to your admin page, as `admin/index.html` does.
4. **Playbooks:** in each `PLAYBOOK.md`, change the Supabase URL and public key
   in section 0 to your own.
5. **Schedule:** create a Claude scheduled task in that environment with the
   prompt *"Follow agents/<agent>/PLAYBOOK.md"*.

## Use them in any other app (any AI model or API)

- **System prompt:** the body of `subagent.md`, below the `---` header, or
  `PLAYBOOK.md`.
- **Tools the model needs:** web search and web page fetch. It also needs to
  read and write either files or your database.
- **Database contract:** the app calls `agent_context` / `content_context` to
  give the model its inputs, and `agent_ingest` / `content_ingest` to save its
  output. The JSON shapes are in section 6 of each playbook.

## Adapting an agent to another business or market

Change the **business profile**, not the agent. The client finder's ideal
client, regions, "never contact" list and daily number all come from the
profile, and so do the content writer's topics, audience, voice and cadence.

The **client finder's search examples** are written for US car dealerships.
For another market:
- rewrite the search examples in the playbook's "Find prospects" step (section 3
  in `PLAYBOOK.md`; step 2 under Method in `subagent.md`);
- rewrite the market-news sources in the playbook's "Market pulse" step
  (section 2 in `PLAYBOOK.md`; step 1 under Method in `subagent.md`).

## Rules every agent keeps (don't remove these)

- It writes drafts only. A person approves before anything is sent or published.
- It never invents facts about you: no results, clients, quotes or personal
  stories.
- It uses only email addresses published by the company itself and never
  guesses one. Every email ends with an opt-out line.
- It allows no more than 3 outreach touches per prospect.
- It asks you when unsure, instead of guessing.

## The current setup here

| Item | Where |
|---|---|
| Dashboard | `mohamedyacoub.com/admin/`: Clients, Market pulse, Business profile, Content agent |
| Scheduled tasks | "Client Finder daily run" and "Content agent (Finance Insights)", in your Claude scheduled tasks |
| Cloud environment | `yacoub-finance-insights` (holds the agent key as a network secret) |
| Agent key | Supabase function `agent_new_key()`. Run it to replace the key, then update the network secret. |
| Outlook sending | Supabase Edge Function `send-approved-email`; sends only emails you approve in Clients. Setup: `client-finder/README.md` step 6 |

## Adding a new agent

Create `agents/<name>/` with the same four files:
- `README.md`: how to use it;
- `PLAYBOOK.md`: its full method;
- `subagent.md`: a portable version with `name`, `description` and `tools` at
  the top;
- `schema.sql`: only if it needs a database.

Add a row for it to the table at the top of this file.
