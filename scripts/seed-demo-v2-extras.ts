/** Supplement the staged synthetic orders with reviews, returns and enquiries. No external calls. */
import { createHash } from "node:crypto";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/db/types";
import { makeDemoPlan } from "./lib/demo-plan";
config({ path:".env.local", quiet:true });
const url=process.env.NEXT_PUBLIC_SUPABASE_URL??"";
if(!url||new URL(url).hostname!=="qrcienpokiaplhtubtho.supabase.co"||!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.argv.includes("--stage"))throw new Error("Wrong project, missing key or missing --stage.");
const db=createClient<Database>(url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const plan=makeDemoPlan();
const idFor=(s:string)=>{const h=createHash("md5").update(s).digest("hex");return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;};
async function must<R extends {data:unknown;error:{message:string}|null}>(p:PromiseLike<R>,label:string):Promise<NonNullable<R["data"]>>{const {data,error}=await p;if(error)throw new Error(`${label}: ${error.message}`);if(data==null)throw new Error(`${label}: missing data`);return data as NonNullable<R["data"]>}
async function main(){
 const ids=plan.orders.map(o=>idFor(o.key));
 const orders=await must(db.from("orders").select("id,idempotency_key,status,customer_id,order_number,items:order_items(id,product_id,vendor_id,quantity,total_price,discount_amount,product_name,fulfilment_status)").in("idempotency_key",ids),"demo orders");
 if(orders.length!==plan.orders.length)throw new Error(`Expected ${plan.orders.length} demo orders; found ${orders.length}. Complete staging first.`);
 const demoCustomer=await must(db.from("users").select("id").eq("email","test-customer@giftping.test").single(),"customer");
 const admin=await must(db.from("users").select("id").eq("email","test-admin@giftping.test").single(),"admin");
 const productRows=await must(db.from("products").select("id,slug").in("slug",plan.products.map(p=>p.slug)),"demo products");
 const validProducts=new Set(productRows.map(p=>p.id));
 console.log("Staging reviews and wishlists...");
 let reviewed=0;
 for(const o of orders.filter(o=>o.status==="delivered")){
   const item=o.items.find(x=>x.product_id&&validProducts.has(x.product_id));if(!item?.product_id)continue;
   const found=await db.from("reviews").select("id").eq("user_id",o.customer_id).eq("product_id",item.product_id).maybeSingle();if(found.error)throw new Error(found.error.message);if(found.data)continue;
   await must(db.from("reviews").insert({product_id:item.product_id,user_id:o.customer_id,order_item_id:item.id,rating:reviewed%4===0?4:5,title:reviewed%4===0?"Lovely gift":"Beautifully presented",body:"Demo review: the gift arrived carefully packed and felt special to open.",is_verified_purchase:true}).select("id").single(),"demo review");reviewed++;
 }
 for(const product of productRows.slice(0,6)) await must(db.from("wishlists").upsert({user_id:demoCustomer.id,product_id:product.id},{onConflict:"user_id,product_id",ignoreDuplicates:true}).select("id"),"wishlist");
 console.log("Staging return and refund scenarios...");
 for(const [i,r] of plan.returns.entries()){
   const order=orders.find(o=>o.idempotency_key===idFor(r.orderKey)); if(!order||order.status!=="delivered")throw new Error(`Expected delivered order for return ${r.orderKey}`);
   const item=order.items[0];if(!item)throw new Error("Missing delivered item");
   const before=await db.from("return_requests").select("id,status").eq("order_item_id",item.id).maybeSingle();if(before.error)throw new Error(before.error.message);
   const desired=r.status==="refunded"?"approved":r.status;
   const entry=before.data??await must(db.from("return_requests").insert({order_id:order.id,order_item_id:item.id,vendor_id:item.vendor_id,customer_id:order.customer_id,quantity:item.quantity,reason:r.reason,details:"DEMO ONLY: example return request for the test dashboard.",status:desired,decision_note:desired==="rejected"?"Demo: request declined after review.":null,decided_by:desired==="requested"?null:admin.id,decided_at:desired==="requested"?null:new Date().toISOString()}).select("id,status").single(),"return request");
   if(r.status==="refunded"&&entry.status!=="refunded"){
     const ref=await db.from("refunds").select("id,status").eq("return_request_id",entry.id).maybeSingle();if(ref.error)throw new Error(ref.error.message);
     const refund=ref.data??await must(db.from("refunds").insert({order_id:order.id,order_item_id:item.id,return_request_id:entry.id,amount:Number(item.total_price)-Number(item.discount_amount),reason:"DEMO simulated full item refund",returned_quantity:item.quantity,restock:false,status:"pending",created_by:admin.id}).select("id,status").single(),"refund");
     if(refund.status!=="processed"){const result=await db.rpc("complete_refund",{p_refund_id:refund.id,p_gateway_refund_id:`DEMO-REFUND-${i}-${refund.id}`});if(result.error||(result.data as {result?:string}|null)?.result!=="processed")throw new Error(`complete demo refund: ${result.error?.message??JSON.stringify(result.data)}`);}
   }
 }
 console.log("Staging admin and customer notifications...");
 for(const [uid,title,message,link] of [[admin.id,"Demo: vendor application awaiting review","A fictional vendor application is ready for review.","/admin/vendors"],[admin.id,"Demo: return needs review","A fictional return request is waiting for a decision.","/admin/returns"],[demoCustomer.id,"Demo order update","Your demo order has been delivered.","/orders"]] as const){const found=await db.from("notifications").select("id").eq("user_id",uid).eq("title",title).maybeSingle();if(found.error)throw new Error(found.error.message);if(!found.data)await must(db.from("notifications").insert({user_id:uid,title,message,type:"demo_v2",link_url:link}).select("id").single(),"notification");}
 console.log(`Supplement complete: ${reviewed} new reviews, ${plan.returns.length} return scenarios. No external services were called.`);
}
main().catch((e)=>{console.error("Demo supplementary staging stopped:",e.message);process.exitCode=1});
