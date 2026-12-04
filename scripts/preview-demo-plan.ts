/** Safe local preview: computes fixture coverage and makes no network or database calls. */
import { makeDemoPlan } from "./lib/demo-plan";

const plan = makeDemoPlan();
const grouped = (list: readonly string[]) => Object.entries(list.reduce<Record<string, number>>((result, value) => { result[value] = (result[value] ?? 0) + 1; return result; }, {})).map(([key, count]) => `${key}: ${count}`).join(", ");
console.log("GiftPing demo-data plan — preview only; no data will be changed");
console.log(`Approved demo boutiques: ${plan.vendors.length}`);
console.log(`Other vendor applications: ${plan.applications.length} (${grouped(plan.applications.map((v) => v.status))})`);
console.log(`Products: ${plan.products.length} (${grouped(plan.products.map((p) => p.status))})`);
console.log(`Customer accounts: ${plan.buyers.length}`);
console.log(`Planned order scenarios: ${plan.orders.length} (${grouped(plan.orders.map((o) => o.stage))})`);
console.log(`Planned returns: ${plan.returns.length} (${grouped(plan.returns.map((r) => r.status))})`);
console.log(`Corporate enquiries: ${plan.corporateEnquiries.length} (${grouped(plan.corporateEnquiries.map((e) => e.status))})`);
console.log(`GST-registered boutiques: ${plan.vendors.filter((v) => v.registered).length}; boutiques without GST: ${plan.vendors.filter((v) => !v.registered).length}`);
console.log(`Planned product examples below agreed vendor cost: ${plan.products.filter((p) => p.selling < p.vendorCost).length}`);
console.log("All account emails use the reserved giftping.test domain; all catalogue slugs are demo-labelled.");
console.log("This preview does not create users, place orders, delete records, or call any external service.");
