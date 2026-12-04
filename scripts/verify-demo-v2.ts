import {config} from 'dotenv';
import {createClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
import {makeDemoPlan} from './lib/demo-plan';
config({path:'.env.local',quiet:true});
const url=process.env.NEXT_PUBLIC_SUPABASE_URL??'';
if(!url||new URL(url).hostname!=='qrcienpokiaplhtubtho.supabase.co'||!process.env.SUPABASE_SERVICE_ROLE_KEY)throw new Error('Wrong project or missing credentials');
const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});const plan=makeDemoPlan();
const idFor=(s:string)=>{const h=createHash('md5').update(s).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`};
async function main(){
 const {data:products,error:pErr}=await db.from('products').select('id,slug,status,stock_quantity,product_vendor_prices(unit_amount)').in('slug',plan.products.map(p=>p.slug));if(pErr)throw pErr;
 const {data:orders,error:oErr}=await db.from('orders').select('id,status,idempotency_key,subtotal,total_amount,delivery_charge,discount_amount,order_items(id,quantity,unit_price,total_price,product_id,order_item_financials(vendor_payout,commission_amount))').in('idempotency_key',plan.orders.map(o=>idFor(o.key)));if(oErr)throw oErr;
 if(products.length!==plan.products.length||orders.length!==plan.orders.length)throw Error('Missing demo orders or products');
 const byId=new Map(products.map(p=>[p.id,plan.products.find(x=>x.slug===p.slug)!]));let lines=0;let bad=0;
 for(const o of orders){const planned=plan.orders.find(x=>idFor(x.key)===o.idempotency_key)!;if(planned.stage!=='created'&&o.status!==planned.stage) {console.log('Unexpected order status',planned.stage,o.status);bad++;}for(const i of o.order_items){lines++;const p=byId.get(i.product_id);const f=Array.isArray(i.order_item_financials)?i.order_item_financials[0]:i.order_item_financials;if(!p||!f||Math.abs(Number(f.vendor_payout)-p.vendorCost*i.quantity)>0.01||Math.abs(Number(i.total_price)-p.selling*i.quantity)>0.01){console.log('Pricing mismatch on order',o.id);bad++}}}
 const results=await Promise.all(['return_requests','refunds','corporate_enquiries'].map(t=>db.from(t).select('id',{count:'exact',head:true})));for(let i=0;i<results.length;i++){if(results[i].error)throw results[i].error;console.log(['returns','refunds','corporate enquiries'][i],results[i].count)}
 console.log(`Verified ${products.length} demo products, ${orders.length} orders and ${lines} line snapshots; mismatches: ${bad}.`);if(bad)throw Error('Verification failed.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
