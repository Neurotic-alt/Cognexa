# Cognexa

[Open Cognexa](https://cognexaai.lovable.app/) · [Report an issue](https://github.com/Neurotic-alt/Cognexa/issues)

Cognexa helps students decide what to practise next. Choose an exam, work through a topic with the AI Companion, then take a quiz. Your dashboard uses past attempts to suggest topics that need another look.

![Cognexa dashboard with the ACT profile active and shortcuts to exam sections](docs/screenshots/act.jpg)

## ErrorGraph

[Open ErrorGraph](https://cognexaai.lovable.app/progress?view=errorgraph) after a quiz to see missed topics in the active profile. Compare attempts, tag a possible cause, check a related concept and schedule a 15-minute review. A perfect retake clears the topic while preserving its history. Demo scores are excluded.

[Android build](android/README.md) · [Store listing and release checklist](docs/launch.md)

## Prepare for more than one exam

Preparing for JEE and the SAT? Keep both plans in one account. Each profile remembers your class, board, exam date, daily study goal and session length. Switching profiles updates your subject shortcuts, recommendations and quiz defaults. Each profile has a separate planner, quiz history, chapter checklist and Companion conversation. Older unlabelled records remain with the original profile.

1. **Choose your first goal.** After signing in, select your class and exam, then choose **Save my plan**. Guests can start in **Settings → Preparation plan**.
2. **Add another exam.** Open **Settings**, choose a different exam under **Add or switch exam profile**, adjust its details and select **Save settings**.
3. **Switch on the dashboard.** Use **Switch profile** to return to a saved exam. You can keep one profile per goal.

![Preparation plan in Settings with Class 11 and JEE Advanced selected](docs/screenshots/setup.jpg)

| Goal | What to practise |
| --- | --- |
| School and board exams | All built-in subjects, including English and History, plus custom topics |
| JEE Main and JEE Advanced | Mathematics, Physics and Chemistry, with separate practice levels |
| NEET | Biology, Physics and Chemistry |
| CUET | Domain subjects and custom topics |
| SAT | Reading and Writing, Math |
| ACT | English, Math, Reading, optional Science and Writing |

## Try a study session

Sign in for live AI and progress sync. Guest progress stays in the current browser. The screenshots use a guest session with sample data.

1. **Ask the Companion** why vertical velocity is zero at the highest point of a projectile while acceleration is still downward.
2. Choose **Practice this topic** to open Quiz Studio. Check the topic and question count.
3. **Take the quiz** and review correct, incorrect and skipped answers. Practice marks are not official exam scores.
4. Open **My Progress** to spot weak areas. Custom-topic attempts are tracked separately, and sample results stay out of your analytics.

![Quiz Studio showing the NEET subject choices](docs/screenshots/quiz.jpg)

## Plan, practise and review

- Set an exam date, expand **Chapter checklist** and tick off completed topics. Add any chapters missing from the starter list. Preview up to seven days of revision before adding sessions to your planner.
- Enable **Timed mock test** in Quiz Studio for an adjustable countdown and automatic submission. These are short practice sets with suggested pacing.
- In Companion, choose **Prepare weekly report** to review the last seven days of totals. Send the draft for AI feedback. Live AI requires sign-in.
- In a supported browser, use **Install app** or **Add to Home Screen**. Launching the app requires a connection. Offline navigation shows a retry screen. The service worker does not cache private study data.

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

- [Exam profile logic](src/lib/preparation.ts) handles profile switching, subject choices and revision recommendations.
- [Study context](src/lib/study-context.ts) defines subjects, topics and exam marking rules.
- [Practice topic detection](src/lib/practice-topic.ts) connects Companion conversations to Quiz Studio.
- [Analytics](src/lib/analytics.ts) calculates progress from real attempts.
- [Data stores](src/lib/data/stores.ts) and [cloud sync](src/lib/data/cloud-sync.ts) manage student records.

This project syncs with Lovable. Read [the project guidelines](AGENTS.md) before contributing and preserve published Git history.
