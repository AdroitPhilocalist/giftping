/** Back up accessible database rows and remove pre-v2 synthetic records after verifying v2 staging. */
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { makeDemoPlan } from './lib/demo-plan';
config({path:'.env.local',quiet:true});
const url=process.env.NEXT_PUBLIC_SUPABASE_URL??'';
if(!url||new URL(url).hostname!=='qrcienpokiaplhtubtho.supabase.co'||!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.argv.includes('--remove-old'))throw new Error('Wrong project, missing credentials or missing --remove-old');
const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const plan=makeDemoPlan();
const idFor=(s:string)=>{const h=createHash('md5').update(s).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`};
type Row = Record<string, string> & { id: string };
async function all(table:string){let rows:Row[]=[];for(let start=0;;start+=1000){const {data,error}=await db.from(table).select('*').range(start,start+999);if(error)throw new Error(`${table}: ${error.message}`);rows=rows.concat((data??[]) as Row[]);if(!data||data.length<1000)return rows;}}
async function remove(table:string,ids:string[]){for(let i=0;i<ids.length;i+=100){const {error}=await db.from(table).delete().in('id',ids.slice(i,i+100));if(error)throw new Error(`Deleting ${table}: ${error.message}`);}console.log(`Removed ${ids.length} old ${table} records.`)}
async function main(){
 const tables=['users','vendors','vendor_private','products','product_vendor_prices','product_variants','variant_vendor_prices','product_images','orders','order_items','order_item_financials','payments','shipments','shipment_events','return_requests','refunds','vendor_adjustments','vendor_settlements','corporate_enquiries','reviews','wishlists','addresses','diary_contacts','diary_events','cart','cart_items','notifications','coupon_redemptions','loyalty_ledger'];
 const data:Record<string,Row[]>={};for(const t of tables)data[t]=await all(t);
 const keys=new Set(plan.orders.map(o=>idFor(o.key)));const productSlugs=new Set(plan.products.map(p=>p.slug));
 const newProducts=data.products.filter(p=>productSlugs.has(p.slug));const newOrders=data.orders.filter(o=>keys.has(o.idempotency_key));
 if(newProducts.length!==plan.products.length||newOrders.length!==plan.orders.length)throw new Error(`Refusing cleanup: expected ${plan.products.length} products and ${plan.orders.length} orders; got ${newProducts.length} and ${newOrders.length}.`);
 const productIds=new Set(newProducts.map(p=>p.id));
 if(newProducts.some(p=>!data.product_vendor_prices.some(v=>v.product_id===p.id)))throw new Error('A demo product lacks a vendor price.');
 const demoOrderIds=new Set(newOrders.map(o=>o.id));const demoItems=data.order_items.filter(i=>demoOrderIds.has(i.order_id));
 if(demoItems.length<newOrders.length||demoItems.some(i=>!productIds.has(i.product_id)||!data.order_item_financials.some(f=>f.order_item_id===i.id)))throw new Error('Demo order items or financial snapshots are incomplete.');
 if(data.corporate_enquiries.filter(e=>e.source==='demo-v2').length!==plan.corporateEnquiries.length)throw new Error('Demo enquiries missing.');
 const preserveEmails=new Set(['test-admin@giftping.test','test-vendor@giftping.test','test-customer@giftping.test']);
 const preserveUsers=new Set(data.users.filter(u=>preserveEmails.has(u.email)||String(u.email??'').startsWith('demo.v2.')).map(u=>u.id));
 if(preserveUsers.size<3+plan.buyers.length+plan.applications.length+plan.vendors.length-1)throw new Error('Demo accounts are missing.');
 const testVendor=data.users.find(u=>u.email==='test-vendor@giftping.test');const keepVendors=new Set(data.vendors.filter(v=>String(v.slug).startsWith('giftping-demo-v2-')||v.user_id===testVendor?.id).map(v=>v.id));
 const backup=`/tmp/giftping-demo-refresh-backup-${Date.now()}.json`;writeFileSync(backup,JSON.stringify({createdAt:new Date().toISOString(),project:'qrcienpokiaplhtubtho',tables:data}),{mode:0o600,flag:'wx'});console.log(`Database-row backup written to ${backup} (does not include auth passwords or storage files).`);
 const oldOrders=data.orders.filter(o=>!demoOrderIds.has(o.id)).map(o=>o.id);await remove('orders',oldOrders);
 const oldProducts=data.products.filter(p=>!productIds.has(p.id)).map(p=>p.id);await remove('products',oldProducts);
 const oldVendors=data.vendors.filter(v=>!keepVendors.has(v.id)).map(v=>v.id);await remove('vendors',oldVendors);
 await remove('corporate_enquiries',data.corporate_enquiries.filter(e=>e.source!=='demo-v2').map(e=>e.id));
 const oldUsers=data.users.filter(u=>!preserveUsers.has(u.id));let removed=0;for(const u of oldUsers){const {error}=await db.auth.admin.deleteUser(u.id);if(error)throw new Error(`Old auth user deletion failed: ${error.message}`);removed++;}console.log(`Removed ${removed} old user accounts.`);
 console.log('Cleanup completed. Taxonomy, website settings and content were preserved.');
}
main().catch(e=>{console.error('Cleanup stopped:',e.message);process.exitCode=1});
