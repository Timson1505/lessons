# Timson's Marketplace — implementation notes

## Scope in this branch

This branch adds a marketplace foundation to the existing Timson's static GitHub Pages application and existing Supabase project. It does not create a second application or authentication system.

### Pages

- marketplace.html — live Supabase teacher directory, filters, sorting and pagination.
- marketplace-profile.html?slug=<teacher-slug> — public teacher profile, packages, availability, reviews, favorite, message, report and booking request.
- become-a-teacher.html — authenticated teacher/student application and private certificate uploads.
- my-teaching-profile.html — teacher profile, photo, subjects, qualifications, experience, lesson packages, weekly hours, blocked dates, reviews and earnings ledger.
- my-bookings.html — student/teacher/admin booking list, booking actions, review submission and Live Classroom link.
- my-favorites.html — persistent student favorites.
- marketplace-admin.html — application review, private certificate access, teacher verification/feature/suspension, booking overview, review/report moderation and settings.

Existing dashboard navigation is extended; existing authentication and profiles are reused. Marketplace messages use the existing message_conversations and message_replies tables. A student can initiate a private teacher enquiry through a server-authorized RPC, and the conversation opens in the existing Messages page.

## Database migrations

Apply in filename order:

1. 20261225010000_teacher_marketplace_foundation.sql
2. 20261225010100_marketplace_hardening_and_integrations.sql
3. 20261225010200_marketplace_quality_and_admin_controls.sql
4. 20261225010300_marketplace_privilege_hardening.sql

The migrations create 17 marketplace tables, indexes, RLS policies, server-side booking/status/application RPCs, notification and payment-ledger triggers, and a private marketplace-certificates Storage bucket.

### Security model

- Public reads are limited to approved, published teacher profiles and public profile data.
- Public database grants exclude internal teacher user IDs, student IDs in reviews, and private certificate paths.
- Applications and certificates are private to the applicant and administrators.
- Booking writes are RPC-only; clients cannot insert or alter booking, payment, commission or payout ledger rows directly.
- Booking creation locks the teacher profile row, validates the package, timezone, weekly availability, blocked dates, booking notice, price and currency, and rejects overlapping pending/confirmed bookings.
- Commission values are snapshotted on the booking from the single configurable marketplace_settings.commission_rate (default 15%). Client-supplied commission or payment values are not trusted.
- Review insertion is checked against a completed booking; one review per booking is enforced; teacher updates are limited to teacher_response.
- Teacher publication and administrator approval/verification/feature actions are protected by server-side functions and RLS.

## Booking and Live Classroom

The booking flow supports individual lessons in the current UI. The server creates an unpaid payment-ledger row for each booking request. Teacher acceptance changes the booking to confirmed. For online bookings, a database trigger creates a live_classes record and an accepted participant record for the booked student. The booking then exposes a Join Classroom link into the existing Live Classroom page.

The existing Live Classroom must have its LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET Edge Function secrets configured before video rooms can issue tokens. The current branch does not add a second video provider.

The booking RPC uses teacher-local timezone availability and stores booking timestamps as timestamptz (UTC). The current interface provides weekly availability and a date/time request field; a full drag-and-drop monthly calendar, reschedule workflow and automated reminder scheduler remain future work.

## Payments: status and provider evaluation

The ledger tables are in place for payments, commission snapshots and teacher payouts. **No real payment is collected and no payout is initiated in this branch.** Payment rows begin as unpaid; a commission ledger entry is created only after a trusted server-side payment status update to paid. No client-side success message can mark a payment paid.

Provider research for a Kyrgyzstan-based platform:

- **Finik is the strongest local candidate to validate first.** Its official documentation describes hosted/Web SDK acquiring, Visa acceptance, webhooks and split payments between active Finik partner accounts. Split payments require Finik to enable the feature for the merchant account and each recipient needs an active account. Confirm legal-entity/ИП eligibility, KYC, fees, currencies, refunds and cross-border settlement directly with Finik before integration.
- **Payoneer Mass Payouts is a possible international payout rail**, not a complete customer checkout solution. Its documentation describes API-based marketplace payouts to registered payees across supported countries and currencies; exact eligibility and Kyrgyzstan payout corridors must be confirmed for the Timson's legal entity and each teacher.
- **Stripe Connect is not presently a safe default for a Kyrgyzstan-based platform entity.** Kyrgyzstan is not listed in Stripe's current global supported-country list. Cross-border Connect payouts also require both platform and connected-account countries to be supported.

Do not enable a checkout button or mark payments paid until a provider contract, merchant credentials, webhook signature verification, refund flow, payout flow and reconciliation have been tested.

## Validation completed in this branch

- Marketplace JavaScript syntax: passed with Node-compatible parser check.
- Existing Messages JavaScript syntax: passed; a pre-existing malformed line break in messages.js was corrected while adding conversation deep-link support.
- Existing Live Classroom module syntax: passed as an ES module.
- All four migrations were executed against the connected Supabase schema inside a transaction that was rolled back.
- The rollback test verified RLS is enabled on all 17 marketplace tables; public role cannot execute booking RPCs or read private applications; authenticated clients cannot directly insert bookings or payment rows; clients cannot update commission rows; and public profile reads do not expose user IDs, student IDs or certificate paths.
- This is schema/permission validation, not a two-account browser end-to-end test. The migrations have not yet been applied to production.

## Deployment sequence

1. Review and merge this feature branch into main.
2. Apply the four Supabase migrations to project dtgspwsxwslntlayqcbe in filename order using the normal Supabase migration workflow.
3. Confirm the private marketplace-certificates bucket and its policies exist.
4. Verify the profile-photos bucket remains available for teacher avatars.
5. Confirm LiveKit Edge Function secrets are configured before testing Join Classroom.
6. Test with separate student, teacher and administrator accounts. Do not create fake production teacher profiles or ratings.

## Not yet complete

- Real payment checkout, signed payment webhook endpoint, refund processing and provider payouts.
- Full multi-student group booking semantics and group-class capacity allocation.
- Reschedule requests, reminder scheduling, email notifications and cancellation/refund automation.
- A full monthly calendar with selectable server-returned time slots; current availability is weekly rules plus server-side validation at request time.
- Teacher/student comparison UI and personalized recommendations.
- Pretty /marketplace/teachers/{slug} paths. GitHub Pages currently uses marketplace-profile.html?slug=...; the page sets canonical, Open Graph and Person structured metadata dynamically.
- Full end-to-end browser tests on deployed Pages with separate test accounts.

No mock teacher profiles, fake reviews, fake booking statistics or simulated payment success are included.
