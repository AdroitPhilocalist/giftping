# GiftPing vendor demo — 30-minute walkthrough

This is the vendor side only. The admin appears once, for the approval step, and the customer side appears only to show the finished storefront. No customer journey, no checkout, no internal analytics.

The run is built for a local production build at `http://localhost:3000`, not the dev server. The public `www.giftping.in` deployment is a separate step and is currently blocked by a domain suspension, so do not promise a live public URL during this demo.

The story is simple: a boutique applies, a human approves it, it stocks its shelf, an order arrives, the boutique packs it, and the dashboard shows what it earned, what came back, and what is payable.

---

## Before the demo

### Environment

Use the production build, not `next dev`.

```bash
cd /Users/ricky/Downloads/GiftPing-Dev
npm start
```

If the server is not running, build first and then start:

```bash
npm run build
npm start
```

### Windows and viewports

Use two separate browser sessions so you never sign out mid-demo just to approve an application.

- **Main window:** a fresh incognito window at `1440 × 900`, signed out, on `/vendor/register`. This is the applicant, then the vendor.
- **Admin window:** a separate browser or a second incognito profile at `1280 × 800`, already signed in as the admin on `/admin/vendors`. Keep it behind the main window and switch to it only for the approval.

Do not use two tabs in the same session. They share cookies, so signing in as the admin would sign the vendor out.

Browser zoom at 100%, bookmarks bar hidden. Close Slack, email, and any notification pop-ups.

### Demo accounts

| Role | Email | Who | Use |
|---|---|---|---|
| Vendor | `test-vendor@giftping.test` | Meera Kapoor, Lumière Keepsakes | The full portal: products, orders, returns, payouts, settings |
| Applicant | `demo.ananya@giftping.test` | Ananya Iyer, customer | The live application and approval |
| Admin | `test-admin@giftping.test` | Piyush Saha | The approval step only |

Password for all three: `TestPass123!`

Do not show the password on screen. Keep it in a note beside you.

The applicant account is consumed by the demo: once approved, it owns a boutique and cannot apply again. Before each run, use a fresh shopper from Appendix A. If `/vendor/register` shows a status panel instead of the wizard, that account has already applied; pick the next one.

### Demo data to confirm before you start

| Item | What should be there |
|---|---|
| Boutique | Lumière Keepsakes, approved, Jaipur |
| Dashboard | 5 live products, 1 awaiting review, 0 `Needs changes`, 0 `Low stock (≤5)` |
| Products | Personalised Photo Frame, Engraved Wooden Keepsake Box, Jaipur Keepsake Box, Memory Scrapbook Album, Custom Name Necklace live; Amber & Oud Soy Candle Trio in review; one hidden internal QA draft |
| Product to open | Engraved Wooden Keepsake Box — live, 1 photo, engraving on (Name on the box, 18 characters) |
| Variant to open | Jaipur Keepsake Box — live, one variant (Finish: Teal, 53 in stock) |
| Orders | 13 orders containing your items. Use `GP-100226` for Accept, `GP-100220` for a shipped AWB, `GP-100188` for a delivered order; `GP-100223` is a backup that already shows the courier form |
| Returns | 1 requested return on `GP-100188`, Jaipur Keepsake Box, reason: Quality problem |
| Payouts | Payable now ≈ ₹15,475.50 (9 due lines), Waiting for the hold period ₹0, Paid so far ₹0, 7-day hold, bank ending 9012 |
| Settings | Pickup: 12 Craft Lane, Bani Park, Jaipur, Rajasthan 302016 |
| Branding | No logo or banner uploaded — the empty state and the generated shopfront art are the expected look |
| Applicant | `demo.ananya@giftping.test` is still a customer with no vendor profile |

The hidden QA draft is named `Overnight QA Test Candle Set`. Leave it alone unless the client asks; it is an internal test row.

### Tabs to keep ready

Keep one main tab for the run. Open these only when needed:

- `/vendor/register` — the signed-out front door and, after sign-in, the application
- `/vendor/terms` — the seller terms linked from the application and the money panel
- `/admin/vendors` in the admin window — the approval queue
- `/vendors/lumiere-keepsakes-c9cef8` — the public storefront, for the close
- `/vendor/dashboard` — the fallback if a navigation gets stuck

### Approval decision

Choose one before the demo starts.

**Live approval (recommended):** submit the application, switch to the admin window, approve it, and refresh the applicant window. This is the only way to show the role change and the approval state. It consumes the applicant account.

**Status-only option:** submit the application and stop on “Application received”. Explain that approval happens in admin, then switch straight to the prepared vendor. Use this only if you are short on time or the admin window is not ready.

The script below assumes live approval.

### Do not click or promise

- Do not click `Create an account`. Supabase cannot send the confirmation email while `giftping.in` is suspended, so a live sign-up fails. Use a seeded shopper and the `Sign in` link.
- Do not use Google sign-in or phone OTP. Google OAuth keys are empty and `PHONE_OTP_ENABLED=false`.
- Do not click `Book courier`. Shiprocket credentials are currently rejected, so the call fails even though the button is enabled. Show the package form and the prepared AWB instead.
- Do not promise approval emails, push notifications, or vendor messages arriving on localhost. The approval writes an in-app notification; the email cannot send.
- Do not promise live labels, live pickup, or live tracking. The shipped order uses prepared tracking data.
- Do not promise a product limit. The intended vendor cap is not enforced yet.
- Do not claim the public site is deployed from this build. It is a local production build.
- Do not erase or suspend accounts from admin. The vendor demo does not need it.

