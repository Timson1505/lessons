# Live Classroom — implementation notes

This branch adds the first Live Classroom foundation to Timson's existing static GitHub Pages application.

## Included
- Dedicated responsive Live Classroom page linked from the Admin, Teacher and Student dashboards.
- Additive Supabase schema for live classes, invitations, attendance, classroom chat, materials, assignments and submissions.
- RLS on all seven new public tables; private material bucket with class-scoped Storage policies.
- Supabase Edge Function `livekit-token` with JWT verification, server-side profile role checks, class membership checks, status and join-window validation, short-lived room tokens and server-timestamped attendance heartbeats.
- LiveKit browser room connection, microphone/camera toggles, screen sharing and realtime classroom chat.

## External configuration required
Set these secrets in Supabase Dashboard → Edge Functions → Secrets:
- `LIVEKIT_URL` (for example, the secure LiveKit Cloud WebSocket endpoint)
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

Do not place these values in GitHub, HTML, browser JavaScript or public environment variables.

## Current limitations
- LiveKit media connection remains unavailable until the three LiveKit secrets are configured.
- Browser-based multi-user video, microphone, camera and screen-share QA still needs to be run with two real accounts and HTTPS.
- Whiteboard collaboration, recording/egress, moderation controls, notifications, material upload UI, assignment UI, recurrence and admin analytics are follow-up work.
- Attendance uses server-side token/heartbeat/leave timestamps; production-grade disconnect reconciliation should be completed with a verified LiveKit webhook before treating it as an audited attendance record.
- The existing subscription model is not changed and no new paid restrictions are activated.

## Security notes
- LiveKit secrets are server-only.
- Student room access is invitation-based.
- Teachers can manage only their own classes and linked students; admins retain override access.
- Student submissions cannot set grades or teacher feedback.
- Storage bucket is private and class membership is required to read class materials.
