# GiftPing demo-data refresh — December 2026

## Target and outcome

The owner confirmed that `www.giftping.in` and the connected Supabase project `qrcienpokiaplhtubtho` are for testing. The existing admin, Lumière vendor and customer test accounts were preserved. The old `scripts/seed-demo.ts` uses the obsolete commission model and must not be used for this dataset.

The project now contains 11 approved boutiques, three vendor applications, 50 demo products and 80 simulated orders. It also includes six returns (two with simulated processed refunds), five corporate enquiries, reviews, a wishlist, diary contacts and simulated settlements. Some drafts were cancelled automatically by the checkout's one-active-draft-per-customer rule. Customer tax rates and GST documents are illustrative; the latter are clearly marked as synthetic.

Removed: 47 old orders, 61 old products, 12 old vendors and 23 old user accounts. Existing categories, product types, platform settings and website content were preserved. Some historical data belonging to preserved accounts or platform configuration may also remain; the old database was not completely wiped. The row backup created at `/tmp/giftping-demo-refresh-backup-1796399652524.json` is local, access-restricted and temporary. It is not a full Supabase backup and does not include auth passwords or storage files.

## Verification and limitations

The order verification checked 80 orders and 112 line snapshots against agreed vendor costs and retail prices. Admin, vendor and customer test logins, plus one new vendor and customer login, were checked. The seed did not contact payment gateways, couriers or email providers; simulated settlement entries are not bank transfers. Before testing workflows that call providers, verify those providers are still in test mode.

This dataset does not cover every possible feature or product variation. In particular it does not populate variant-specific pricing, deliberately discounted coupon orders or realistic verified tax/HSN information. The new data alone does not deploy local application changes to the website. Check the deployed build and test the key dashboard and storefront paths separately.

## Scripts

- `npm run demo:plan` previews the deterministic fixture plan without connecting to Supabase.
- `scripts/seed-demo-v2.ts --stage` stages the main data; the supplementary scripts add returns, reviews and customer details. They were written for this specific project and existing credentials. Do not re-run blindly on changed data.
- `scripts/verify-demo-v2.ts` checks the planned product and order snapshots.
- `scripts/cleanup-demo-v2.ts --remove-old` is destructive. It was executed once for the approved refresh; **do not run it again** without understanding its scope. It is not a transaction and is not a general-purpose reset tool.

Credentials are described in `docs/testing/MANUAL_TEST_GUIDE.md`. The remainder of the older guide contains historic product/order examples and needs a complete review before being treated as current.