### Rehearsal checklist

- `/vendor/register` signed out shows the shopfront pitch, the three steps, the money panel, and the terms link.
- Signing in as the applicant lands back on `/vendor/register` with the five-step wizard.
- The wizard blocks Continue on a missing field and on a bad GSTIN, PAN, IFSC, phone, or pincode.
- The review step shows the business, tax, payout, and pickup rows with Edit links.
- Submitting shows the “Application received” panel and the toast.
- The admin window sees the application under Pending applications after a refresh.
- Approving flips the applicant window to “Application approved” on refresh.
- The approved account reaches `/vendor/dashboard`; its dashboard is empty, which is expected.
- `test-vendor@giftping.test` sees the populated dashboard and the six-item portal nav.
- The Engraved Wooden Keepsake Box opens with its photo and the engraving section; the Jaipur Keepsake Box shows the Finish variant.
- `GP-100226` shows two pending items and an `Accept order` button.
- Accepting it changes the items to confirmed and shows the courier package form.
- `GP-100220` shows the shipped state with an AWB and a tracking link.
- Returns shows one requested return on `GP-100188`.
- Payouts shows the payable, hold, and paid totals, and the empty settlement state.
- Settings saves unchanged and shows the `Saved.` toast.
- The public storefront opens and shows the boutique's products.

---

## Run of show at a glance

| Time | Section | What the client sees |
|---|---|---|
| 0:00–1:30 | Opening | The frame: vendor side only, application to payout |
| 1:30–3:30 | The front door | The pitch, the three steps, the money, the terms |
| 3:30–9:00 | The application | Five steps, validation, review, submit, “under review” |
| 9:00–11:30 | Approval | Admin queue, approve, role change, approved state |
| 11:30–13:30 | Portal and dashboard | Empty new boutique, then the populated dashboard |
| 13:30–18:30 | Products | Statuses, photos, engraving, variants, add-product form |
| 18:30–20:30 | CSV import | Template, validation, preview, drafts |
| 20:30–23:30 | Orders | Accept, pack, courier handoff, prepared tracking |
| 23:30–25:00 | Returns | What was requested, what it does to earnings |
| 25:00–26:30 | Payouts | Payable now, hold period, settlement empty state |
| 26:30–28:30 | Settings and branding | Storefront look, support details, pickup address |
| 28:30–30:00 | Storefront and close | The finished boutique and the next step |

---

## 0:00–1:30 — Opening

**Goal:** Set the frame and make this feel like running a boutique, not touring a settings menu.

**Do this:**

1. Start in the main window on `/vendor/register`, signed out.
2. Leave the mouse still for a moment.
3. Point to the hero headline `Open your boutique in the mall` and the two actions, `Create an account` and `Sign in`. Do not scroll yet.
4. Keep the admin window hidden behind it.

**Say this:**

> Today I'm showing the vendor side only. We'll follow one boutique from application to approval, then run the shop: products, orders, returns, payouts, and the storefront the customer sees.
>
> The admin appears once, for the approval, because that is a real gate. The customer side appears once at the end, because that is the point of all this.
>
> Three things to watch. First, the application is a real review process, not an instant account. Second, the vendor only ever sees their own products, orders, returns, and money. Third, the dashboard is the operating system: stock, fulfilment, returns, and payouts in one place.

**They should see:** A polished vendor front door with a clear pitch and two actions.

**If it goes wrong:** If the page is slow, keep talking and do not refresh. Remote Supabase is the bottleneck, not the page code.

**World-class / security note:** Vendor pages are role-gated and disallowed in `robots.txt` (the rule is `/vendor/` plus `/vendor$`, so it never catches the public `/vendors/...` boutique pages). A customer cannot reach the portal by typing the URL; the server checks the role and the approved vendor profile on every request.

---

## 1:30–3:30 — The front door: what a boutique is buying

**Goal:** Show that the vendor offer is a storefront plus an operating system, and that the money is stated plainly.

**Do this:**

1. Point to the eyebrow `Sell on GiftPing` and the headline `Open your boutique in the mall`.
2. Read the first paragraph: a real storefront, its own shopfront, banner, logo and brand story, and one place to run products, orders, returns, and payouts.
3. Scroll to `Three steps to your shopfront`.
4. Point to `Apply in five minutes`, `We review it`, `Open your doors`.
5. Scroll to `A storefront, and the till behind it`.
6. Point to the four cards: storefront, product tools, orders/returns/couriers, payouts you can audit.
7. Scroll to `How you get paid`.
8. Point to the three pairs: `Commission — Per order`, `Earnings clear — 7 days`, `If an order is refunded — In proportion`. Read the small print under each.
9. Click the `vendor terms` link. Point to the at-a-glance strip and the clause headings: becoming a vendor, your boutique, your products, commission, getting paid, packing and couriers, returns and refunds.
10. Go back to `/vendor/register`.

**Say this:**

> This is the vendor proposition in one page. It is not “list your products on a marketplace”. It is a shopfront on Boutique Avenue, with the till behind it.
>
> The three steps are deliberately boring: apply, get reviewed, open. The review is the trust layer. Shoppers are buying gifts, often for people they love, so we do not let an unvetted shop in.
>
> The money is stated plainly because vendors ask about it first. Commission comes out of the payout for the order; nobody invoices you up front. Earnings clear seven days after delivery, which covers the returns window. And if one item is refunded, only that item's earnings shrink.
>
> The terms are public and readable before you apply. That matters: a vendor should be able to read the rules before handing over bank details.

