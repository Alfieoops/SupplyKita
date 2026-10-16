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
4. Keep the demo contractor and supplier logins (stored separately) ready to hand to each participant. Participants never sign up; stray accounts would end up in the timings export.
5. Sign a second device in as the demo supplier (for task 2's negotiation and shipping) and keep the contractor login handy for task 4's setup order.

## Running a session (about 30 minutes)

0. **Between participants:** run `npm run db:seed`. It puts the demo stock back (each participant orders 20 bags) and keeps everyone's orders, so the timings export still has them.
1. **Consent:** the participant reads and signs the information sheet. Assign the next participant number (P01, P02, …).
2. **Order of conditions (counterbalancing):** odd participant numbers start with SupplyKita; even numbers start with WhatsApp.
3. **Tasks:** for each task, read it aloud exactly as written in `tasks.md`, then start the stopwatch. Stop it at the end cue. Write down the seconds and whether the task was successful.
   - Don't help during a task. If asked, say "Do what you would normally do."
   - Stop a task at 5 minutes and mark it not successful.
   - On WhatsApp, reply from the script, waiting 2 minutes before each reply.
   - On SupplyKita, follow the setup in `tasks.md` and write the participant's QT-/ORD- numbers on the Participants sheet.
4. **SUS:** after both conditions, the participant fills in the SUS questionnaire about SupplyKita.
5. **Comments:** ask "What did you like, and what was difficult?" and note the answers.

## After the sessions

1. Type the times, success marks and SUS answers into `results-template.xlsx`. The averages and SUS scores calculate automatically.
2. Export the database timings for the session dates, for example:
   ```
   npm run eval:timings -- --from 2026-11-03 --to 2026-11-07
   ```
   This writes `evaluation-timings-<from>-<to>.csv`, with each order's placed → accepted → delivered times and each quote's request → agreement → delivery times and number of rounds. Use it to back up the stopwatch times for tasks 2–4: match rows to participants by the QT-/ORD- numbers you noted. Test data and the seeded demo orders are left out, but anything the facilitator did with the demo accounts on those days (such as task 4's setup orders) is included, so ignore rows you don't recognise from your notes.
   Export **before** any `db:clean-tests` or other cleanup.
3. Reset the demo data (`npm run db:seed`) when the evaluation is finished.
