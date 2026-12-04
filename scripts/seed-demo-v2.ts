/**
 * Demo seeder, scoped to the confirmed GiftPing testing project. Never calls couriers,
 * payment gateways or email providers. This tool stages records; it does not delete old data.
 * Re-running keeps existing demo users and products and resumes safely.
 */
import { createHash, createCipheriv, randomBytes } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { config } from "dotenv";
import PDFDocument from "pdfkit";
import { createClient } from "@supabase/supabase-js";
import { makeDemoPlan, makeLineTotals } from "./lib/demo-plan";
import type { Database, Json } from "../lib/db/types";

config({ path: ".env.local", quiet: true });
const project = "qrcienpokiaplhtubtho.supabase.co";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!url || new URL(url).hostname !== project || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new Error("Wrong project or missing Supabase credentials; no data was changed.");
if (!process.argv.includes("--stage")) throw new Error("Preview with npm run demo:plan. Staging requires --stage.");
const service = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const guide = readFileSync("docs/testing/MANUAL_TEST_GUIDE.md", "utf8");
const credentialRow = guide.split("\n").find((row) => row.includes("test-admin@giftping.test") && row.includes("|"));
const password = credentialRow?.split("|")[2]?.trim().replaceAll("`", "");
if (!password) throw new Error("Admin testing credentials not found in the guide.");
const key = Buffer.from(process.env.VENDOR_BANK_ENCRYPTION_KEY ?? "", "base64");
if (key.length !== 32) throw new Error("Vendor encryption key is not configured correctly.");
const plan = makeDemoPlan();
const now = Date.now();
const iso = (days: number) => new Date(now - days * 86400000).toISOString();
const idFor = (s: string) => { const h=createHash("md5").update(s).digest("hex"); return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`; };
const bank = (value: string) => { const iv=randomBytes(12); const c=createCipheriv("aes-256-gcm",key,iv); const data=Buffer.concat([c.update(value,"utf8"),c.final()]); return Buffer.concat([iv,c.getAuthTag(),data]).toString("base64"); };
async function must<R extends { data: unknown; error: { message: string } | null }>(promise: PromiseLike<R>, label: string): Promise<NonNullable<R["data"]>> { const {data,error}=await promise; if(error) throw new Error(`${label}: ${error.message}`); if(data === null || data === undefined) throw new Error(`${label}: no result`); return data as NonNullable<R["data"]>; }
async function certificate(name: string) { const doc=new PDFDocument({size:"A4"}); const chunks:Buffer[]=[]; const done=new Promise<Buffer>((resolve,reject)=>{doc.on("data",(c:Buffer)=>chunks.push(c));doc.on("end",()=>resolve(Buffer.concat(chunks)));doc.on("error",reject)});doc.fontSize(24).text("SYNTHETIC DEMO DOCUMENT",{align:"center"});doc.moveDown().fontSize(14).text(`GiftPing test data only: ${name}`);doc.text("This is not a government certificate and does not prove GST registration.");doc.end();return done; }
async function user(email: string, name: string, role: "customer" | "vendor") {
  const lookup=await service.from("users").select("id,role").eq("email",email).maybeSingle();
  if (lookup.error) throw new Error(`user lookup ${email}: ${lookup.error.message}`);
  const existing=lookup.data;
  if(existing) { if(existing.role!==role) await must(service.from("users").update({role,full_name:name,phone:"9000000000"}).eq("id",existing.id).select("id").single(),`finish profile ${email}`); return existing.id; }
  const {data,error}=await service.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name,signup_phone:"9000000000"}});
  if(error||!data.user)throw new Error(`create ${email}: ${error?.message}`);
  await must(service.from("users").update({role,full_name:name,phone:"9000000000"}).eq("id",data.user.id).select("id").single(),`profile ${email}`);
  return data.user.id;
}
async function main(){
  const auth=await admin.auth.signInWithPassword({email:"test-admin@giftping.test",password:password!}); if(auth.error) throw new Error("Test admin login failed; no staging started.");
  const categoryRows=await must(service.from("categories").select("id,slug"),"categories"); const categories=new Map(categoryRows.map((c)=>[c.slug,c.id]));
  const typeRows=await must(service.from("product_types").select("id,slug").range(0,999),"product types"); const types=new Map(typeRows.map((t)=>[t.slug,t.id]));
  for(const p of plan.products) { if(!categories.has(p.category)) throw new Error(`Missing category ${p.category}`); if(!existsSync(`public/seed-images/${p.images[0]}.webp`)) throw new Error(`Missing image for ${p.slug}`); }
  const customer=await must(service.from("users").select("id").eq("email","test-customer@giftping.test").single(),"test customer");
  const originalVendor=await must(service.from("users").select("id").eq("email","test-vendor@giftping.test").single(),"test vendor");
  const linked=await must(service.from("vendors").select("id").eq("user_id",originalVendor.id).single(),"test vendor boutique");
  const vendors=new Map<string,string>();
  console.log("Staging fictional vendors and demo-only GST documents...");
  for(const [i,v] of plan.vendors.entries()){
    const isTest=v.slug.endsWith("lumiere-keepsakes-c9cef8");
    const uid=isTest?originalVendor.id:await user(v.email,`${v.name} Demo Vendor`,"vendor");
    let row: {id:string};
    if(isTest) { row=linked; }
    else {
      const existing=await service.from("vendors").select("id").eq("slug",v.slug).maybeSingle();if(existing.error) throw new Error(existing.error.message);
      row=existing.data??await must(service.from("vendors").insert({user_id:uid,slug:v.slug,business_name:v.name,business_type:"Sole proprietorship",description:`Demo boutique specialising in thoughtful gifts. All business details and products are synthetic.`,short_description:"Thoughtful gifting, made for your special people.",support_email:v.email,support_phone:"9000000000",status:"approved",approved_at:iso(100),is_featured:i<6}).select("id").single(),`boutique ${v.name}`);
      const gst=v.registered?"29ABCDE1234F1Z5":null;let path:string|null=null;
      if(gst){path=`${row.id}/demo-certificate.pdf`;const stored=await service.storage.from("vendor-gst-certificates").upload(path,await certificate(v.name),{contentType:"application/pdf",upsert:true});if(stored.error)throw new Error(`demo GST proof: ${stored.error.message}`);}
      await must(service.from("vendor_private").upsert({vendor_id:row.id,legal_name:`${v.name} (Demo)`,gstin:gst,gst_certificate_path:path,pan:"ABCDE1234F",licence_status:i%3===0?"yes":"no",licence_details:i%3===0?"Demo declaration for review; not verified.":null,bank_account_name:`${v.name} Demo`,bank_account_last4:"1234",bank_account_number_encrypted:bank("12345678901234"),bank_ifsc:"HDFC0001234",warehouse_address:{line1:"Demo address — do not dispatch",city:"Jaipur",state:"Rajasthan",pincode:"302001"}},{onConflict:"vendor_id"}).select("vendor_id").single(),`private details ${v.name}`);
    }
    vendors.set(v.slug,row.id);
  }
  console.log("Staging products and approving current-model prices...");
  const products=new Map<string,{id:string;vendorId:string;selling:number;cost:number;gst:number;name:string;image:string}>();
  for(const p of plan.products){
    const vendorId=vendors.get(p.vendorSlug)!; const image=`/seed-images/${p.images[0]}.webp`;
    const found=await service.from("products").select("id,status").eq("slug",p.slug).maybeSingle();if(found.error)throw new Error(found.error.message);
    const row=found.data??await must(service.from("products").insert({vendor_id:vendorId,category_id:categories.get(p.category)!,product_type_id:p.productType?types.get(p.productType)??null:null,name:p.name,slug:p.slug,description:p.desc,short_description:p.short,sku:p.sku,base_price:p.price,sale_price:p.sale??null,gst_rate:p.customerGstRate,stock_quantity:p.stock,thumbnail_url:image,weight_grams:p.weight??500,occasion_tags:p.occ,recipient_tags:p.rec,tags:p.tags,status:"pending",legacy_pricing:false}).select("id,status").single(),`product ${p.slug}`);
    if(!found.data){
      await must(service.from("product_vendor_prices").insert({product_id:row.id,unit_amount:p.vendorCost,vendor_gst_rate:p.vendorGstRate}).select("product_id").single(),`vendor price ${p.slug}`);
      await must(service.from("product_images").insert(p.images.map((img,i)=>({product_id:row.id,url:`/seed-images/${img}.webp`,alt_text:p.name,is_primary:i===0,sort_order:i}))).select("id"),`images ${p.slug}`);
    }
    if(p.status==="active"&&row.status!=="active"){
      const result=await admin.rpc("approve_fixed_price_product",{p_product_id:row.id,p_mrp:p.price,p_selling:p.selling,p_expected_cost:p.vendorCost,p_customer_gst_rate:p.customerGstRate,p_variants:[]});if(result.error)throw new Error(`approval ${p.slug}: ${result.error.message}`);
    } else if(p.status==="rejected"&&row.status!=="rejected") await must(service.from("products").update({status:"rejected",rejection_reason:"DEMO: Please provide a clearer product photo."}).eq("id",row.id).select("id").single(),`reject ${p.slug}`);
    else if(p.status==="inactive"&&row.status!=="inactive") await must(service.from("products").update({status:"inactive"}).eq("id",row.id).select("id").single(),`hide ${p.slug}`);
    products.set(p.slug,{id:row.id,vendorId,selling:p.selling,cost:p.vendorCost,gst:p.customerGstRate,name:p.name,image});
  }
  console.log("Staging vendor applications and customer profiles...");
  for(const [i,v] of plan.applications.entries()){
    const uid=await user(v.email,`${v.name} Applicant`,"vendor");const existing=await service.from("vendors").select("id").eq("slug",v.slug).maybeSingle();if(existing.error)throw new Error(existing.error.message);
    if(!existing.data){const row=await must(service.from("vendors").insert({user_id:uid,slug:v.slug,business_name:v.name,business_type:"Sole proprietorship",description:"Synthetic application for the GiftPing demonstration.",support_email:v.email,support_phone:"9000000000",status:v.status}).select("id").single(),`application ${v.name}`);
      let path:string|null=null;if(v.registered){path=`${row.id}/demo-certificate.pdf`;const upload=await service.storage.from("vendor-gst-certificates").upload(path,await certificate(v.name),{contentType:"application/pdf",upsert:true});if(upload.error)throw new Error(upload.error.message);}
      await must(service.from("vendor_private").insert({vendor_id:row.id,legal_name:`${v.name} Demo`,gstin:v.registered?"29ABCDE1234F1Z5":null,gst_certificate_path:path,pan:"ABCDE1234F",licence_status:i===1?"unsure":"no",bank_account_name:`${v.name} Demo`,bank_account_last4:"1234",bank_account_number_encrypted:bank("12345678901234"),bank_ifsc:"HDFC0001234",warehouse_address:{line1:"DEMO ONLY — do not dispatch",city:"Jaipur",state:"Rajasthan",pincode:"302001"}}).select("vendor_id").single(),`application details ${v.name}`);
    }
  }
  const buyers=new Map<string,string>();
  for(const b of plan.buyers) buyers.set(b.email,await user(b.email,b.demoName,"customer"));
  console.log("Staging demo orders (database records only; no payment or courier calls)...");
  let placedCount=0;
  for(const [i,o] of plan.orders.entries()){
    const buyer=i%8===0?customer.id:buyers.get(o.customerEmail)!;
    const idempotency=idFor(o.key);
    const found=await service.from("orders").select("id").eq("customer_id",buyer).eq("idempotency_key",idempotency).maybeSingle();if(found.error)throw new Error(found.error.message); if(found.data) continue;
    const lines=o.productSlugs.map((slug)=>{const p=products.get(slug)!;const sums=makeLineTotals(p.selling,p.cost,o.quantity,p.gst);return {product_id:p.id,vendor_id:p.vendorId,variant_ids:[],product_name:p.name,product_image:p.image,variant_label:null,personalization:{},quantity:o.quantity,unit_price:p.selling,total_price:sums.total,discount_amount:0,gst_rate:p.gst,gst_amount:sums.gst,hsn_code:null,commission_rate:0,commission_base:sums.total,commission_amount:sums.margin,vendor_payout:sums.vendorPayout,vendor_funded_discount:0,platform_funded_discount:0};});
    const subtotal=lines.reduce((s,l)=>s+l.total_price,0);const gst=lines.reduce((s,l)=>s+l.gst_amount,0);const delivery=subtotal>=999?0:79;const total=subtotal+delivery;
    const address={label:"Demo",recipient_name:"DEMO CUSTOMER",phone:"9000000000",address_line1:"DEMO ONLY — DO NOT DISPATCH",city:"Jaipur",state:"Rajasthan",pincode:"302001",country:"India"};
    const placement=await service.rpc("place_order",{p_customer_id:buyer,p_order:{idempotency_key:idempotency,delivery_address:address,subtotal,discount_amount:0,delivery_charge:delivery,gift_wrap_charge:0,gst_amount:gst,total_amount:total,notes:"DEMO DATA — DO NOT DISPATCH OR REFUND THROUGH A REAL PROVIDER"} as unknown as Json,p_items:lines as unknown as Json});
    if(placement.error)throw new Error(`place ${o.key}: ${placement.error.message}`);const result=placement.data as {order_id:string};if(!result?.order_id)throw new Error(`place ${o.key}: no order id`);placedCount++;
    if(o.stage==="created"){await must(service.from("orders").update({created_at:iso(o.daysAgo)}).eq("id",result.order_id).select("id").single(),"date draft");continue;}
    const provider=`DEMO_ONLY_${String(i).padStart(4,"0")}`;await must(service.from("orders").update({razorpay_order_id:provider}).eq("id",result.order_id).select("id").single(),"demo payment reference");
    const paid=await service.rpc("confirm_order_payment",{p_razorpay_order_id:provider,p_razorpay_payment_id:`${provider}_PAYMENT`,p_amount_paise:Math.round(total*100),p_method:"demo"});if(paid.error)throw new Error(`confirm ${o.key}: ${paid.error.message}`); const paidResult=paid.data as {result?:string} | null; if (paidResult?.result !== "confirmed" && paidResult?.result !== "already") throw new Error(`confirm ${o.key}: ${paidResult?.result ?? "no result"}`);
    await must(service.from("orders").update({created_at:iso(o.daysAgo),placed_at:iso(o.daysAgo)}).eq("id",result.order_id).select("id").single(),"date order");
    await must(service.from("payments").update({created_at:iso(o.daysAgo),captured_at:iso(o.daysAgo)}).eq("order_id",result.order_id).select("id"),"date payment");
    if(o.stage==="cancelled"){const cancellation=await service.rpc("cancel_order_and_restock",{p_order_id:result.order_id,p_reason:"DEMO DATA — DO NOT DISPATCH OR REFUND THROUGH A REAL PROVIDER"});if(cancellation.error || (cancellation.data as {result?:string} | null)?.result !== "cancelled")throw new Error(`cancel demo: ${cancellation.error?.message ?? "unexpected result"}`);await must(service.from("payments").update({status:"refunded",refund_reason:"DEMO simulated refund",refunded_at:iso(Math.max(0,o.daysAgo-1))}).eq("order_id",result.order_id).select("id"),"simulated refund");continue;}
    if(o.stage==="confirmed")continue;
    await must(service.from("order_items").update({fulfilment_status:"confirmed"}).eq("order_id",result.order_id).select("id"),"confirm lines");
    if(o.stage==="processing"){await must(service.from("orders").update({status:"processing"}).eq("id",result.order_id).select("id").single(),"processing");continue;}
    const vendorIds=[...new Set(lines.map((l)=>l.vendor_id))];
    for(const [j,vid] of vendorIds.entries()){
      const state=o.stage==="delivered"?"delivered":o.stage==="partially_shipped"&&j>0?"confirmed":"in_transit";
      const ship=await must(service.from("shipments").insert({order_id:result.order_id,vendor_id:vid,awb_number:`DEMO-NOT-REAL-${i}-${j}`,courier_name:"Demo courier",status:state,tracking_url:null,delivered_at:state==="delivered"?iso(Math.max(0,o.daysAgo-2)):null,created_at:iso(Math.max(0,o.daysAgo-1))}).select("id").single(),"demo shipment");
      await must(service.from("shipment_events").insert({shipment_id:ship.id,raw_status:state.toUpperCase(),activity:`Demo only: ${state.replaceAll("_"," ")}`,occurred_at:iso(Math.max(0,o.daysAgo-2)),location:"Demo hub"}).select("id").single(),"shipment event");
      await must(service.from("order_items").update({fulfilment_status:state==="delivered"?"delivered":state==="in_transit"?"shipped":"confirmed"}).eq("order_id",result.order_id).eq("vendor_id",vid).select("id"),"fulfilment");
    }
  }
  console.log(`Staged ${placedCount} new order records.`);
  console.log("Staging corporate enquiries...");
  for(const [i,e] of plan.corporateEnquiries.entries()){
    const found=await service.from("corporate_enquiries").select("id").eq("work_email",e.email).maybeSingle();if(found.error)throw new Error(found.error.message);if(found.data)continue;
    await must(service.from("corporate_enquiries").insert({company_name:`${e.company} (Demo)`,contact_name:"Demo Contact",work_email:e.email,phone:"9000000000",gifting_need:i%2?"employee_gifting":"client_gifting",quantity_range:i%2?"100_249":"25_99",budget_range:"1000_2500",delivery_city:"Jaipur",branding_requirements:"DEMO: branded gift boxes and a welcome card",message:"Fictional enquiry for testing; do not contact.",status:e.status,source:"demo-v2",created_at:iso(i*3)}).select("id").single(),"corporate enquiry");
  }
  await admin.auth.signOut();
  console.log("Stage complete. Old data was not deleted. Check all flows before cleanup.");
}
main().catch((error)=>{console.error("Demo staging stopped:",error.message);process.exitCode=1});