**They should see:** The pitch, the three steps, the four benefit cards, the money panel, and the terms page.

**If it goes wrong:** If the terms page is slow, stay on the money panel and say the full terms are linked there. Do not read the clauses aloud.

**World-class / security note:** The commission rate is per boutique and is deliberately not printed on the public page. It is set by GiftPing and applied at settlement, so the vendor sees the net payout for each line. Bank details are collected only after the applicant has seen the terms.

---

## 3:30–9:00 — The application: five steps, then a human decision

**Goal:** Show a serious application that is still pleasant to complete, with validation that helps rather than punishes.

**Do this:**

1. In the main window, click `Sign in` (not `Create an account`).
2. Sign in as `demo.ananya@giftping.test` with `TestPass123!`.
3. You land back on `/vendor/register`. Point to the heading `Apply to sell on GiftPing.` and the line `Four short sections — your business, your tax details, where we send your earnings, and where couriers collect from.`
4. Point to the form on the left, and the live shopfront preview and progress rail on the right. The preview uses the business name as you type.
5. **Step 1 — Business.** Fill:
   - `Business / brand name`: `Ananya Paper & Thread`
   - `Business type`: `Sole proprietorship`
   - `Tagline (optional)`: `Hand-bound journals and paper keepsakes.`
   - `Brand story`: `Small-batch journals, albums and paper keepsakes, bound by hand in Bengaluru.`
   - `Customer support email`: `demo.ananya@giftping.test`
   - `Support mobile number`: `9876543210`
6. Click `Continue`. Point out that the step is saved as you go, and the rail shows where you are.
7. **Step 2 — Tax.** Fill:
   - `GSTIN`: `29ABCDE1234F1Z5`
   - `PAN`: `ABCDE1234F`
8. Before clicking Continue, type an invalid GSTIN such as `29ABCDE` and tab away. Show the inline error. Correct it, then continue.
9. **Step 3 — Payout.** Fill:
   - `Account holder name`: `Ananya Iyer`
   - `Account number`: `123456789012`
   - `IFSC`: `HDFC0001234`
10. **Step 4 — Pickup.** Fill:
    - `Address`: `12 Craft Lane, Indiranagar`
    - `City`: `Bengaluru`
    - `State`: `Karnataka`
    - `Pincode`: `560001`
11. **Step 5 — Review.** Point to the four summary groups and the `Edit` links. Point to the `What happens next` card (a human reads every application, usually within a day or two). Point to the declaration: the details are accurate and the vendor terms and commission structure are accepted.
12. Tick the terms checkbox. Do not submit yet.
13. Point to the note: nothing is published until the team approves it.

**Say this:**

> This used to be sixteen fields on one page. That reads like a tax office, and the bank details arrived before the applicant had any reason to trust us. So it is now five steps: business, tax, payout, pickup, review.
>
> The progress rail is not decoration. You can step back to any section before you submit, and the answers are kept. The preview on the right is the shopfront they are applying for, using their own name.
>
> The validation is the useful kind. A GSTIN has a shape, a PAN has a shape, an IFSC has a shape, and an Indian mobile number starts with 6 to 9. We tell you which field is wrong while you are still on it, not after you submit.
>
> The review step is the last chance to check the bank account and the pickup address. Those are the two things that cause real trouble later: paying the wrong account, or sending a courier to the wrong door.

**They should see:** A five-step wizard with a live preview, inline errors, and a review summary.

**If it goes wrong:** If the preview does not update, keep typing the business name; it updates on change. If a seeded shopper already has a vendor profile, the page shows a status panel instead of the wizard — switch to the next shopper in Appendix A.

**World-class / security note:** The application is submitted under the applicant's own session, and the database's row-level security enforces one profile per user and a pending status. The bank account number is encrypted before it is stored; only the last four digits are ever shown back. The server re-validates every field, so the browser cannot skip a rule.

---

## 9:00–11:30 — Approval: the gate between applicant and vendor

**Goal:** Show that approval is a real, audited human decision, and that it changes what the account can reach.

**Do this:**

1. Still in the main window, click `Submit application`.
2. Show the toast `Application submitted — we'll review it shortly.`
3. The page refreshes to the `Application received` panel: `Your application is under review`. Point to the shopfront illustration and the line that nothing entered is shown to shoppers.
4. Switch to the admin window at `/admin/vendors`. Refresh.
5. Under `Pending applications (1)`, find the `Ananya Paper & Thread` card.
6. Point to the review card: the business type, support email and phone line, the brand story, GSTIN, PAN, `Bank: Ananya Iyer · ••••9012 · HDFC0001234`, and the pickup address. Only the last four digits of the account are shown.
7. Click `Approve`. The toast says `Approved`.
8. Switch back to the main window and refresh. The panel changes to `Application approved` and `Ananya Paper & Thread is live in the mall`.
9. Click `Go to vendor dashboard`. Point to the empty dashboard: 0 `Live products`, 0 `Awaiting review`, 0 `Needs changes`, 0 `Low stock (≤5)`, and the heading `Welcome back, Ananya`.
10. Stop here. Do not add products from this account.

**Say this:**

> Submitting does not create a shop. It creates an application. The applicant stays an ordinary customer, and the shop stays invisible, until a human approves it.
>
> This is the admin side: the full application in one card, with the bank account masked to the last four digits. The reviewer can see the tax details and the pickup address without ever seeing the full account number.
>
> Approving does two things at once: it marks the boutique approved, and it changes the account's role from customer to vendor. That role is what opens the portal. The applicant cannot get in by guessing the URL before this moment.
>
> And this is what a brand-new boutique looks like: zero products, zero orders, zero payouts. Every shop starts here. We're going to switch to a boutique that has been running for a few weeks so you can see the operating system with real work in it.

