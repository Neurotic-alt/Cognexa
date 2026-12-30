# Cognexa roadmap

- [x] First build: six pages, sidebar, design system, demo data
- [x] Phone layout fixes (Companion opens at top, compact planner days)
- [x] Daily Mission: three achievable goals each day
- [x] Your Weak Areas: concepts that need more practice
- [x] Surprise Me: one-click personalised practice test
- [x] Revision Due: topics due for revision (spaced review)
- [x] Revision cards from wrong quiz answers and wrong photo answers, shown on their Revision Due dates
- [x] Learning Achievements: personal milestones, no competition
- [x] Quick AI Actions: explain this, give me a hint, test me, summarise this
- [x] Weekly Learning Summary: what was learned and where it improved
- [x] Connect AI Companion and Quick AI actions to Gemini (gemini-2.5-flash) via GEMINI_API_KEY, LOVABLE_API_KEY as backup
- [x] Remove the "Preview build" banner from the menu
- [x] Quiz Studio: live AI quizzes, AI-powered Surprise me
- [x] Exam/Curriculum + Class/Level selectors and custom subject/topic in Quiz Studio and AI Companion; latest Gemini Flash
- [x] Gemini order: 2.5 Flash → 2.0 Flash → Lovable AI backup, 8-second wait each
- [x] My Progress shows scores for typed (custom) subjects
- [x] Accounts (Google + email/password); tasks, plans, quiz scores, streaks and chat saved to the database per student
- [x] Gemini 3 Flash Preview first on GEMINI_API_KEY, Lovable AI backup
- [x] Step-by-step solution right after each quiz answer ("Check answer"), and all at the end
- [x] Marking: JEE/NEET +4/−1; MHT-CET, boards and others +1/0
- [x] My Progress: real quiz analytics, accuracy rates, topic performance from saved data
- [x] Dashboard greets the signed-in student by name (Student when signed out)
- [x] Skipped quiz questions score 0 and are saved as skipped
- [x] Holographic Glass theme: lavender-gold gradient, frosted cards, magenta actions and readable contrast

## Complete AI upgrade
- [x] Companion depth modes, longer context and graceful recovery
- [x] 5–30 question batched quizzes, mixed difficulty and progress
- [x] Private document library, image/camera attachments and source-grounded notes actions
- [x] Notes quizzes and adaptive practice from saved attempts
- [x] Regression and signed-in feature verification; report limitations
- [x] Apply the user's clean neutral and soft tint palette across existing and new screens

## Stopped on request (16:19 UTC)
- [x] Intro guide: five-step tour, shown once, Restart Guide in Settings
- [ ] Decide: keep or remove the intro guide (asked user)

## Light and dark mode
- [x] Preserve the creamy light theme and add a token-based charcoal dark theme
- [x] Add a shared header toggle and persistent, flash-free theme selection
- [x] Verify every existing page, authentication screens, task dialogs, mobile navigation, contrast, refresh persistence, and first paint in both themes; 99 tests pass. Charts inherit semantic colors; populated account charts and signed-in screens were not exercised because test-account access was declined. No dedicated flashcard screen exists in the current app.

## Storage and account-sync fixes
- [x] Preserve string lists so question history and completed mission days survive storage
- [x] Scope browser caches and pending saves by user ID; clear account memory on switch/sign-out
- [x] Retry failed account loads and saves with limited exponential backoff
- [ ] Verify ownership policies and test switching, recovery, missions and question history

## Preview authentication repair
- [x] Reproduce and fix the stale session read that can override a newer sign-in
- [ ] Verify password login, registration, redirect, refresh persistence, Google handoff and guest mode
