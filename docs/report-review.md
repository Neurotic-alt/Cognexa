# Cognexa report review

The project operator should review private student_data rows whose key starts with ai-report- in the protected backend dashboard. Check regularly and after every release. No automated email alert is sent. Restrict access to reviewers, treat excerpts as untrusted and do not copy student information into public tickets.

Prioritise safety and personal information reports. Reproduce with synthetic examples, record the fix without student identifiers and verify it in Companion or Quiz Studio. Remove reports once review and follow-up are complete. Account deletion removes these rows too.

Before broader release, verify with a disposable account that submitting an edited excerpt creates one owner-scoped row, excluded from ordinary study sync. Check that a second account cannot see it and that deletion clears the report. Confirm provider retention, age suitability, AI safeguards and data disclosures against actual production configuration.