**They should see:** The submitted state, the admin review card, the approved state, and an empty new dashboard.

**If it goes wrong:** If the admin window does not show the application, refresh once. If approval succeeds but the main window still shows “under review”, refresh the main window. If the role change does not take effect, sign out and back in as the applicant; the server will read the new role.

**World-class / security note:** Approval, rejection, suspension, and commission changes are logged to the audit trail. The applicant never sees the admin queue, and the admin never needs the applicant's password. Rejection requires a written reason, which is shown to the applicant instead of a generic refusal.

---

## 11:30–13:30 — The portal and the dashboard

**Goal:** Switch to the running boutique and show that the dashboard answers the four questions a vendor asks every morning.

**Do this:**

1. In the main window, open the avatar menu in the header and choose `Sign Out`.
2. Sign in as `test-vendor@giftping.test` with `TestPass123!`.
3. You land on `/vendor/dashboard`. Point to the welcome line `Welcome back, Meera` and the line under it, `Here's how Lumière Keepsakes is doing in the mall.`
4. Point to the six-item nav: Dashboard, Products, Orders, Returns, Payouts, Settings.
5. Point to the four stat cards: 5 `Live products`, 1 `Awaiting review`, 0 `Needs changes`, 0 `Low stock (≤5)`.
6. Scroll to `Get started`. Point to `Add a product` and `View my storefront`.
7. Do not click `View my storefront` yet; save it for the close.

**Say this:**

> This is the operating system. The four cards are the four questions: what is live, what is waiting on us, what needs fixing, and what is about to sell out.
>
> The numbers are not vanity metrics. “Awaiting review” is the queue the vendor can act on. “Needs changes” is where a rejected product comes back with a reviewer note. “Low stock” is the one that costs money if it is ignored.
>
> The nav is deliberately short. Products, orders, returns, payouts, settings. There is no separate analytics maze and no place where a vendor can wander into another boutique's data.
>
> A new boutique starts at zero. This one has been running for a few weeks, which is why the cards and the order list have real work in them.

**They should see:** The populated dashboard, the stat cards, the six-item nav, and the get-started actions.

**If it goes wrong:** If the dashboard is slow, use the nav and keep the same talk track. If the counts look different from the table above, read them from the screen instead of the document; the point is the four questions, not the exact number.

**World-class / security note:** The portal resolves the signed-in user to their own vendor row and scopes every query to that vendor id. A vendor cannot open another boutique's product, order, return, or payout by changing a URL.

---

## 13:30–18:30 — Products: the shelf and the listing

**Goal:** Show the full product lifecycle: statuses, photos, variants, engraving, and the add-product form.

**Do this:**

1. Click `Products` in the portal nav.
2. Point to the list: five `Live`, one `In review`, one `Hidden` (the internal QA draft).
3. Point to the row actions. On a live product: `Hide`, `Edit`, `View`. On the in-review product: `Edit` only. On a hidden product: `Resubmit for review` and `Edit`.
4. Open `Engraved Wooden Keepsake Box`.
5. Point to the `Live` badge and the `Photos` panel. Point to the `Main` badge on the first photo, and the hints: JPEG, PNG or WebP, at least 400px, up to 8 photos, first is the main photo.
6. Scroll through the form sections: Basics, Type-specific details, Pricing & stock, Who & when is it for?, Personalised text on the photo (optional), Variants (optional).
7. In `Pricing & stock`, point to price, sale price, stock, SKU, weight, GST and HSN. Say that weight feeds the courier booking, and GST and HSN feed the invoice.
8. In `Personalised text on the photo (optional)`, point to the toggle, the `Name on the box` label, the `18`-character limit, `Customers must enter text`, and the lettering style. Under the preview, change `Try a name (to test how it fits)` to `Ananya`, then type a long line to show the shrink-to-fit and the limit warning. Leave it without saving.
9. Go back to Products and open `Jaipur Keepsake Box`. Scroll to `Variants (optional)` and point to `Finish: Teal`, the price adjustment, and the per-variant stock (53). Say that variants are real stock, not labels.
10. Go back to Products and click `Add product`. Point to the same sections on a blank form.
11. Fill only the first few fields: name `Hand-bound Memory Journal`, category `Anniversary`, product type `Diaries & Journals`, price `1299`, stock `20`, and a short description.
12. Do not click `Create product`. Point to the note `Save the details first — you'll add photos on the next screen.`
13. Say that saving creates the product in review and the next screen is the photo manager.
14. Go back to Products. Click `View` on a live product to show the customer-facing product page, then return to the portal.

**Say this:**

> The product list is a queue, not a catalogue dump. The badge tells the vendor what they can do next. Live products can be hidden, edited, or viewed on the storefront. A product in review can only be edited. A hidden or rejected product can be resubmitted.
>
> Photos come first because they sell the gift. Up to eight, the first is the main photo, and the uploader processes them for the web automatically. A product with no photo is not ready to go live, and the list nudges the vendor to add one.
>
> The form is longer than a normal marketplace listing because this is a gifting catalogue. Weight and GST are not paperwork; they feed the courier booking and the invoice. The category answers “what is the moment?” and the product type answers “what kind of thing is it?”. Both are real browse paths.
>
> The engraving section is the one that makes a gift personal. The vendor draws the text box on the photo, sets the character limit and the lettering style, and the shopper sees exactly where the name will sit. A live edit goes back to review, so a vendor cannot quietly change a listing that customers already trust.
>
> Variants are real inventory. If the teal finish sells out, only that variant sells out.
>
> I'm stopping before `Create product` because saving would add a real draft to this demo boutique. The flow is the same as the product we just opened: details first, photos next, then review.

