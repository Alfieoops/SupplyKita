# Facilitator guide

**Live site:** https://supplykita.vercel.app
**Kit:** `tasks.md` (tasks and the WhatsApp script), `participant-instructions.md` (consent), `sus-questionnaire.md`, `results-template.xlsx`.

## The day before each session day

1. **Wake the database.** The free Supabase project pauses after about a week without use. Open the live site and sign in once. If it shows "Can't reach the server", open the Supabase dashboard and press **Restore project**, then wait about 5 minutes.
2. **Reset the demo data:** run `npm run db:clean-tests && npm run db:seed` on the laptop with the project. All demo accounts go back to their starting state.
3. **Don't run the automated tests** (`npm run test:db`, `npm run e2e`) on session days. They share the same database.

## On the morning

1. Open the live site again to make sure it is awake.
2. Prepare a phone with a WhatsApp contact named "Borneo Building Supplies" (the facilitator replies from it).
3. Print `participant-instructions.md` and `sus-questionnaire.md`, one copy of each per participant.
4. Keep the demo logins (stored separately) ready to hand to each participant.

## Running a session (about 30 minutes)

1. **Consent:** the participant reads and signs the information sheet. Assign the next participant number (P01, P02, …).
2. **Order of conditions (counterbalancing):** odd participant numbers start with SupplyKita; even numbers start with WhatsApp.
3. **Tasks:** for each task, read it aloud exactly as written in `tasks.md`, then start the stopwatch. Stop it at the end cue. Write down the seconds and whether the task was successful.
   - Don't help during a task. If asked, say "Do what you would normally do."
   - Stop a task at 5 minutes and mark it not successful.
   - On WhatsApp, reply from the script, waiting 2 minutes before each reply.
4. **SUS:** after both conditions, the participant fills in the SUS questionnaire about SupplyKita.
5. **Comments:** ask "What did you like, and what was difficult?" and note the answers.

## After the sessions

1. Type the times, success marks and SUS answers into `results-template.xlsx`. The averages and SUS scores calculate automatically.
2. Export the database timings for the session dates, for example:
   ```
   npm run eval:timings -- --from 2026-11-03 --to 2026-11-07
   ```
   This writes `evaluation-timings-<from>-<to>.csv`, with each order's placed → accepted → delivered times and each quote's request → agreement time and number of rounds. Use it to back up the stopwatch times for tasks 2–5. Test data and the seeded demo orders are left out.
3. Reset the demo data (`npm run db:seed`) when the evaluation is finished.
