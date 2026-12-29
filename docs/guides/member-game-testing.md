# Membership games: setup and testing

The member receives one randomly selected enabled game per order. Robin's Secret Delivery selects a server-random 5%, 10% or 15% reward; the default chances are 60%, 30% and 10%. Memory Match awards 5% for zero or one pair, 10% for two pairs, and 15% for all three; the default limit is five two-card turns. The admin can change Robin's chances and the number of turns for new games. Catching Gifts has six falling gifts, each with eight seconds to choose its lane: 0–1 catches earns 5%, 2–3 earns 10%, and 4–6 earns 15%. The server records each catch and its deadline.

Rewards apply to products only, with no rupee cap; delivery and gift wrap are excluded. Buyers choose either their game reward, an eligible coupon, or GiftPing Score. GiftPing funds the discount; agreed vendor payouts remain unchanged. A game remains assigned across refreshes, cart edits, tabs, and unpaid payment retries. Once an order is paid, a subsequent order may start a new game.

## Setup

1. Apply the membership foundation and `supabase/migrations/20261228130000_member_robin_game.sql` once. If already applied, do not rerun them.
2. Apply `supabase/migrations/20261228140000_member_memory_game.sql` once in the same Supabase project. The code and new migration must both be present for Memory Match.
3. Apply `supabase/migrations/20261228150000_member_catching_gifts.sql` once. Catching Gifts is off for checkout until enabled in the admin page.
4. Set `MEMBER_GAME_ENABLED=true` in the local or test deployment environment and restart/redeploy it. Production defaults to disabled.
5. In **Admin → Member games**, control the master switch, game availability, Robin odds, and Memory Match turn limit. Changes apply to games started afterward; existing sessions keep their settings. The deployment environment switch still takes precedence.
6. Use an active simulated member and a separate non-member. Do not grant test memberships in a live environment. Subscription payments and provider webhooks require their separate setup.

## Checks

- On the admin page, preview all three games, replay them, and verify no order or real reward is created. Check mobile and keyboard use. Save settings and reload; invalid odds or turn counts must be rejected.
- With multiple games enabled, start games over separate paid-order cycles and observe that any enabled game can be assigned. To test each one without repeated paid orders, temporarily enable only that game for new sessions in the demo environment, restoring the original setting afterward. An already-started game is not reassigned.
- As an eligible member with a cart, open checkout and start a game. Robin shows its applicable odds before the envelope is chosen. Memory Match shows its turn limit and reward tiers; test matching and nonmatching pairs. Reload mid-game and continue; hidden cards stay hidden, matched pairs and turns persist, and the reward cannot be rerolled.
- Reload, open a second tab, edit the cart or retry an unpaid order. Confirm the assigned game and result remain unchanged. In Catching Gifts, verify a missed or expired gift, a refresh during a round, repeated requests, and each reward tier; only one catch per gift should count. A non-member and an expired member cannot start or use a reward. Test direct requests for another user's session and repeated or invalid card choices.
- Choose the game reward, an eligible coupon and GiftPing Score in turn. Confirm only the selected product discount applies, totals and GST update, and wrapping and delivery are not discounted. Check live courier quotes are refreshed; free-delivery eligibility can change as a result of the lower product total.
- Using only test-mode payment credentials, confirm a payment and verify a later paid-order cycle can start a new game. Check vendor payout snapshots are unchanged. A failed or abandoned unpaid order keeps the original session. Admin previews never require payment.

Automated tests and a mocked gateway cannot prove real Razorpay or Shiprocket behavior. Use controlled test accounts and no real payment details, and review the resulting test orders.