**They should see:** The product list with statuses and actions, the photo manager, the full product form, the engraving preview, the variant row, and the blank add-product form.

**If it goes wrong:** If the photo does not appear, say the uploader accepts JPEG, PNG or WebP up to 4 MB and the first photo becomes the main one. If the engraving preview is missing, the product has no primary photo; open a product that has photos. Do not save the new product just to make the preview appear.

**World-class / security note:** Image upload is a rate-limited route handler, not a server action, so larger files are handled safely. Images are validated and resized server-side, and a product is capped at eight photos. A vendor can only upload to their own product; the ownership check runs through their session. Editing a live product sends it back to review, and every change is snapshotted for the reviewer.

---

## 18:30–20:30 — CSV import: a whole catalogue at once

**Goal:** Show that a real boutique can onboard a catalogue without typing every product by hand.

**Do this:**

1. Go to Products and click `Import from CSV`.
2. Point to the explanation: up to 200 products per file, photos added afterwards, one product at a time.
3. Click `Download the CSV template`. Open it or point to the downloaded file.
4. Expand `What goes in each column?`. Point to the required columns (`name`, `category`, `price`, `stock`) and the optional ones (`sale_price`, `sku`, descriptions, weight, GST, HSN, tags, occasions, recipients, variants).
5. Point to the category list, occasion list, and recipient list on the page. Say that the import uses the same vocabularies as the storefront filters.
6. If you prepared the sample file from Appendix B, upload it. Otherwise, upload the downloaded template.
7. Show the preview: `3 products are ready to import` at the top, and any row-level errors with the spreadsheet row number and the column name. If a row is bad, the preview switches to `Problems to fix` and the import button is disabled until the file is corrected.
8. Point to the `Import 3 products` button.
9. Do not click it in the main run. Say that the import is all-or-nothing and creates hidden drafts, and that you are leaving the demo catalogue untouched for the next run.
10. Point to `Earlier imports` if any exist; if the list is empty, explain that past imports are listed here with the product count and time when there are some.

**Say this:**

> Most boutiques already have a spreadsheet. Asking them to retype sixty products is how onboarding dies. So the import takes the spreadsheet, validates every row with the same rules as the manual form, and tells you exactly which row and which column is wrong before anything is written.
>
> It is all-or-nothing. One bad row does not create half a catalogue. And the products arrive as hidden drafts, so the vendor can add photos and check them before sending them for review.
>
> The file is hashed, so uploading the same file twice is refused. That protects against a double-click turning into a duplicate catalogue.
>
> For this run I'm stopping at the preview. If I click import, three real drafts land in the boutique. The preview is the important part: this is where a vendor finds out that row 7 has a sale price above the price, or a category we do not carry.

**They should see:** The import page, the template, the column reference, the validation preview, and the earlier-imports list.

**If it goes wrong:** If the upload rejects the file, check that it is a CSV under 500 KB and that the header includes `name`, `category`, `price`, and `stock`. If the sample file has already been imported, the page refuses it as a duplicate; that is the feature, not a failure.

**World-class / security note:** The server re-parses and re-validates the CSV; it does not trust the browser preview. The commit runs in one transaction, is scoped to the signed-in vendor, and is rate-limited. Imported products start hidden, so a bad row cannot appear in the mall.

---

## 20:30–23:30 — Orders: accept, pack, hand to the courier

**Goal:** Show the fulfilment queue and the exact personalisation details the vendor must honour.

**Do this:**

1. Click `Orders`.
2. Point to the page description: paid orders containing your products; accept, pack, book a courier; the customer is kept up to date.
3. Point to the order list. Use `GP-100226` — confirmed, two pending items: Jaipur Keepsake Box and Memory Scrapbook Album. Point to `Your earnings` at the top right of the card.
4. Point to the ship-to block: recipient, address, city, state, pincode, mobile.
5. Point to the item lines on `GP-100226`. The Jaipur Keepsake Box carries personalisation — recipient `Divya`, occasion `Anniversary`, and the message `Thank you for everything.` Say that the engraving line (`Engrave: “…”`) appears the same way on a product that has engraving switched on.
6. On `GP-100226`, click `Accept order`.
7. Show the toast `Order accepted — pack it, then book the courier.` The item badges change to `confirmed` and the `Book courier pickup` form appears.
8. Point to the package fields: `Weight (g)` (pre-filled from the products), `Length (cm)`, `Breadth (cm)`, `Height (cm)`.
9. Do not click `Book courier`. Say that the booking hands off to Shiprocket, and that courier credentials are rejected in this environment.
10. Scroll to `GP-100220` (shipped). Point to the shipment summary: status, courier, AWB, ETA, and `Track`.
11. Do not open the external tracking link. Say the in-app timeline and the AWB are the customer-facing view.
12. Point to one cancelled order and the line `This order was cancelled.` Say cancelled and refunded orders stay visible for the record but cannot be fulfilled.

**Say this:**

