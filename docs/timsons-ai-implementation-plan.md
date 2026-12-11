# Timson's AI — Implementation Plan

## Status

- Development branch: `feat/timsons-ai-foundation`
- Production branch: `main` (unchanged)
- Backend: Supabase project `dtgspwsxwslntlayqcbe`
- AI provider: OpenAI
- Deployment policy: staged; no production deployment without review and approval.

## Existing LMS invariants

The AI integration must preserve:
- Existing Admin, Teacher, and Student roles and session behavior.
- Lesson access enforcement through the existing lesson authorization path, including `get_lesson()` and `private.can_access_lesson()`.
- Teacher/student assignment boundaries.
- Existing subscription, trial, invitation, and level-access rules.
- Existing answer-key confidentiality. Students must never receive teacher/admin answer keys or hidden grading rubrics from the browser.
- Existing progress and rating records and all current lesson content.

Never place OpenAI credentials, Supabase secret/service-role keys, answer keys, or privileged prompts in browser code or Git.

## Proposed runtime

Browser client -> authenticated Supabase Edge Function -> OpenAI API.

The Edge Function must:
1. Require a valid Supabase user JWT.
2. Resolve the caller's current role from trusted database state; do not authorize from user-editable metadata.
3. Enforce per-role and per-student data boundaries.
4. Load lesson context only through existing permission-aware database functions.
5. Never load or return private answer keys to student-facing requests.
6. Validate request size, supported skill, lesson path, and conversation/session identifiers.
7. Apply rate limits and usage limits before calling OpenAI.
8. Store minimal session and assessment metadata; avoid retaining unnecessary sensitive student text.
9. Return structured, validated feedback and handle provider errors without exposing secrets.
10. Log operational metadata without logging API keys, full prompts, or unnecessary personal data.

## AI modules

- Tutor: explain concepts and guide practice without simply revealing protected answers.
- Writing: rubric-based feedback, revision suggestions, and progress tracking.
- Speaking: transcript-based feedback initially; live audio is a later milestone.
- Listening: lesson-aligned listening practice and comprehension feedback.
- Reading: comprehension questions, evidence-based feedback, and vocabulary support.
- Teacher assistant: lesson preparation and review of assigned students only.
- Admin assistant: platform-level diagnostics and authorized lesson-management workflows.

## Admin-controlled lesson editing

AI-generated lesson changes must be drafts first. The system must validate the target lesson, preserve the existing lesson schema, show a diff/preview, record the acting admin and timestamp, and require explicit admin confirmation before writing to the authoritative lesson store. Never let a student or teacher invoke admin lesson mutation paths.

## Data model proposal (to finalize against live schema)

- `ai_sessions`: owner, role snapshot, module, lesson reference, timestamps, status.
- `ai_messages`: session, speaker, structured content, timestamps, retention metadata.
- `ai_assessments`: student, skill, lesson reference, rubric version, score, feedback, evidence, timestamps.
- `ai_learning_recommendations`: student, recommendation, rationale, source assessment/progress references, status.
- `ai_usage_events`: user, model, token counts, cost estimate, request status, timestamps.

All tables must have RLS and narrowly scoped policies. Student records are visible only to that student, assigned teacher(s) where applicable, and administrators. Teacher access must be checked against active teacher-student links on every request.

## Delivery sequence

1. Isolated development database branch and schema/security review.
2. Minimal authenticated AI gateway with OpenAI secret stored only in Supabase Edge Function secrets.
3. Tutor prototype using permission-filtered lesson context.
4. Writing and reading feedback.
5. Speaking and listening workflows.
6. Teacher and admin tools.
7. Usage controls, observability, accessibility, and regression tests.
8. Pull request review, staging acceptance tests, then separately approved production release.

## Acceptance criteria

- Existing login, role routing, lesson viewer, invitations, subscriptions, progress, messaging, and dashboards continue working.
- Unauthenticated calls are rejected.
- Student A cannot access Student B's sessions, assessments, or teacher relationship.
- A teacher cannot access an unassigned student's records.
- Students cannot retrieve answer keys or admin-only lesson drafts.
- OpenAI key is absent from all client assets and Git history.
- Model/provider failures do not corrupt lesson progress or existing LMS data.
- AI writes are auditable and admin-confirmed.
- Production `main` and production database remain unchanged until staged tests pass and release is approved.
