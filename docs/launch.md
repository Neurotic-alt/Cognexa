# Cognexa 0.4 launch kit

## Store listing draft

**Cognexa Study Companion**

Turn missed quiz questions into focused practice and a revision plan.

Choose a school or exam profile, take a timed quiz and see what to revisit. ErrorGraph separates wrong answers from skips and shows how your latest attempt compares with the previous one. Tag what got in the way, try a short foundation check on supported topics or set aside 15 minutes for tomorrow.

Switch between exam profiles including JEE, NEET, SAT and ACT. Use the study planner for deadlines, track progress and ask the AI Companion to walk through a tricky topic.

Guest practice saves on this device. Sign in for account sync and live AI features. An internet connection is required for the dashboard. AI explanations may contain mistakes. Check important answers against your course materials.

## Release notes

- Explore missed topics in ErrorGraph from quiz results, Progress or the sidebar.
- Record a reason for a missed attempt and see recurring patterns.
- Check a related concept, retry a topic or plan a short review.
- The Android launcher now reads Cognexa and the offline timer accounts for system bars.

## Assets and support

- Download **cognexa-mobile-preview** from a passing [Study app checks run](https://github.com/Neurotic-alt/Cognexa/actions/workflows/study-checks.yml). Inspect the guest dashboard, timed quiz and ErrorGraph PNGs for clipping, random quiz values and sample labels before submission.
- Review the [512 px icon](../public/cognexa-512.png). Review the 1024 × 500 feature.png in the same artifact. Suggested headline “Know what to practise next”.
- [Public issue tracker](https://github.com/Neurotic-alt/Cognexa/issues) for reproducible defects only. Include device, version, steps and expected behaviour. Never post account details, study files or screenshots with names.
- Provide a monitored private support channel for student data requests before launch.

## Public links for review

- [Privacy policy](https://cognexaai.lovable.app/privacy.html)
- [Terms of use](https://cognexaai.lovable.app/terms.html)
- [Account deletion](https://cognexaai.lovable.app/delete-account.html)
- [Private signing instructions](../android/README.md)

Review provider retention, test support inbox delivery and run a deletion rehearsal with a disposable account before submitting. Confirm removal from Storage, student_data and Auth. Test a second session after sign-out and after token expiry.

## Release gates

1. Confirm the publishing entity, support address and target audience. Review age suitability, content rating, ads declaration, AI reporting controls and reviewer access in Play Console.
2. Inventory account identifiers, quiz data and reflection tags, schedules, chat history, uploads and service logs. Verify actual processing, providers, retention, backups and deletion. Publish an accurate privacy policy linked in app and store. Complete Data safety from that inventory.
3. Verify deletion requests from Settings and a public web page accessible without installing. Test deletion with a disposable account across authentication, saved work, uploads and local caches. Guest reset and sign-out do not delete accounts.
4. Download **Cognexa-0.4-UNSIGNED** from Android preview. Confirm package app.cognexaai.study.google and version code 4 are available. Sign the AAB with a private upload key outside Git, enrol in Play App Signing and use internal testing first. Never reuse the preview signing key.
5. Add the Play app signing certificate SHA-256 fingerprint to the site's Digital Asset Links statement alongside active trusted certificates. Check the installed Play build opens without a toolbar. Verify Google sign-in, cancellation, return to dashboard, Android Back, offline timer and reconnect on real devices.
6. Test switching profiles, sign-out and a second account on the same device. Check that a reflection syncs only to the correct user and profile. Verify planner additions, a perfect retry, AI failures and guest recovery. Confirm live pages after publishing.
7. Complete any console testing requirements. Review crash reports and feedback before expanding distribution. For a regression halt rollout, revert the affected web change with a new commit and republish. Deliver Android fixes with a higher version code.

[Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311) · [Store assets](https://support.google.com/googleplay/android-developer/answer/9866151) · [Target API](https://support.google.com/googleplay/android-developer/answer/11926878)