> Fulfilment starts from the order, not from a shipping tool. The vendor sees the items, the exact personalisation, the gift message, and the address in one card.
>
> The engraving line is deliberately loud. If the customer typed “Ananya”, the vendor must engrave “Ananya”, not a guess. The same applies to the gift message and the wrap choice.
>
> Accepting the order is a claim. It tells the customer and the platform that this boutique has seen it and is packing it. Only after that does the courier form appear.
>
> The package details are pre-filled from the product weights, but the vendor can correct them. That is what the courier prices and routes on.
>
> In production, `Book courier` creates the pickup, assigns an AWB, and starts the tracking updates. The credentials are rejected in this local environment, so I'm showing the handoff and the prepared shipped order instead. The shipped card is exactly what the vendor sees after a successful booking.

**They should see:** The order cards, personalisation lines, Accept action, package form, and a shipped order with an AWB.

**If it goes wrong:** If Accept says there is nothing waiting, the order was already accepted in a previous run. There is only one usable pending order in the prepared data, so reset the demo data before a run that needs the Accept moment again. If the courier button is clicked by mistake, the error is a Shiprocket credential failure; say the integration is not live locally and move on.

**World-class / security note:** Every fulfilment action re-checks that the signed-in user owns an approved vendor and that the order contains that vendor's items. Accepting only touches the vendor's own lines, never another boutique's items in the same order. Courier booking is resumable: the shipment row is claimed first, every external id is saved as soon as it exists, and a retry continues instead of creating a second shipment.

---

## 23:30–25:00 — Returns: visible, read-only, and honest about the money

**Goal:** Show that returns are not hidden from the vendor, and that refunds flow through to earnings.

**Do this:**

1. Click `Returns` in the nav; the page title is `Returns & refunds`.
2. Point to the description: GiftPing reviews return requests and handles the customer; the vendor does not need to do anything here. Read the first sentence aloud.
3. Point to the `Return requests` section and the one request: `GP-100188`, Jaipur Keepsake Box × 1, status `requested`, `Quality problem`, and the customer's note about a scratch on the lid.
4. Point to the absence of vendor action buttons. This is deliberate.
5. Scroll to `Refunds on your items`. It says `None so far.` in the prepared data; explain that a processed refund appears here with its amount and reason.
6. Say what happens to the payout: the item's earnings shrink in proportion, and if it was already paid out, the difference comes off the next payout.

**Say this:**

> Returns are where marketplaces usually go quiet. The vendor finds out weeks later, through a deduction they cannot explain. Here the request is visible as soon as it is raised, with the order, the item, the reason, and the customer's own words.
>
> The vendor does not decide the return. GiftPing reviews it centrally so the customer gets one consistent answer, and the vendor is not put in the position of arguing with a gift recipient.
>
> The money is still transparent. A refund reduces that item's earnings in proportion; it does not touch the rest of the payout. If the money was already paid, the difference is carried onto the next settlement. That is the line that prevents “where did this deduction come from?”.

**They should see:** One requested return with the customer's note, no vendor action buttons, and the refunds section.

**If it goes wrong:** If the request is missing, it may have been decided in a previous run; use the section as an explanation and show the payout deduction section instead. Do not create a return from admin during this demo.

**World-class / security note:** The returns page reads through the vendor's own session, so row-level security only returns requests and refunds on their products. Return decisions and refunds are central admin actions, not vendor actions. A vendor cannot approve their own refund or see another boutique's return.

---

## 25:00–26:30 — Payouts: what is payable and why

**Goal:** Close the money loop: what the vendor earned, what is still in hold, and what has been paid.

**Do this:**

1. Click `Payouts`.
2. Point to the description: earnings become payable 7 days after delivery, and the bank account ending 9012.
3. Point to the three cards: Payable now, Waiting for the hold period, Paid so far. In the prepared snapshot all 9 lines have cleared the hold, so payable is about ₹15,475 and waiting is ₹0.
4. Point to the `Settlements` section. In the prepared data it says `No payouts yet.` Explain that a settlement appears here once GiftPing pays a batch, with a `Statement` link that downloads the CSV.
5. Point to `Refund deductions` if present; in the prepared data the section is hidden because there are no open debits. Explain that a refund on an already-paid item appears there as a negative line and comes off the next payout.
6. Explain that when a line is still inside the hold, it appears under `Coming up` with its order, product, payout, and payable date. Point to that section if it is present.

**Say this:**

> This is the page that answers “where is my money?”. Payable now is what has cleared the hold. Waiting is what is still inside the seven-day window after delivery. Paid so far is what has actually left.
>
> The hold is not a delay for its own sake. It is the returns window. While a line is still in hold, the vendor can see the order, the product, and the date it becomes payable, so a payout is auditable rather than a lump sum.
>
> If a refund lands after a payout, it does not rewrite history. It becomes a deduction on the next payout, and the vendor can see exactly which order caused it.
>
> The statement link downloads the settlement as a CSV, which is what an accountant actually wants.

**They should see:** The three totals, the empty settlement state, and — if present — the upcoming lines, statement link, and refund deductions.

**If it goes wrong:** If the numbers differ from the table above, read them from the screen. If the page is slow, keep the three-card explanation and skip the line-by-line scroll.

**World-class / security note:** Payout totals are computed server-side from settlement lines, not from a client-supplied figure. The vendor id comes from the session, and the payout read is scoped to that id. Settlement records are created and paid by GiftPing, not by the vendor.

---

## 26:30–28:30 — Settings and branding: the shopfront the customer sees

**Goal:** Show that the vendor controls their identity and support details, while the money and legal details stay with GiftPing.

