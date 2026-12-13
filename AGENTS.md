<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Student data is read and written only through the stores in `src/lib/data/stores.ts`; `src/lib/data/cloud-sync.ts` mirrors each store to one `student_data` row per (user, key) while signed in, the account copy wins on load, and browser caches and pending saves are scoped by user ID; why: pages stay storage-agnostic, guests still work offline, and one account's data never leaks into another.
- AI model order (direct Gemini models, gateway backup model, per-attempt timeout) is defined once in `src/lib/tutor-prompt.ts` and shared by Companion and Quiz Studio; why: one place to change models.
- Each exam's marking scheme lives on its entry in `src/lib/study-context.ts` (`markingFor` / `quizMarkingFor`); saved attempts store right/wrong/skipped and marks; why: scoring and progress analytics read one source.
- My Progress analytics are pure functions in `src/lib/analytics.ts` over the student's own (non-demo) attempts from the stores; why: testable, and demo rows never skew real numbers.
- Seeded sample records carry `isDemo` / demo IDs and the UI labels them; why: demonstration data must stay distinguishable from real student records.
- AI calls (Companion and Quiz Studio) run server-side via `*.server.ts`: Gemini direct with GEMINI_API_KEY first, Lovable AI Gateway as backup; pre-written replies are only an outage fallback and are labelled as samples; why: the product must never pass a sample off as live AI.
- Exam/curriculum, class levels and subject/topic resolution live in `src/lib/study-context.ts`, shared by both AI pages and the server prompts; questions on a typed subject carry `subjectLabel` and their scores go to `customQuizAttemptsStore`, never `quizAttemptsStore`; why: built-in subject stats, weak areas and revision dates only know the built-in subjects.
- Domain rules (quiz generation/scoring, planner dates, revision flags) live as pure functions in `src/lib/*.ts` with tests in `src/test/`; why: keeps rules testable apart from the UI.
- Colours, gradients and subject colours are tokens in `src/styles.css`; subject classes come from `SUBJECT_STYLES`; why: Tailwind only keeps literal class names and theming stays in one place.
- App code reaches the account backend only through `backend()` in `src/lib/data/backend.ts`, which returns null (guest mode) when the generated client can't be created; why: a build missing its connection settings must still load instead of crashing.
- Study files live in the private `study-materials` bucket under `<user id>/`, and are read only server-side through `requireSupabaseAuth` functions in `src/lib/materials.functions.ts`; why: each student can reach only their own files and the AI key stays on the server.
- Quizzes are generated in batches of at most 5 (`src/lib/quiz-upgrade.ts`), deduplicated, and never start short; why: large quizzes stay within model time limits and never silently return fewer questions.
- Live AI server functions (Companion, Quiz Studio, materials) require sign-in via requireSupabaseAuth; why: visitors must not spend metered AI credits.
- The welcome gate lives in src/components/app/WelcomeGate.tsx inside AppShell; guest choice is a localStorage flag; why: one entry point, /auth and /reset-password stay open.
- Companion's "Practice this topic" topic detection is a pure keyword/topic matcher in `src/lib/practice-topic.ts` and opens /quiz via search params (customTopic, count); why: no extra AI call per answer.
- Theme selection uses the shared ThemeProvider and local browser preference, with a pre-paint ScriptOnce in the root document and semantic light/dark CSS tokens; why: every page and portal shares one theme without account dependencies or initial flashing.
