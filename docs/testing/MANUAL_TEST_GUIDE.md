# GiftPing — End-to-End Manual Testing Guide

**Purpose:** Check the customer, vendor and admin journeys, the fixed vendor-price model, and the integrity of orders, pricing, returns and reporting. This guide is for the **demo environment only**. It is a test plan, not evidence that the checks have already passed.

**Current test address:** [giftping-beta.vercel.app](https://giftping-beta.vercel.app/). The code and the database connected to the environment can change independently. Verify the version before testing. Use `http://localhost:3000` only when the developer has started the application and confirmed which Supabase project it uses.

**Guide updated:** 5 December 2026, based on the codebase. The [previous guide](archive/MANUAL_TEST_GUIDE_PREVIOUS.md) is retained for historical reference only: its older assumptions, product names, order numbers and actions have not been validated against the current site. If it conflicts with this guide, do not follow it.

> **Deployment status:** The diary default-reminder controls described in section 10 were local when this guide was updated. The required `reminders_enabled` column was later found in the connected Supabase project; check that the new admin page is present in the website you are testing before running section 10B. Confirm migration and deployment status with the developer if uncertain.

> **Not implemented:** The diary gift-plan strip is not connected to the current diary page; an HSN/GST suggestion service and GiftPing warehouse fulfilment option have been discussed, not implemented. Do not report their absence as a defect against current requirements.

## 0. Read this before testing

### 0.1 Safety and test environment

1. Confirm with the owner that this is the disposable test site and that other testers know you are testing. Demo data is shared; numbers and statuses change after tests.
2. Before any **payment, refund, courier booking, return pickup, real email/SMS/push notification, campaign, bank transfer or bulk message**, check the provider account, destination and test mode with the owner. A demo order or `giftping.test` email does **not** prevent an external provider call. Do not dispatch, refund or transfer money for existing simulated orders.
3. Prefer actions that can be reversed. Record original product prices, stock, statuses, theme switches, notification preferences and settings before modifying them; restore them afterward. Create named `QA-...` fixtures for destructive tests.
4. Never upload actual certificates, bank details, customer data, phone numbers or personal photos. Synthetic GST certificates in the demo are **not genuine proof**. Do not share the database backup, service keys, test passwords or private vendor documents with unauthorised people.
5. If a third-party integration is not verified in test mode, mark that test **BLOCKED**, not pass or fail. A realistic provider response in a screen is not proof that a real operation occurred.
6. If testing locally, first confirm the SQL migration in [20261205120000_diary_reminder_defaults.sql](../../supabase/migrations/20261205120000_diary_reminder_defaults.sql) has been applied to the connected database before exercising the new diary code. Do not run the data reset or old seed scripts as part of testing.

### 0.2 Accounts and fixture preparation

Existing demo accounts use the shared test password in the project’s original testing materials. At the time of writing, the guide lists it below; keep it within the testing team and change demo credentials when appropriate.

| Role | Email | Use |
| --- | --- | --- |
| Admin | `test-admin@giftping.test` | Reviews, dashboards and settings |
| Vendor | `test-vendor@giftping.test` | Lumière Keepsakes and its products |
| Customer | `test-customer@giftping.test` | Shopper, diary, cart and orders |

**Demo password:** `TestPass123!` for the three accounts above and the additional demo accounts seeded during the refresh. This is a demo credential, not a production password.

Additional accounts include `demo.v2.customer01@giftping.test` through `demo.v2.customer24@giftping.test`; vendor accounts include `demo.v2.vendor01@giftping.test` through `demo.v2.vendor11@giftping.test` except number 03, whose shop uses the Lumière account. Application accounts are `demo.v2.application1@giftping.test` through `demo.v2.application3@giftping.test`.

Use separate browser profiles or private windows for admin, vendor and customer. For a proper end-to-end run prepare or identify:

- One approved **GST-registered** demo vendor, one approved **unregistered** vendor, and separate pending applications for each. Do not assume a vendor's status without checking.
- Two disposable products: one simple fixed-price item and one with variants; one live product with an existing demo order for the moderation test. The refreshed dataset may not include variants; create one through the test vendor and admin flow.
- One disposable, delivered, eligible order item for a return; another eligible order for a cancellation; a multi-vendor order; a pending/unpaid order; and a coupon eligible for a test cart. Seeded order IDs and coupon availability can change.
- A transparent PNG or WebP cutout, an opaque image, an invalid/oversized image, and a clearly labelled fictional GST certificate PDF/image. Some checks need the vendor to save a product before images can be managed.
- A test email inbox you control **only if** the provider is configured for the test and you are authorised to send. Email addresses on the reserved `.test` domain are fictional and need not receive messages.

### 0.3 How to record a result

For each case, record **PASS**, **FAIL**, **BLOCKED**, **NOT RUN**, or **NOT APPLICABLE**. A case passes only when its expected result is actually observed. For failures record the case ID, date/time and timezone, environment/URL, role, browser/device, product or order reference, exact steps, expected result, actual result, and a redacted screenshot or error message. Avoid passwords and personal or financial data.

Keep the following run log:

| Run date/time and timezone | URL / commit or build | Tester | Browser / device | Migration status | Provider test modes confirmed? |
| --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |

Use the sections in order for a first run. **P1** cases cover critical behaviour; **P2** cases provide broader regression coverage. Cases marked **[external]** require the checks in 0.1 first.

### 0.4 Quick deployment and data check

**ENV-01 · P1 — Identify the build.** Open the site and `/admin/products` as admin. On a deployment with the newer dashboard, expect a **Product dashboard** with catalogue filters, not only the old review/pricing list. Check the admin menu for **Sales** and **Orders**. If these differ from your local version, record the environment; do not assume Vercel contains unpushed code.

**ENV-02 · P1 — Check demo data.** Open the product and order dashboards. As of the last refresh, there were 50 products and 80 simulated orders, but later tests, cancellations and cleanups can change counts. Confirm at least one live, pending and inactive/rejected product, a vendor, and varied order states. Do not fail a test solely because a seeded name or count has changed.

**ENV-03 · P1 — Mark integrations.** Record whether Razorpay, Shiprocket, Resend/email, OneSignal/push and any SMS service are configured and actually in test mode. Check the Vercel deployment and cron status with the owner; a configuration file alone does not prove a job or notification was delivered. Push had previously reported a domain mismatch for this Vercel URL; recheck rather than assume it is fixed.

**ENV-04 · P2 — Browser setup.** Test once on desktop and once at a narrow phone viewport. Use a second browser/profile for separate roles. Reset any filters, test products, switch settings and temporary files when finished.

### 0.5 — Test execution checklist

Fill one result per case: **PASS / FAIL / BLOCKED / NOT RUN / N/A**. Use the case ID when reporting a problem.

| Case | Priority | Result / issue reference |
| --- | --- | --- |
| SHOP-01 | P1 | |
| SHOP-02 | P1 | |
| SHOP-03 | P1 | |
| SHOP-04 | P2 | |
| SHOP-05 | P2 | |
| AUTH-01 | P1 | |
| AUTH-02 | P1 | |
| AUTH-03 | P1 | |
| AUTH-04 | P2 | |
| AUTH-05 | P2 | |
| VEND-01 | P1 | |
| VEND-02 | P1 | |
| VEND-03 | P1 | |
| VEND-04 | P1 | |
| VEND-05 | P1 | |
| PROD-01 | P1 | |
| PROD-02 | P1 | |
| PROD-03 | P1 | |
| PROD-04 | P1 | |
| PROD-05 | P1 | |
| PROD-06 | P2 | |
| ADM-P01 | P1 | |
| ADM-P02 | P1 | |
| ADM-P03 | P1 | |
| ADM-P04 | P1 | |
| ADM-P05 | P1 | |
| ADM-P06 | P1 | |
| ADM-P07 | P1 | |
| ADM-P08 | P2 | |
| CART-01 | P1 | |
| CART-02 | P1 | |
| CART-03 | P1 | |
| CHECK-01 | P1 | |
| CHECK-02 | P1 | |
| CHECK-03 | P1 | |
| CHECK-04 | P2 | |
| ORD-01 | P1 | |
| ORD-02 | P1 | |
| ORD-03 | P1 | |
| ORD-04 | P1 | |
| ORD-05 | P1 | |
| RET-01 | P1 | |
| RET-02 | P1 | |
| ORD-06 | P2 | |
| SALES-01 | P1 | |
| SALES-02 | P1 | |
| SALES-03 | P2 | |
| SALES-04 | P1 | |
| CORP-01 | P1 | |
| VEND-06 | P2 | |
| NOTIF-01 | P1 | |
| NOTIF-02 | P2 | |
| DIARY-01 | P1 | |
| DIARY-02 | P2 | |
| DIARY-03 | P1 | |
| DIARY-04 | P1 | |
| DIARY-05 | P1 | |
| DIARY-06 | P1 | |
| MOTION-01 | P1 | |
| MOTION-02 | P2 | |
| ADMIN-01 | P2 | |
| ADMIN-02 | P2 | |
| ADMIN-03 | P2 | |
| ADMIN-04 | P2 | |
| ADMIN-05 | P2 | |
| CLEAN-01 | P1 | |
| CLEAN-02 | P1 | |

## 1. Storefront and discovery

### SHOP-01 · P1 — Home and navigation

1. Sign out and open `/`. Confirm the homepage and navigation load without a blank page.
2. Follow Mall, Occasions, Shop by Type, Boutiques, Corporate Gifting, search, sign-in, wishlist and cart links where visible.
3. Use Back and reload. Open a deliberately invalid product URL.

**Expected:** Links reach the appropriate pages; a missing product shows a suitable not-found page rather than private data or a server error. No console or visible error prevents browsing.

### SHOP-02 · P1 — Search, categories and product types

1. Search for a word from an active demo product; select a suggestion, then search by Enter.
2. Browse an occasion category, a product type and a subcategory. Apply available type/attribute filters, combine filters, remove one and clear all.
3. Try a query with no results and a long or punctuation-heavy search.

**Expected:** Relevant active, available listings appear; no-result state is understandable; controls and pagination work. Inactive, rejected and pending products are not shown as purchasable. Search suggestions do not expose private vendor pricing.

### SHOP-03 · P1 — Product page and boutique

1. Open a live product. Check title, image, description, vendor, customer price, stock, options and product type/occasion details where present.
2. Follow its boutique link. Open a live out-of-stock item if one exists.
3. Compare the displayed image to the described product. Try the image gallery/zoom and a second item.

**Expected:** Correct listing and seller open, customer-facing price is clear, image loads and is appropriate, and an out-of-stock item cannot be purchased. Some current synthetic photos are generic; record mismatches as demo-quality issues rather than claiming the data was verified.

### SHOP-04 · P2 — Mobile and accessibility

1. Repeat home, menu, search, product page and cart on phone width; use keyboard Tab/Enter and zoom text.
2. Enable your device/browser reduced-motion preference and reload.

**Expected:** Controls remain readable and operable without obstructing content. Motion-heavy effects respect reduced motion where implemented; animations must not block shopping.

### SHOP-05 · P2 — Gift finder

1. Open `/gift-finder`, answer questions about recipient, occasion, budget and interests, and view results.
2. Change inputs and try an unusual combination/no results. Open a recommended product.

**Expected:** A relevant result or a useful empty state appears; budget and selections are reflected where supported and links open appropriate products.

## 2. Customer account and privacy

### AUTH-01 · P1 — Registration phone and consent

1. Use a fresh test email/inbox only if account creation and email delivery are authorised. Open `/sign-up`.
2. Try submitting a valid form with phone blank, then an invalid phone, then a valid 10-digit Indian mobile number. Leave marketing consent unchecked; create the account when safe.
3. Open account/profile and notification preferences.

**Expected:** Missing/invalid phone is rejected at sign-up; a valid number is saved as the supplied, **unverified** number—not represented as OTP-verified. Marketing opt-in is not assumed. If email confirmation/provider prevents completion, record BLOCKED with the reason. Profile-edit rules may differ from sign-up rules.

### AUTH-02 · P1 — Sign-in, sign-out and reset

1. Sign in with the demo customer; sign out; verify a protected account URL requires sign-in. Test a deliberately wrong password.
2. **[external]** Only with a controlled inbox and confirmed email test mode, request a reset, use its link and confirm the old/new credential behaviour. Restore the test credential if the owner requests it; never change a shared login without coordination.

**Expected:** The correct account signs in, wrong credentials do not, sign-out removes access, and password reset does not reveal whether unrelated accounts exist. If reset cannot safely be tested, mark that part BLOCKED.

### AUTH-03 · P1 — Role isolation

1. In a customer window try `/admin/products`, `/admin/orders`, `/admin/sales`, `/admin/vendors` and `/vendor/dashboard`.
2. In a vendor window try admin routes and another vendor’s private order/product URL. In an admin window access the admin pages.
3. Try opening another customer’s order or diary person URL while signed in as the test customer.

**Expected:** Unauthorised users are redirected or refused; no other user’s personal data, vendor cost, bank details or certificate is exposed. Admin access works for authorised pages. Owner-only diary data must remain private from other accounts.

### AUTH-04 · P2 — Profile, addresses and preferences

1. Edit the test profile, save and reload. Try invalid values and an optional profile photo.
2. Add/edit a fictional Indian address with a valid six-digit pincode and 10-digit phone; set a default and reload. Try invalid formats.
3. Change diary/email/push preferences, reload and confirm persistence; restore original settings.

**Expected:** Valid data persists, invalid data is rejected clearly, default-address behaviour is consistent, and notification settings persist. A saved phone number is not proof of ownership unless a verification flow succeeds.

### AUTH-05 · P2 — Wishlist and account data export

1. Add a live item to wishlist; reload and remove it. Compare guest behaviour while signed out.
2. **[external]** If notifications are safely configured, use the account’s data-download control and inspect the generated PDF; do not distribute it.

**Expected:** Wishlist changes are scoped to the correct user. The export contains that account’s information and no other user’s information. Export can send an account notice, so verify the email configuration first. On the new reminder build, diary export should reflect enabled state and combined default/extra days.

## 3. Vendor onboarding and private information

### VEND-01 · P1 — Application without GST registration

1. Sign up or use a separate unused test account, then open `/vendor/register`.
2. Complete the business, tax/licence, payout and pickup sections using fictional values. Leave **GSTIN** empty; select the applicable licence declaration and submit.

**Expected:** An otherwise valid application can be submitted without GSTIN or GST certificate. It enters the review process; it is not publicly approved immediately. Do not use real bank or tax identifiers.

### VEND-02 · P1 — GSTIN and certificate validation

1. On a separate application, enter a syntactically valid **fictional** GSTIN and try to continue without a certificate.
2. Try an invalid format and a file larger than 2 MB or an unsupported type; then upload a clearly marked demo PDF, PNG or JPEG within the limit.
3. Review and submit.

**Expected:** A GSTIN requires the certificate; invalid data/files are rejected and a valid demo attachment allows an otherwise valid application to proceed. Validation does not prove the registration is genuine.

### VEND-03 · P1 — Licence declaration

1. In separate runs choose **Yes**, **No**, and **Not sure** for whether products require licences.
2. With Yes, try an empty details field, then provide a fictional licence description. With Not sure, check the optional-details behaviour. Submit/review a suitable application.

**Expected:** Yes requires the requested details; Not sure allows clarification; No does not ask for unnecessary details. The system records a **vendor declaration**; it does not automatically classify every category or verify a licence.

### VEND-04 · P1 — Admin review, PDF and access control

1. As admin open `/admin/vendors`, locate the QA application and open details.
2. Check business, tax registration, licence answers, masked payout/pickup information and certificate availability. Download the application PDF and, where available, the demo GST certificate.
3. Check PDF readability, complete relevant fields and page breaks; compare with the form. In a customer and unrelated vendor session, try the admin download and certificate links.

**Expected:** The admin can review/download the correct private application and certificate; unauthorised accounts cannot. No application PDF should expose a complete bank account number if the UI only stores/displays its last digits. Certificate is an attachment, not a verified government registration.

### VEND-05 · P1 — Approval and rejection

1. Approve one disposable pending application. Separately reject another with an explanatory reason.
2. Check their application/status views, vendor access and notifications; check the approved boutique’s public page.

**Expected:** Each status and recorded reason matches the decision. Only approved vendors get the approved selling access. No unapproved boutique is presented as approved. Do not reuse these fixtures until restored/replaced.

## 4. Vendor product creation and pricing

### PROD-01 · P1 — Create a product for review

1. Sign in as the test vendor and go to `/vendor/products` → add product.
2. Enter a `QA-...` name, description, required occasion category, stock, weight, product type and relevant tags. Enter HSN if known. Save using the fixed-price form.
3. Find it in the vendor list and as admin in `/admin/products` using name/SKU and status filters. Check the public shop.

**Expected:** Product is saved for review, not automatically live; vendor data and type/attributes persist. The vendor supplies the amount to GiftPing; the admin sets customer MRP and selling price. Product creation and image management can be separate steps.

### PROD-02 · P1 — Registered vendor price calculator

1. On a GST-registered vendor’s product form, enter net vendor price **₹100** and vendor GST rate **10%** as a synthetic arithmetic example.
2. Verify GST **₹10** and gross vendor amount **₹110**. Change net to ₹200 and then change the GST rate to 5%; verify gross ₹210 and GST ₹10.
3. With 5% still selected, enter gross **₹105**; verify net ₹100 and GST ₹5. Try blank, negative and invalid values.

**Expected:** Net, percentage and gross are editable and recalculate correctly; GST amount is calculated, not independently editable. Values round to paise. The example is arithmetic only, not a claim that 5% or 10% is the lawful rate for a product.

### PROD-03 · P1 — Vendor without GSTIN

1. Open a product form as an approved vendor whose application has no GSTIN.
2. Set the vendor GST rate to 0%, enter net ₹100 and inspect the gross. Try to submit a nonzero vendor rate.

**Expected:** With 0%, net and gross are ₹100. A non-GSTIN vendor cannot save a nonzero declared vendor GST rate; the customer-sale tax rate is reviewed/set separately by the admin. Registration status and tax treatment are subject to actual verification.

### PROD-04 · P1 — Variants and image background

1. Add a variant option, vendor price adjustment and stock. Save, reopen, and confirm values. Prepare a separate option with zero stock.
2. On product image management, choose a transparent PNG/WebP and a template: Ivory studio, Blush elegance, Sage garden or Festive champagne. Preview and upload; check the main image and change its order.
3. Try a non-transparent image with a template; use **Original photo** for the same opaque file. Test a bad or oversized file.

**Expected:** Variant vendor adjustments persist independently of admin customer adjustments. The transparent item is composited over the chosen template; opaque images are rejected for template composition and can be uploaded unchanged with Original photo if otherwise valid. The feature does **not** automatically remove a white background. A single selection can apply to multiple uploaded photos; the preview is for a single selected file.

### PROD-05 · P1 — Edit, review and vendor notifications

1. As vendor, open an active disposable product and record its current listing and vendor price. Edit an identifiable value and save/send for review. Check the vendor status and notification area.
2. As admin, search for the product, open **View**, examine listing details and review changes. Check the admin notification bell.
3. Approve with prices, or reject a separate pending fixture with a reason. Return to the vendor view.

**Expected:** Saving a live listing warns that it goes back into review and is hidden until approval; review details show meaningful changes if a prior approval snapshot exists. Admin/vendor notifications and rejection reason should correspond to the action. Missing historical snapshots, resubmission semantics or changes made to this test data can affect the display: record any unexpected empty diff or misleading review state with product ID.

### PROD-06 · P2 — CSV import

1. Download the vendor’s current CSV template. Make a small fictional file with required headings and two products, including valid vendor cost and GST values.
2. Preview/import; inspect success/error feedback and the vendor/admin review queues. Re-import the same file and try a file with an invalid field.

**Expected:** Valid rows create reviewable listings using the current fixed-price model; invalid or duplicate cases receive understandable feedback and do not silently create inconsistent prices. Check the template itself for required fields rather than relying on the old guide.

## 5. Admin product management, review and tax estimates

### ADM-P01 · P1 — Catalogue search and filters

1. Sign in as admin → **Products** (`/admin/products`). Record overall counts.
2. Search by a known product name or SKU. Apply one filter at a time: status, vendor, occasion category and stock. Open **More filters** and try product type, occasion/recipient tags, customer-price bounds, photo presence, HSN presence and pricing model.
3. Combine two filters, use **Apply**, navigate to a product and back, clear filters, change sorting and open the next page. Enter a minimum greater than maximum.

**Expected:** Results meet all selected filters; invalid price ranges show an error. Overall summary counts describe the whole catalogue, while the list count reflects filters. Pagination and Back preserve appropriate filter context. Type filtering is for the selected type as implemented; do not assume it automatically includes descendants.

### ADM-P02 · P1 — Stock ranges and responsive columns

1. Use fixtures with stock 0, 1, 10, 11, 50, 51, 100 and 101, if available. Apply each stock filter.
2. View the table with admin navigation expanded and collapsed; repeat on phone width.

**Expected:** Out of stock = 0; low = 1–10; next = 11–50; next = 51–100; over 100 = 101+. The separate historical in-stock filter may mean 1+. Relevant columns remain labelled, values are not confused between vendor and product, and phone cards remain readable. Create missing boundary fixtures rather than assuming seeded stock levels.

### ADM-P03 · P1 — Open product and review pricing

1. Open the pending product from PROD-01. Inspect listing, images, HSN, vendor cost, stock, vendor GST declaration and variants.
2. Enter customer **MRP ₹300**, **selling price ₹220** and, for an arithmetic example, customer GST rate **10%**. Tick the GST/HSN review confirmation.
3. With vendor gross ₹110, check customer gross ₹220, customer tax ₹20, customer net ₹200, and gross price difference ₹110. For a registered vendor’s ₹10 declared input GST, select the full-credit **illustration**: output tax less assumed credit ₹10; estimated margin before other costs ₹100. Select no credit: estimated margin ₹90.
4. Try leaving the review checkbox unticked, an invalid GST rate or selling price above MRP; use a separate fixture with selling price below vendor amount to check the permitted loss.

**Expected:** Values recalculate, invalid inputs are refused, and an authorised admin can approve a valid listing. Full/no input credit is a **scenario**, not a recorded ITC claim. The admin can review/change the customer-sale GST rate; the vendor’s declared rate is not an immutable automatic tax authority. Verify actual tax classification with the CA, not these illustrative numbers.

### ADM-P04 · P1 — Fixed vendor amount and variant adjustment

1. On a pending variant product, note base vendor amount and each vendor option adjustment. Enter MRP, customer selling price and each **customer price adjustment** independently; review the GST rate and approve.
2. Open the live product as customer and choose each option. Compare displayed prices with base customer selling price plus the selected customer adjustment.
3. Place a provider-safe test order only under section 6 conditions and compare its recorded vendor payout to the agreed vendor base plus the applicable vendor adjustment, multiplied by quantity.

**Expected:** The vendor adjustment affects the agreed vendor amount; the customer adjustment affects retail. They need not be equal. Vendor payout snapshots do not become a percentage commission. A loss is allowed if retail is below vendor amount; do not assume a negative margin is a validation failure.

### ADM-P05 · P1 — Review outcomes and customer price changes

1. Approve one QA listing; check its public page, listing status, customer price and vendor-facing state.
2. Reject a different QA listing with a useful reason; check vendor notification and absence from public selling.
3. On an active fixed-price listing, update customer MRP/selling price and review the GST confirmation. Reopen and check values.

**Expected:** The decisions and prices persist. Customer price changes do not silently alter the vendor’s agreed amount. Previously approved order snapshots must retain the amounts recorded when those orders were placed.

### ADM-P06 · P1 — Request changes without hiding

1. Choose an active disposable product with an existing paid order. As admin open **View → Request changes**, try a reason shorter than 5 characters, then submit a clear 5–1,000 character reason.
2. Verify the product remains live immediately after the request and the vendor receives the reason. As the vendor, edit/save it and inspect public and review status.
3. Check the pre-existing order in customer, vendor and admin views.

**Expected:** Invalid reasons are rejected; request is recorded/notified. A request alone keeps the product live; vendor editing sends it for review and temporarily removes it from the storefront. The existing order is not automatically cancelled or refunded.

### ADM-P07 · P1 — Hide product while orders exist

1. Pick a different live disposable product with an existing unfulfilled paid order. Record its order reference and state.
2. Select **Hide product**; read the count/warning and supply a reason. Check vendor notification, storefront, search and new purchase attempt.
3. Reopen the old order and its item in all authorised views. Have the vendor correct/resubmit; approve again if appropriate.

**Expected:** Hidden product is unavailable to new shoppers; the moderation reason is visible to the vendor. Existing orders and their item/price snapshots remain intact and are not automatically cancelled or refunded. Payment already in progress may finish after the warning count was read. Coordinate fulfilment manually if hiding creates a problem.

### ADM-P08 · P2 — Product CSV export

1. Apply a known catalogue filter and select **Export filtered CSV**. Open the downloaded file locally.
2. Compare several rows and columns with the filter and prices on screen. Try as a non-admin or while signed out.

**Expected:** The authorised export represents the filtered product set, with sensible headers and no other vendor’s private values exposed to an unauthorised user. Export has a documented 10,000-row ceiling; large-catalogue behaviour should be checked separately.

## 6. Cart, checkout and the fixed-price money flow

### CART-01 · P1 — Cart and animation

1. As a guest, add an in-stock live product from its page. Watch the add-to-cart animation, cart badge and cart drawer/page.
2. Change quantity, remove the item, then add items from two vendors. Sign in as the test customer and check the cart.
3. At phone width, repeat; also enable reduced motion.

**Expected:** Correct product/options and quantity reach the cart, totals update, and the animation ends in the bag without blocking controls. Guest-cart merge should retain the appropriate items without unexpected duplicates. Motion is reduced where configured. The animation is visual; confirm the actual cart contents, not only the animation.

### CART-02 · P1 — Variants, stock and personalisation

1. Open a live fixture with required options; try adding without choosing them, then choose one and add it. Choose an out-of-stock option.
2. For a personalisable fixture, add a name/message within its limits. Increase quantity beyond available stock and attempt checkout.

**Expected:** Required choices and stock limits are enforced; option label, price adjustment and personalisation remain associated with the correct cart/order item. Out-of-stock or hidden items cannot be newly ordered.

### CART-03 · P1 — Coupon effects

1. In admin, create or identify an eligible **platform-funded test coupon**. Confirm terms, minimum, active dates and usage limits; do not assume old coupon codes remain valid.
2. Apply it to a suitable QA cart, then remove it. Test invalid, expired, not-yet-started and below-minimum cases using safe fixtures where available.
3. If a safe test payment is authorised, buy one fixed-price item at customer selling price ₹220 with a **₹20 platform coupon** and vendor amount ₹110. Exclude delivery/wrap for the product-line comparison.

**Expected:** Before coupon the line is ₹220; after coupon it is ₹200; the agreed vendor amount stays ₹110; GiftPing’s gross product difference becomes ₹90 before GST adjustments and other costs. The coupon is not applied twice and cannot be used outside its rules. For multi-item orders, use the recorded item-level discount allocation. If no such coupon exists, create a test fixture; otherwise mark blocked, not passed.

### CHECK-01 · P1 — Checkout totals and GST

1. Add eligible items, choose a fictional delivery address and inspect subtotal, any discount, delivery and wrapping before payment.
2. Confirm the displayed payable amount matches the sum of the shown components. Compare the GST display with the application’s calculation for a simple, known single-line fixture; note whether amounts are inclusive.
3. Test an invalid pincode, an empty cart and an item that becomes unavailable before payment.

**Expected:** Totals are arithmetically consistent, validation blocks invalid checkout, and the tax is not added a second time to a GST-inclusive product price. Rates, tax allocations, invoices and place-of-supply treatment require CA review; this test is not tax certification.

### CHECK-02 · P1 — Successful and failed payment **[external]**

1. Only after confirming the payment provider and account are in test mode, use the provider’s current documented test method and a disposable order.
2. Complete one payment; record order reference, paid amount, confirmation, stock before/after and customer/admin/vendor views. Repeat with a provider-declined or cancelled payment.
3. Reload the confirmation and avoid submitting payment twice.

**Expected:** The successful payment produces one paid order and consistent order/stock records; unsuccessful payment is not shown as successfully paid. Retries must not duplicate payment or orders. The test requires actual provider confirmation; synthetic database references do not prove gateway operation.

### CHECK-03 · P1 — New-order notifications

1. Record the admin’s unread count. With a fresh, successfully placed and paid test order from CHECK-02, check the admin notification bell and inbox.
2. Open the notice and check that it identifies/links to the correct order. Refresh/reopen without placing another order.

**Expected:** Admin receives the new-order notification for the order and can navigate to it. Refreshing should not create duplicate notices. The 75 unread notices in the demo may include historical activity; do not infer the result from the count alone. If payment cannot be safely tested, mark BLOCKED.

### CHECK-04 · P2 — Delivery choices and multi-vendor order **[external]**

1. With verified Shiprocket test mode, test a serviceable and an unserviceable pincode. Inspect Standard/Express if offered and change address.
2. For a multi-vendor order, check whether each vendor’s delivery availability/charge is displayed correctly before a safe test payment.

**Expected:** The UI reflects the actual serviceability response; do not require Express on every route. Charges recalculate after address or speed changes, and different vendors’ fulfilment is not conflated. If courier serviceability is unavailable, record the provider error and mark BLOCKED.

## 7. Orders, fulfilment, cancellation and returns

### ORD-01 · P1 — Customer and vendor order views

1. Open `/orders` as the demo customer and view one paid order with items and a delivery address.
2. As a vendor, open `/vendor/orders`; compare its order items with that vendor’s products. As a different vendor, attempt to access the first vendor’s private items.

**Expected:** Customer sees their own recorded orders, item snapshots and status. A vendor only sees their own relevant order items; no other vendor’s payout information is visible. Historical seeded data may not allow actions such as real tracking or provider refunds.

### ORD-02 · P1 — Admin order dashboard

1. Open `/admin/orders`. Search by an existing order number. Filter status, then use **More filters** for date range, amount range and coupon usage. Try sorting, page navigation and clearing filters.
2. Enter an invalid date/amount range. Collapse the admin side panel and open a matching order; use Back.

**Expected:** Rows, status, date, customer, total and details are clearly labelled; filters and pagination work, validation rejects reversed ranges, and summary counts describe all orders rather than necessarily the current filter. Booked total is not automatically cash collected or retained after refund.

### ORD-03 · P1 — Existing orders survive later changes

1. Record an order’s item name, quantity, purchase price and agreed payout. Change the associated product’s current price or hide the product using a disposable fixture.
2. Reopen the prior order in admin, vendor and customer views.

**Expected:** The previous order and its purchase-time snapshots remain intact. Hiding a product or changing its price does not cancel, refund or reprice an existing order.

### ORD-04 · P1 — Vendor fulfilment and shipment **[external]**

1. Verify Shiprocket test mode, wallet and pickup/test addresses with the owner. Use an eligible fresh test order; accept/confirm it as the appropriate vendor.
2. Follow the available book-pickup action once. Inspect resulting shipment/AWB/tracking and retry only as directed by the UI.

**Expected:** The vendor can act only for its own order portion, the correct pickup and customer destination are used, and retries do not create duplicate shipments. A successful-looking demo AWB is not proof of a real booking. Do not book for seeded simulated orders.

### ORD-05 · P1 — Cancel and restock **[external]**

1. Choose a disposable eligible test order. Record item quantity/stock and payment state.
2. After confirming the payment gateway is in test mode, use the permitted cancel action and inspect order, stock, payment/refund and notifications. Attempt the action again.

**Expected:** The permitted cancellation is recorded once; stock and any refund follow the actual order/payment state and applicable rules. A gateway failure must not be presented as a successful refund. No duplicate cancellation/restock/refund occurs. Existing seeded transactions cannot be assumed refundable by the real gateway.

### RET-01 · P1 — Full return of a fixed-price order line

1. Use a disposable delivered item inside the configured return window. As customer request a return, choose a reason and enter a note.
2. For a line with quantity greater than one, try requesting fewer than the full line quantity or a partial amount where the interface permits.
3. As admin open `/admin/returns`, inspect the request, approve it and verify the customer/vendor view. On another request, reject with a reason. Attempt a duplicate request.

**Expected:** For the **fixed-price model**, a return/refund must cover the complete eligible order line and its paid item amount; partial line quantities or amounts are rejected. This is a full **line** return, not necessarily a return of every item in a multi-line order. Duplicate or ineligible requests must not create another active request. Legacy orders can have different historical rules.

### RET-02 · P1 — Refund and return pickup **[external]**

1. Only in confirmed provider test mode, use a fresh approved return with a real provider test payment; inspect the proposed full-line amount and quantity.
2. Issue the refund and inspect customer/order/refund and vendor payout records. Retry once through the supported UI.
3. For a separate return, only after confirming Shiprocket test mode, book return pickup and verify the correct pickup and destination.

**Expected:** Refund is recorded only when the provider confirms it; duplicate or partial fixed-price refunds are refused. Return status and financial snapshots update consistently. Pickup is not booked twice. If provider testing is unsafe or the fixture has fabricated payment references, mark BLOCKED.

### ORD-06 · P2 — Invoice preview

1. Open an admin order and the available invoice-preview page.
2. Check customer, order, items, pricing and visible seller/tax placeholders.

**Expected:** The preview reflects recorded order data and clearly indicates draft/placeholder information where applicable. It is **not** evidence that a legally compliant tax invoice has been issued. Seller identity, invoice numbering, GST treatment, place of supply, delivery and refund tax handling must be approved before real invoicing.

## 8. Sales dashboard, payouts and reconciliation

### SALES-01 · P1 — Sales overview and dates

1. Open **Sales** (`/admin/sales`). Record the selected date range, booked order value, paid orders booked, gross vendor amount and gross product margin.
2. Choose 7, 30 and 90 days; choose a custom past range. Compare the shown previous period with an equal number of calendar days immediately before it.
3. Try from-date after to-date, future end-date and a range longer than 366 days.

**Expected:** Results correspond to the chosen Indian calendar dates; invalid ranges are rejected or handled with a clear error. The dashboard’s booked values are based on orders placed in the period and are **gross snapshots**, not bank balance or net profit. Orders later cancelled/refunded can remain in their original booked cohort.

### SALES-02 · P1 — Arithmetic and missing data

1. Choose a short range with a small known set of paid test orders. Compare dashboard order count and booked totals to those order records. Check the breakdown for customer GST, discounts, delivery and wrap charges.
2. Compare original vendor amount and product margin to item financial snapshots; investigate a fixed-price loss-making item if one falls in range.
3. If a safe fixture with missing financial snapshots exists, check the dashboard warning rather than manufacturing data in the live project.

**Expected:** Figures reconcile to the definitions shown on screen; overlapping components must not be added together as separate revenues. Product margin is before refunds, tax adjustments and other costs. Missing data is flagged rather than confidently presented as zero. Provider settlement, bank reconciliation and GST filing are separate tasks.

### SALES-03 · P2 — Trend, rankings and CSV

1. Switch the sales timeline between order value/order count and daily/7-day/30-day grouping. Select a bar; view chart data if offered.
2. Switch rankings between products and vendors, and between value and units. Open a ranked product.
3. Export the report and compare its range, overview and a few rows with the screen.

**Expected:** Chart and rankings change consistently; links open the correct record; the CSV includes the selected dates and values with sensible headings. Exact ordering on ties and limited top-results display follow the UI; do not assume the entire catalogue is ranked in one table.

### SALES-04 · P1 — Refunds and payout position

1. In the selected period compare recorded refund/payout events with `/admin/returns` and `/admin/settlements`. Check the payout-position panel and its labels.
2. **[external]** Only with authorised test banking/provider setup and a safe fixture, create a settlement, inspect eligible items, and separately test paid/void behaviour. Never use seeded simulated settlements as evidence of a bank transfer.

**Expected:** Refunds and marked-paid settlements are shown by their **event date**, which may differ from order placement. The current payable/on-hold panel is an all-time snapshot and excludes some items; it is not total vendor liability. Marking a settlement paid records an administrative status, not proof of an actual transfer.

## 9. Corporate gifting, vendor controls and notifications

### CORP-01 · P1 — Corporate enquiry

1. Open `/corporate-gifting`; try empty required fields, invalid email/phone and a valid fictional enquiry using a controlled test address. Submit once.
2. As admin open `/admin/corporate-enquiries`, locate it, change its status and add an internal note; reload. Check the admin notification for a new enquiry.
3. As customer/vendor, try the admin inbox URL.

**Expected:** Invalid submissions show useful feedback; a valid enquiry is saved once and appears in the admin inbox with its correct details. Admin can manage status/note; non-admins cannot read the inbox. The site currently manages enquiries; do not assume it automatically issues quotes, creates bulk orders or charges customers.

### VEND-06 · P2 — Vendor profile, messages and suspension

1. As the vendor, inspect permitted profile, support contact, branding, pickup and payout-detail controls; make a reversible fictional edit and reload.
2. As admin, send a single **test** message only after confirming its notification channels and recipient. Check the vendor inbox.
3. With owner coordination, suspend a disposable test boutique and inspect public visibility and its vendor access; reinstate it and verify again.

**Expected:** Allowed details save without exposing private banking fields; messages reach only the intended vendor. Suspension/reinstatement reflects the website’s status and access rules. Do not assume it cancels or refunds existing orders; verify and coordinate existing fulfilment separately. A bulk broadcast can reach many accounts and should be tested only with explicit test recipients and safe provider configuration.

### NOTIF-01 · P1 — In-app notifications and isolation

1. Generate a safe internal test event: for example, an admin request for a vendor product change. Check the expected user’s bell and inbox, then mark one notice read and reload.
2. Inspect from an unrelated user session.

**Expected:** The intended user sees an accurate notice and link; read state persists and other users cannot read it. Notification timing can be asynchronous. Do not use old counts alone as proof that a new event created a notification.

### NOTIF-02 · P2 — Email and push **[external]**

1. Confirm the provider dashboard, sender/domain and recipient are authorised test values. Check the user’s category preferences.
2. Trigger one supported test event. For push, verify the browser has subscribed and that OneSignal is configured for the **exact** current website origin.
3. Check the destination inbox/browser and the platform status/logs with the authorised owner.

**Expected:** Enabled, configured channels deliver the correct message to the intended destination. Disabled/unsubscribed channels do not send. A UI success toast or environment variable alone does not prove delivery. The previously observed OneSignal origin mismatch must be rechecked; record a provider limitation as BLOCKED if it cannot be configured safely.

## 10. Personal gifting diary and reminders

### Members-only diary — test membership, no payment

**Prerequisites:** On the confirmed test project, apply the membership foundation and diary membership migrations in that order. Run a build containing the membership and diary changes. The account `test-customer@giftping.test` has a simulated test-mode membership with no Razorpay subscription or renewal; use the test credentials in section 0. Do not use a real customer's account for these checks. No Razorpay payment is involved.

1. As the test customer, open `/account/membership` and `/diary`. Confirm the membership is active, no renewal is scheduled, and the existing diary and saved people are available.
2. Sign in as a separate test customer without membership. Open `/diary` and a saved-person URL. Confirm access redirects to membership information. The sample at `/diary/preview` should remain available and contain only fictional data.
3. With developer assistance, use a separate dedicated fixture to expire a simulated test membership. Confirm the diary is inaccessible and existing entries remain in the database. Restore an active test period and confirm those entries become available again. Never change a real subscription or delete existing diary data for this test.
4. Through a controlled dry run, check that inactive members have no due diary reminders and active members' due reminders are included. A dry run does not prove that an email or push was delivered. Verify direct database access through an authenticated non-member cannot read or alter the private diary rows.

These checks do **not** test payment, renewal, cancellation at Razorpay, or WhatsApp. Those require their respective provider setup and separate tests. The paid membership feature remains disabled until its gateway and webhook are ready.

### Members-only WhatsApp diary reminders

**Prerequisites:** Follow [WhatsApp setup and test](../guides/whatsapp-diary-setup.md), using a controlled Meta test account and a phone number owned by the tester. Until the Meta account, templates, webhook, database migration and feature flag are configured, mark actual-message checks **BLOCKED**.

1. As an active test member, open **Account → Notification settings**. Request a code for the tester's WhatsApp number, enter the six-digit code, and verify that reminders remain off until explicitly enabled. Reject incorrect, expired and replayed codes; check the attempt/request limits.
2. Opt in and confirm the choice persists. Confirm a non-member cannot enable reminders. Opt out, change the number, and expire the membership in a controlled fixture; verify no diary messages are sent in each case. Restore the fixture afterward.
3. For a due diary date, use the existing reminder schedule and an approved Meta template. Check one test reminder; repeat the job and confirm there is no duplicate. Reply STOP to withdraw consent and check the webhook records the opt-out.
4. Verify WhatsApp settings do not change email marketing consent. WhatsApp marketing is a future feature and must not send in this version.

Automated and dry-run checks do not prove a message was delivered. Confirm delivery in the Meta test account and on the tester's phone, without using real customer numbers.

### Member checkout games — Robin, Memory Match and Catching Gifts

**Prerequisites:** Apply the member-game migration on the confirmed test project and enable the feature only in the test environment, as described in [member game setup and testing](../guides/member-game-testing.md). Use the simulated member and separate non-member.

1. In Admin → Member games, preview all three games and verify previews award no discount. Change the enabled games, odds, and turn limit; save, reload, and restore the original settings. Enable Catching Gifts only after its database migration is applied.
2. As the member, add an item to the cart and start a game at checkout. Confirm the applicable odds or the game rules and product-only, non-stacking terms are visible. Reload during and after play; progress, assigned game and reward must not change.
3. Apply an eligible coupon and, if available, select the GiftPing Score reward. Choose between those and the game reward; confirm totals, GST, delivery and gift-wrap charges update correctly and only one discount applies.
4. With test-mode payment and controlled test orders, check payment retry, order details, a successful payment and the next order. Confirm the vendor's agreed amount is unchanged, and a failed/abandoned unpaid order cannot be used to reroll.
5. As a non-member or expired member, confirm the game and its reward are unavailable. A visual-only preview at `/membership/robin-preview` never applies a discount.

### DIARY-01 · P1 — Person, occasion and privacy

1. Sign in as the customer → `/diary`. Add a fictional person, relationship and interests; open the person’s page and add an occasion with a valid date.
2. Check the person, date, upcoming/year view and suggested gifts. Edit the person and date; reload.
3. In another customer/vendor/admin session, try the same person’s URL.

**Expected:** The owner sees saved changes and relevant dates; another user cannot access the person’s private diary. Gift ideas are suggestions and need not guarantee stock or suitability.

### DIARY-02 · P2 — Preview, recurrence and history

1. While signed out, open `/diary/preview` and browse its sample people. Try a write control.
2. With the test customer, create an annual event and, separately, a non-recurring event. Check date display across year boundaries where practical; add a manual gift-history record.

**Expected:** Preview is sample data and directs unauthenticated users to sign in for saving. Recurring and one-time dates retain the chosen setting; manual gift history belongs to the right person. Gift planning’s old Idea → Given UI is not currently connected and should not be expected.

### DIARY-03 · P1 — Reminder behaviour on the currently deployed older version

**Run this case only if the site does not yet have the new admin reminder schedule.** Add/edit an occasion and inspect reminder choices.

**Expected:** Current older form offers 1, 3, 7, 14 and 30 days before, with 7 and 3 preselected for a new date; up to four choices or none may be saved. The date’s reminder switch can pause/resume its reminders. Do not expect the new 21-day default or admin page until the new migration and code have both been deployed.

### 10B. New admin-controlled reminder schedule — local/new deployment only

**Prerequisites:** The connected database has applied `20261205120000_diary_reminder_defaults.sql` and the tested application build includes these changes. Otherwise mark **NOT DEPLOYED/BLOCKED**. Never apply a migration to an unconfirmed database.

### DIARY-04 · P1 — Admin schedule

1. As admin open **Diary reminders** (`/admin/diary-reminders`). Record the original selection.
2. Confirm the initial fallback schedule is 21, 14 and 7 days when no setting has been saved. Choose a different combination from 1, 3, 7, 14, 21, 30, 45 and 60 days and save; reload.
3. Try more than six options; try the route as customer/vendor. Restore the original selection at the end.

**Expected:** An admin can save at most six distinct choices; changes persist and are used for future reminders for enabled existing/new occasions. An empty admin selection means only customer-selected extra days. Non-admins cannot save/read the admin page. The setting changes future due dates, not past sends.

### DIARY-05 · P1 — Defaults, extras and opt-out

1. With admin defaults **21, 14 and 7**, as the customer add a future occasion. Inspect the standard days and choose extra reminders for **3 and 1** days before; save and reopen.
2. Verify effective reminders are **21, 14, 7, 3 and 1** days. If a day is both a default and an existing extra, verify it triggers only once per channel.
3. Turn reminders off for that occasion, save/reload and verify the date remains saved. Turn them on again. Check an existing event that had no reminders before migration and an event previously paused.

**Expected:** Defaults apply alongside chosen extras for enabled occasions; no duplicate for the same day. Off prevents both default and extra reminders. Existing no-reminder/paused choices are preserved by the migration. At most four customer extra days can be saved. If an admin later changes defaults, they affect future due dates without erasing a customer’s previously saved extra selections.

### DIARY-06 · P1 — Actual reminder scheduling **[external]**

1. Confirm the Vercel cron is running, the authorised environment and all recipient channels are safe. The repository schedules the job daily at **03:30 UTC / 09:00 IST**; actual run timing/status must be checked in Vercel. For other user time zones, the job compares that user’s local calendar date at the run time; this is not a user-selected time of day.
2. In a controlled test environment create a test occasion due at a selected reminder interval, with a controlled recipient and approved email/push settings. Prefer a developer-assisted dry run before a real send.
3. Run/wait for one legitimate scheduled cycle, inspect in-app notification and any authorised email/push. Repeat the job through the approved test process to check duplicates; test an occasion whose longer reminder day has already passed.

**Expected:** Exactly the due calendar-day reminder is eligible; repeated runs do not duplicate a successfully claimed channel/day. A missed earlier interval is not automatically sent late. Website, email and push are separate channels with preferences/provider requirements; no SMS reminder is promised by this implementation. A dry run identifies due work but does not prove a message was delivered.

## 11. Homepage animations, themes and cart presentation

### MOTION-01 · P1 — Admin animation switches

1. As admin open `/admin/themes` and locate **Homepage animations**. Record all original switch settings.
2. Toggle Fairy lights, Ribbon reveal, Center fairy lights, The Gift Unfolds and Flying robin one at a time, saving after each. Open the homepage in a separate private window and reload.
3. Test the documented precedence when both centre entrances are enabled. Restore all original choices.

**Expected:** Saved switches persist after reload and control the corresponding effects. The ribbon remains available as an option; the robin is independent. If both centre entrances are enabled, the UI says The Gift Unfolds plays first. Effects may differ for reduced-motion users. Settings affect the shared demo, so coordinate with other testers.

### MOTION-02 · P2 — Theme and animation quality

1. Preview a theme in the admin’s own session; inspect home and a product page in another signed-out session. Exit preview.
2. Check Valentine’s motion switches if the relevant theme is available. Repeat homepage and cart interaction with reduced motion and at phone width.

**Expected:** Preview remains private to the admin session; exiting restores the active public theme. Effects are smooth enough for the target device, do not cover controls, and reduced-motion mode avoids disruptive animation. Record a screen recording and device/browser if animation stutters; quality is partly subjective.

## 12. Admin content, marketing and user tools

### ADMIN-01 · P2 — Categories and product types

1. As admin, review categories and product types/attributes. On a disposable type, create or edit a child type and one attribute, then check the vendor form and storefront type filters. Hide/show and restore it.
2. As vendor/customer, try the admin pages.

**Expected:** Authorised changes persist and appear where supported; hierarchy validation blocks invalid relationships; non-admins cannot edit. Use fixtures and restore them, as taxonomy changes affect all testers.

### ADMIN-02 · P2 — Banners, theme schedules and SEO

1. Inspect banner management, date/active states and a preview where available. Create or modify a disposable test banner only with permission, then restore it.
2. In SEO tools inspect a disposable page’s metadata, make a reversible test change and confirm the result in the rendered page/source where appropriate; restore it.

**Expected:** Admin-only controls work; scheduled/active state matches dates and previews do not unexpectedly change the public site. Search indexing cannot be proven instantly by a local metadata change; no external indexing should be requested during the demo.

### ADMIN-03 · P2 — Coupons and scoring

1. Inspect a test coupon’s eligibility, dates, minimum, usage limits and status; test its checkout behaviour in CART-03. Inspect `/admin/gift-score` and the customer’s score/reward page.
2. Make only reversible fixture changes; restore any scoring/coupon configuration.

**Expected:** Coupon restrictions and redemption counts reflect actual eligible paid orders. Score/reward displays are user-scoped and follow configured thresholds; do not infer an automatic discount without verifying an eligible checkout. Demo balances are fictional.

### ADMIN-04 · P2 — Marketing consent and campaigns **[external]**

1. Check that registration marketing consent is an optional, unticked choice. In a controlled test account, change the marketing preference and verify it persists.
2. As admin create a draft campaign and preview it. Only if provider, recipients and owner approval permit, send a single test email to a controlled inbox. Test unsubscribe using that inbox.

**Expected:** Draft/preview do not start a real campaign; consent changes persist and unsubscribe is respected. Do not start a bulk campaign or send to real users just to complete this guide. Block any external send when test setup is uncertain.

### ADMIN-05 · P2 — Admin security and destructive actions

1. Check `/admin/users`, `/admin/search`, `/admin/banners` and `/admin/seo` as admin; retry key pages as a normal customer and vendor.
2. Inspect, but do not execute, data erasure or account deletion on shared accounts. If an isolated disposable account is expressly available, perform the deletion only with the owner’s agreement and verify its documented effects.

**Expected:** Admin pages reject non-admins. Sensitive user data, vendor documents and financial actions are not exposed. Deleting a customer or application is not a reversible test on the shared demo.

## 13. Results, cleanup and release decision

### CLEAN-01 · P1 — Restore what was changed

Restore original admin reminder/animation/theme settings, coupon settings, customer notification preferences, profile values, stock, prices and product/vendor status where possible. Remove only clearly marked QA fixtures when safe and agreed. A completed payment, refund, courier booking, sent message, audit record or settlement may not be reversible: record it and tell the owner. Never delete shared demo accounts or run reset scripts as cleanup.

### CLEAN-02 · P1 — Handover

1. List **failed**, **blocked**, **not run** and **not applicable** cases separately. For each failure include reproducible steps and evidence using the run log in 0.3.
2. Identify which build and database migration state were tested, and which provider modes were independently verified.
3. Record remaining known gaps: at minimum, test data may need more variant and coupon examples, and some product photos are generic. Do not claim the old 47-item review screen issue is fixed solely because the new pending filter shows three records; review edits/notifications separately in PROD-05.
4. Recheck client/CA decisions on GST, tax invoices, fulfilment, returns and real provider configuration before any real launch.

**Pass criteria:** All agreed P1 tests have passed in the intended deployment, or the owner has explicitly accepted documented exceptions; P2 coverage and blocked external tests are visible. A successful build or a green dashboard alone is not an end-to-end release approval.