**Do this:**

1. Click `Settings`.
2. Point to the first line: commission, bank account, and legal details are managed by GiftPing; contact support to change them.
3. Point to the two branding slots at the top: `Logo` (`Add a logo`, circular, 512×512) and `Storefront banner` (`Add a banner`, 16:5, 1600×500 ideal). Say the public storefront falls back to generated shopfront art until a banner is uploaded.
4. Scroll to `Your boutique`: tagline, brand story, support email, support phone. Point out that the support phone is also used to register the courier pickup.
5. Scroll to `Pickup address`: address, city, state, pincode, with the note that changing it re-registers the pickup at the next booking.
6. Click `Save changes` without editing anything. Show the `Saved.` toast.
7. Do not upload a logo or banner in the main run unless you have a prepared image and want the change to persist.

**Say this:**

> The vendor owns their shopfront: the logo, the banner, the tagline, the brand story, and the support details the customer sees. The empty state is honest; a new boutique gets generated shopfront art until they upload their own.
>
> The support phone is not just a contact field. Couriers use it for the pickup, so it has to be a real 10-digit number.
>
> The commission, the bank account, and the legal details are read-only here on purpose. Those are the things that should not be self-service. A vendor changes them by talking to GiftPing, and the change is audited.
>
> Saving with no changes is a safe way to show the action works. I'm not uploading a logo because that would change the storefront for every later run.

**They should see:** The branding slots, the boutique fields, the pickup address, and the save confirmation.

**If it goes wrong:** If the save fails, the error appears above the button; read it and do not retry more than once. If an upload is attempted and fails, say the accepted formats are JPEG, PNG and WebP and move on.

**World-class / security note:** Settings updates are server-validated and scoped to the signed-in vendor. Commission and bank details are not writable from the portal at all. A pickup-address change is picked up at the next courier booking rather than silently changing an in-flight shipment.

---

## 28:30–30:00 — Storefront and close

**Goal:** End on the thing the vendor is actually buying: a storefront in the mall.

**Do this:**

1. In the portal, click `View my storefront`, or open `/vendors/lumiere-keepsakes-c9cef8`.
2. Point to the storefront hero (generated art because no banner is uploaded), the boutique name, the tagline, the brand story, the rating, and the product grid.
3. Click one product to show the customer-facing listing, then go back to the storefront.
4. Point to the product grid and say the vendor controls the products, prices, stock, photos, and personalisation.
5. Return to `/vendor/dashboard`.
6. Stop on the dashboard.

**Say this:**

> This is the point of everything we just did. The vendor's products are in the mall, presented as gifts, with the boutique's own identity around them.
>
> The application proved the boutique is real. The dashboard is how they run it. The storefront is what the customer sees.
>
> The next step is the production cutover and a short list of infrastructure follow-ups: the public domain, outbound email, live courier credentials, and the final mobile pass. The vendor workflow itself is ready to operate.

**They should see:** The public storefront, the product grid, and a product page.

**If it goes wrong:** If the storefront is slow, stay on the dashboard and describe the storefront from the `View my storefront` button. Do not refresh repeatedly.

**World-class / security note:** The public storefront is indexable, appears in the sitemap, and is separate from the gated portal. The portal is disallowed in `robots.txt`, and it never renders customer or admin data. The storefront only shows approved, active products from that boutique.

---

## Feature coverage map

Use this to check that every vendor-side feature was at least shown or explained. “Point to” means show the control and explain it; “open” or “click” means interact with it.

| Area | Feature | Where it appears |
|---|---|---|
| Vendor front door | Pitch, three steps, storefront benefits, money panel, vendor terms | 1:30–3:30 |
| Application | Five steps, business, tax, payout, pickup, review, live preview, inline validation, server validation, terms acceptance, submit | 3:30–9:00 |
| Approval | Pending queue, masked bank details, approve, role change, approved state, audit trail | 9:00–11:30 |
| Portal | Role gate, approved-vendor gate, six-item nav, boutique name, sign-out | 11:30–13:30 |
| Dashboard | Live products, awaiting review, needs changes, low stock, get-started actions | 11:30–13:30 |
| Products | List, statuses, hide, edit, view, resubmit, photos, main photo, engraving placement, variants, price, sale price, stock, SKU, weight, GST, HSN, tags, occasions, recipients | 13:30–18:30 |
| Product creation | Blank form, sections, save-then-photos flow, review state | 13:30–18:30 |
| CSV import | Template, column reference, category/tag vocabularies, preview, row errors, all-or-nothing, drafts, duplicate-file refusal, import history | 18:30–20:30 |
| Orders | Order list, items, personalisation, gift message, ship-to, accept, package details, courier handoff, shipped AWB, tracking, cancelled state | 20:30–23:30 |
| Returns | Requested return, customer note, read-only vendor view, refunds on items, payout effect | 23:30–25:00 |
| Payouts | Payable now, hold period, paid so far, upcoming lines with due dates when in hold, statement CSV, refund deductions | 25:00–26:30 |
| Settings | Logo, banner, tagline, brand story, support email, support phone, pickup address, read-only commission/bank/legal, save | 26:30–28:30 |
| Storefront | Public boutique page, generated art fallback, rating, product grid, product page | 28:30–30:00 |
| Security | Role checks, approved-vendor checks, RLS scoping, encrypted bank account, masked details, audit log, image validation, CSV re-validation, resumable courier booking | Throughout, explicit at approval, products, and orders |
| SEO | Portal disallowed in `robots.txt`, public storefront indexable and in the sitemap | Throughout, explicit at close |
| Mobile | Responsive portal nav, forms, product list, order cards | Optional responsive view; rehearse before showing |
| Accessibility | Labels, inline errors, focus states, keyboard forms, reduced motion | Throughout |

