# WhatsApp diary reminders: setup and test

The WhatsApp feature is disabled by default. It only sends diary reminders to active members who verified their number and separately opted in. Marketing is not included. The schedule combines the existing admin defaults and the member's selected extra diary reminder days. Expired members, paused events and opted-out numbers receive no new diary reminders.

## Before enabling

1. Obtain the owners' Meta Business and WhatsApp Business Platform Cloud API account, business phone-number ID, access token, app secret and supported Graph API version. Set up the test environment and an approved test recipient. See [Meta's WhatsApp platform documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/).
2. Apply `supabase/migrations/20261228120000_whatsapp_diary.sql` once in the correct Supabase test project, after the membership and diary migrations. Never execute it twice. This stores verified numbers, permission choices and the verification rate limits.
3. Create and obtain approval for an **authentication** template with a six-digit code body parameter and a **COPY_CODE** button. Configure its name in `WHATSAPP_OTP_TEMPLATE`. Create a diary reminder template with exactly two body text parameters: (1) occasion label and (2) time until the occasion. The text must tell recipients they can reply STOP; configure its approved name in `WHATSAPP_REMINDER_TEMPLATE`. Both use `WHATSAPP_LANGUAGE`, default `en`. Meta decides template eligibility, category and pricing; verify the final template and costs with Meta.
4. Configure Meta's WhatsApp webhook for the deployed HTTPS URL `/api/webhooks/whatsapp` and subscribe to incoming messages. Set a private verification token in Meta and `WHATSAPP_VERIFY_TOKEN`; set the Meta app secret in `WHATSAPP_APP_SECRET`. STOP, UNSUBSCRIBE, OPT OUT and OPT-OUT withdraw diary-message consent for that verified number. Confirm the webhook is verified and incoming messages arrive before enabling sends.
5. Configure server-only values shown in `.env.example`. Use a long, random `WHATSAPP_OTP_SECRET` of at least 32 characters and protect it like a password. Set the Graph version (for example `v22.0`, or the current version supported by your Meta app), sender ID, access token, template names and language. Never put these secrets in public environment variables, source control, chat or the browser. Keep `WHATSAPP_ENABLED=false` until setup is complete.
6. Deploy the code to the test website, verify that the test database and the Razorpay **test** key mode match, then enable `WHATSAPP_ENABLED=true` only in the test environment. Restart or redeploy after changing environment variables. Test the full flow before any production configuration.

## Test with consent and approved test numbers

- As an active simulated member, open Account → Notification settings. Verify a number that belongs to the tester by entering the WhatsApp OTP; it expires after 10 minutes. Wrong codes, replay, more than five guesses and excessive requests must fail. Verify that a nonmember cannot start verification.
- Confirm verification alone does not enable reminders. Opt in explicitly, and then opt out; confirm the choice persists. Changing/reverifying a number resets the choice to off. Withdrawal remains available after membership expires.
- Create an event due on a selected reminder lead time in a controlled test account. First use the cron dry run; then trigger a real test send only with the tester's permission. Confirm one message at the expected time. Repeat the job and confirm no duplicate message. Check that an expired membership, paused event and opted-out account do not receive messages.
- Reply STOP from the verified test number and confirm the incoming webhook turns reminders off. Repeat the webhook and verify the result stays off. A forged webhook signature must be rejected.
- Test failures and provider timeouts. The reminder ledger keeps the send claim even if Meta returns an error or the result is ambiguous; this prevents duplicate messages but can mean a reminder is missed. Review provider-side delivery status and logs rather than blindly resending.
- Test account data export and account deletion, including cleanup of the verified number, consent and code requests.

The code and isolated tests do not establish that Meta templates, webhook delivery, charges, or real messages work for the owners' account. Do not enable on a real-money/live deployment until that external end-to-end test succeeds and the client confirms message limits and costs.
