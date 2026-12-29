# Membership setup and test checklist

Membership checkout is disabled by default. The website code and database migration must both be installed before enabling it. The annual price is the final customer price, inclusive of any applicable GST. The membership's tax invoice and refund handling need a confirmed business policy and implementation before production use.

## Database

1. Open the correct test project in Supabase and select **SQL Editor** → **New query**.
2. Paste the complete contents of `supabase/migrations/20261227180000_membership_foundation.sql` and run it once. Do not repeat it if it already succeeded. Then run `supabase/migrations/20261227183000_diary_membership_access.sql` once, after the foundation migration succeeds.
3. Confirm that the membership tables are present under **Table Editor**. Do not change row-level security or service-role grants manually. The diary migration sets `membership_entitlement_mode` to `test`; it must match the application's Razorpay key mode. Before switching to live keys, explicitly change that setting to the JSON string `"live"` and verify live access. Never share a live database with a test deployment that can grant test entitlements; use separate projects.

## Razorpay and deployment

1. Use valid Razorpay test-mode API key and secret in the server environment. Do not expose the secret in a browser or share it in chat. Ensure Subscriptions is available for the account.
2. Configure a test-mode Razorpay webhook pointing to the publicly reachable deployment's `/api/webhooks/razorpay` URL. Use the same webhook signing secret as the server's `RAZORPAY_WEBHOOK_SECRET`. Enable `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, and `subscription.completed` events; keep any existing payment events enabled.
3. Deploy the code and set `MEMBERSHIP_CHECKOUT_ENABLED=true` in the test deployment only after the database, credentials, and webhook are ready. Redeploy/restart as required by the hosting platform. A webhook cannot reach localhost without a publicly reachable tunnel.
4. Open **Admin → Membership**, verify the price and visibility, and allow purchases. Admin price changes affect new subscriptions only. Existing subscriptions retain their original recurring price.

## End-to-end checks

- With a new customer in Razorpay test mode, start checkout and complete a successful test subscription payment. Verify the account becomes active only after the signed `subscription.charged` webhook is delivered, and that its paid period is one year.
- Try a failed or abandoned payment and verify it does not grant membership. Check webhook delivery and server logs if payment succeeds but activation remains pending.
- Change the admin price; check that a new customer sees the new price and the earlier subscription retains its old renewal price in Razorpay.
- Cancel from the membership account page. Confirm renewal is cancelled with Razorpay and access remains through the paid end date. Also test cancelling an unpaid pending subscription.
- Test a renewal, duplicate webhook delivery, a failed renewal, and cancellation using Razorpay's supported test tools. Verify no duplicate membership payments or duplicate access periods are created.
- Test account deletion with an active subscription: cancellation must be required first.
- Verify a member can view and edit their diary, but an inactive customer cannot read or edit the diary through pages, actions, photo endpoints, or direct database access. Confirm the sample diary is available, past data is unchanged, reminders pause while inactive, and a renewed paid period restores access.

Do not use this checklist as evidence that live payments, GST invoicing, or refund workflows are ready; those require separate verification and policy decisions.