---

## Appendix A — Applicant rotation

Each application consumes the shopper account. Use one per run, in this order:

1. `demo.ananya@giftping.test`
2. `demo.arjun@giftping.test`
3. `demo.divya@giftping.test`
4. `demo.ishita@giftping.test`
5. `demo.karan@giftping.test`
6. `demo.meera@giftping.test`
7. `demo.neha@giftping.test`
8. `demo.priya@giftping.test`
9. `demo.rahul@giftping.test`
10. `demo.rohan@giftping.test`
11. `demo.siddharth@giftping.test`
12. `demo.sneha@giftping.test`
13. `demo.vikram@giftping.test`
14. `demo.aarav@giftping.test`

All use `TestPass123!`.

There is no “reset this application” control in the UI, deliberately: a submitted application is a real record. If you need a clean run and have used every shopper, reset the dev database from the seed rather than editing the application by hand.

## Appendix B — Prepared CSV for the import preview

Save this as `vendor-import-demo.csv` before the demo, or paste it into a spreadsheet and export as CSV. It uses real category names and valid tag vocabularies.

```csv
name,category,price,sale_price,stock,sku,short_description,description,weight_grams,gst_rate,hsn_code,tags,occasions,recipients,variants
Hand-bound Memory Journal,Anniversary,1299,1099,20,DEMO-CSV-01,A linen journal for years of notes.,A hand-bound linen journal with 160 cream pages and a ribbon marker.,600,18,4820,journal;linen;keepsake,anniversary;birthday,for-her;for-parents,Size:A5:0:12|Size:A6:-200:8
Pressed Flower Frame,Birthday,899,,25,DEMO-CSV-02,Real pressed flowers in a slim brass frame.,A brass frame with hand-pressed seasonal flowers and a cream mount.,450,18,9701,frame;pressed flowers;keepsake,birthday;housewarming,for-her;for-parents,
Letterpress Note Set,Thank You,649,,40,DEMO-CSV-03,Twelve letterpress cards and lined envelopes.,Twelve cotton-paper cards printed on a vintage press with lined envelopes and a wax seal.,300,18,4820,stationery;cards;letterpress,thank-you;housewarming,for-colleagues;for-him,
```

The preview should say three products are ready to import. If you commit, they arrive as hidden drafts and need photos.

## Appendix C — If you are running long

Cut in this order:

1. Skip the invalid-GSTIN demonstration in the application.
2. Skip the “edit an existing product” section and show only the product list and the add-product form.
3. Skip the live approval and use the status-only option, then go straight to the prepared vendor.
4. Skip the CSV upload and just point to the template, the column reference, and the preview explanation.
5. Skip the shipped-order tracking card and use only `GP-100226`.
6. Skip the branding section and show only the settings read-only note.
7. Skip the public storefront and close on the dashboard.

Do not cut the application submit, the approval (or the explanation of it), Accept order, Returns, or Payouts. Those are the moments that prove the vendor workflow.

## Appendix D — If something breaks

| Problem | What to do |
|---|---|
| `/vendor/register` shows a status panel instead of the wizard | The account has already applied. Use the next shopper in Appendix A. |
| Sign-in returns the applicant to the home page | Sign in again with `redirectTo=/vendor/register`, or open `/vendor/register` after signing in. |
| The admin queue does not show the new application | Refresh once. If it still does not appear, the submit did not complete; check the main window for an error. |
| Approval succeeds but the applicant still sees “under review” | Refresh the applicant window. If the role is still stale, sign out and back in. |
| The new dashboard is empty | That is correct. It is a brand-new boutique; switch to `test-vendor@giftping.test` for the populated portal. |
| The product list counts differ from the document | Read them from the screen. The four questions matter more than the exact number. |
| The engraving preview is blank | The product has no primary photo. Open `Engraved Wooden Keepsake Box`, which has photos. |
| The courier button fails | Shiprocket credentials are rejected locally. Say the integration is not live in this environment and move to the shipped order. |
| The return request is missing | It may have been decided in a previous run. Explain the flow and show the payout section instead. |
| The payout page has no statement link | No settlement has been created yet. Point to the empty state and explain that the CSV appears with a settlement. |
| The public storefront looks like generated art | No banner or logo is uploaded. That is the expected fallback, not a bug. |
| A page redirects to sign-in unexpectedly | Sign in again. The session may have expired. |
| The admin window signs the vendor out | You are using one cookie jar. Use a separate browser or incognito profile for admin. |

## Appendix E — Cleanup after the demo

- If you submitted the application and approved it, the applicant account now owns a boutique. That is expected; use the next shopper for the next run.
- If you accepted `GP-100226`, the items are now confirmed. That is expected; the order can still be used to show the courier form, but a repeat run that needs the Accept moment again needs the demo data reset.
- If you saved the settings form unchanged, nothing changed except the success toast.
- If you uploaded a logo or banner, the storefront now uses it. Replace it with the intended asset or clear it before the next run.
- If you committed the CSV import, the three products are hidden drafts. Add photos or leave them hidden; do not promise the client a clean catalogue unless you reset the demo data.
- Close the main incognito window so the applicant and vendor sessions are cleared. Close the admin window too.
- Do not leave the admin window open on screen after the demo.
