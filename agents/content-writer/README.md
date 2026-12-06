# Content agent: setup and use

The content agent is your writer and editor for Finance Insights. Twice a week it:
- keeps the next 8 weekly slots planned, rotating four topics: finance careers, finance and AI, finance itself, and business owners and entrepreneurs;
- writes the next 2 issues in full, story first;
- studies your published issues and their reads, and suggests better titles, openings or fixes;
- asks you when it is unsure, for example when it needs a real story from you.

**It never publishes or changes a live issue on its own.** Everything waits for you in **Dashboard → Content agent**.

## One-time setup
In Supabase, open **SQL Editor → New query**, paste all of `agents/content-writer/schema.sql`, and select **Run**. It reuses the Client Finder's agent key, so you don't need a new key.

## Your routine (5–10 minutes, twice a week)
Open **Dashboard → Content agent**:
- **New issue to approve:** click **Read & edit** to read it in the editor, then **Approve & schedule**. It goes live in its slot.
- **Improve a published issue:** compare the old and new versions, then click **Approve & apply**.
- **Question for you:** pick an option or write an answer. The agent uses it on its next run.
- **Writing rule:** click **Adopt this rule** to make it permanent.
- **Request changes** sends your notes back, and the agent revises the piece on its next run. **Reject** teaches it what to avoid.

You can edit the topics, audience, voice, cadence and length in **Content strategy** on the same page. The agent reads them on every run.

## Files
| File | Purpose |
|---|---|
| `agents/content-writer/schema.sql` | Approvals table and the agent's two API functions |
| `assets/content.js` | The Content agent page in the dashboard |
| `agents/content-writer/PLAYBOOK.md` | The agent's instructions: planning, storytelling, review, questions |
