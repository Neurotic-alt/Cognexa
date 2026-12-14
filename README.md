# Cognexa

[Open Cognexa](https://cognexaai.lovable.app) · [Report an issue](../../issues)

Cognexa helps students move from a question to a practice session. Ask the AI Companion to explain a concept, turn the conversation into a quiz, and use your results to decide what to revise next.

## Try a study session

Sign in for live AI and progress sync. You can also explore in guest mode, where progress stays in the current browser.

1. **Ask the Companion** — “Why is vertical velocity zero at the highest point of a projectile while acceleration is still downward?”
2. **Choose Practice this topic** to open Quiz Studio with the topic filled in. Check the topic and choose a question count.
3. **Take the quiz** and review correct, incorrect and skipped answers. Marks follow the selected exam’s scoring rules.
4. **Open My Progress** to spot weak areas in built-in subjects. Custom-topic attempts are tracked separately, and sample results stay out of your analytics.

## How it works

| Area | Implementation |
| --- | --- |
| Interface | React 19, TypeScript, TanStack Start, Vite and Tailwind CSS |
| Tutoring | Server-side Gemini requests with Lovable AI Gateway as a backup. Sample replies are labelled. |
| Quiz generation | Questions are generated in batches of up to five and checked for duplicates. |
| Student data | Browser storage for guests and Supabase sync for signed-in students. Study files use private storage. |

## Local development

Use Node.js 22.12+ and npm. Clone the repository using **Code → HTTPS** on GitHub, then run these commands from the project directory.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. For account features, configure a development Supabase project with the required schema and storage. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in your local environment. Keep `GEMINI_API_KEY` and `LOVABLE_API_KEY` in server-side secrets only.

### Checks

```sh
npm test
npm run lint
npm run build
```

## Code guide

- [Study context](src/lib/study-context.ts) defines subjects, topics and exam marking rules.
- [Practice topic detection](src/lib/practice-topic.ts) connects Companion conversations to Quiz Studio.
- [Analytics](src/lib/analytics.ts) calculates progress from real attempts.
- [Data stores](src/lib/data/stores.ts) and [cloud sync](src/lib/data/cloud-sync.ts) manage student records.

This project syncs with Lovable. Read [the project guidelines](AGENTS.md) before contributing and preserve published Git history.
