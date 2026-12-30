/**
 * One-off conversion for the explicitly identified GiftPing demo project.
 * Uses current Shiprocket quotes; never changes charged amounts or creates shipments.
 * Run: npx tsx scripts/backfill-demo-delivery-plans.ts (dry run), then --apply.
 * A private file in /tmp contains the original JSON for rollback/audit.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { writeFile } from "node:fs/promises";
import { estimatePackedShipment } from "../lib/commerce/package-dimensions";
import { selectDeliveryOptions } from "../lib/integrations/courier-ranking";

config({ path: ".env.local", quiet: true });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!url || new URL(url).hostname !== "qrcienpokiaplhtubtho.supabase.co" || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Wrong demo project or missing service key.");
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const apply = process.argv.includes("--apply");
type Order = { id:string; order_number:string; delivery_speed:unknown; delivery_address:unknown; delivery_charge:number; notes:string | null; status:string };
type Item = { id:string; order_id:string; vendor_id:string; quantity:number; total_price:number; discount_amount:number; product:{weight_grams:number|null; dimensions:unknown}|{weight_grams:number|null; dimensions:unknown}[]|null };
async function all<T>(table: string, select: string) {
  const rows: T[] = [];
  for (let offset=0;;offset+=500) {
    const result = await db.from(table).select(select).order("id").range(offset,offset+499);
    if (result.error) throw new Error(`${table}: ${result.error.message}`);
    rows.push(...(result.data ?? []) as T[]);
    if ((result.data ?? []).length < 500) return rows;
  }
}
async function main() {
  const [orders, items, vendors, tokenResult] = await Promise.all([
    all<Order>("orders", "id,order_number,delivery_speed,delivery_address,delivery_charge,notes,status"),
    all<Item>("order_items", "id,order_id,vendor_id,quantity,total_price,discount_amount,product:products(weight_grams,dimensions)"),
    db.from("vendor_private").select("vendor_id,warehouse_address").limit(1000),
    db.from("integration_tokens").select("token,expires_at").eq("provider","shiprocket").maybeSingle(),
  ]);
  if (vendors.error || tokenResult.error || !tokenResult.data?.token || Date.parse(tokenResult.data.expires_at) < Date.now()+60_000) throw new Error("No valid cached Shiprocket token or vendor data. No orders were changed.");
  const token = tokenResult.data.token;
  const vendorMap = new Map((vendors.data ?? []).map(v=>[v.vendor_id,v]));
  const groups = new Map<string, typeof items>();
  for (const item of items) { const key=`${item.order_id}:${item.vendor_id}`; const list=groups.get(key) ?? []; list.push(item); groups.set(key,list); }
  const planned: {id:string; number:string; previous:unknown; updated:Record<string,unknown>; status:string}[] = [];
  const failures: {number:string; reason:string}[] = [];
  const cache = new Map<string, Promise<ReturnType<typeof selectDeliveryOptions>>>();
  async function quote(q: URLSearchParams) {
    const key=q.toString();
    if (!cache.has(key)) cache.set(key,(async()=>{
      const response=await fetch(`https://apiv2.shiprocket.in/v1/external/courier/serviceability/?${key}`,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(20000)});
      if (!response.ok) throw new Error(`Shiprocket response ${response.status}`);
      return selectDeliveryOptions(await response.json());
    })());
    return cache.get(key)!;
  }
  // Bounded batches keep serviceability calls and memory usage reasonable.
  for (let start=0;start<orders.length;start+=4) {
    await Promise.all(orders.slice(start,start+4).map(async(order,index)=>{
      const byVendor = [...groups.entries()].filter(([key])=>key.startsWith(`${order.id}:`));
      if (!byVendor.length) { failures.push({number:order.order_number,reason:"No order items"}); return; }
      const previous = order.delivery_speed && typeof order.delivery_speed === "object" && !Array.isArray(order.delivery_speed) ? order.delivery_speed as Record<string,{speed?:string}> : {};
      const next: Record<string,unknown> = {...previous};
      try {
        for (const [key, lines] of byVendor) {
          const vendorId=key.slice(order.id.length+1), old=previous[vendorId];
          if (old?.speed === "cheapest" || old?.speed === "fastest") continue;
          const packed=estimatePackedShipment(lines.map(line=>{const product=Array.isArray(line.product)?line.product[0]:line.product;return {quantity:line.quantity,weightGrams:product?.weight_grams ?? null,dimensions:product?.dimensions};}));
          const pickup=(vendorMap.get(vendorId)?.warehouse_address as {pincode?:string}|null)?.pincode;
          const dest=(order.delivery_address as {pincode?:string}|null)?.pincode;
          if (!packed || !pickup || !dest) throw new Error("Missing parcel measurements or address");
          const value=lines.reduce((sum,line)=>sum+Number(line.total_price)-Number(line.discount_amount),0);
          const q=new URLSearchParams({pickup_postcode:pickup,delivery_postcode:dest,weight:String(packed.weightGrams/1000),length:String(packed.lengthCm),breadth:String(packed.breadthCm),height:String(packed.heightCm),declared_value:String(Math.round(value*100)/100),cod:"0",is_return:"0"});
          const options=await quote(q);
          const speed=old?.speed === "express" ? "fastest" : old?.speed === "standard" ? "cheapest" : (start+index)%2 ? "fastest" : "cheapest";
          const selected=options[speed];
          if (!selected) throw new Error("No usable live courier quote for this route");
          next[vendorId]={speed,courierId:selected.courierId,courierRatePaise:selected.ratePaise,etdDays:selected.deliveryDays,bufferPaise:500,package:packed,source:"demo_backfill",originalSpeed:old?.speed ?? null};
        }
        if (JSON.stringify(next)!==JSON.stringify(previous)) planned.push({id:order.id,number:order.order_number,previous:order.delivery_speed,updated:next,status:order.status});
      } catch(error) { failures.push({number:order.order_number,reason:error instanceof Error?error.message:"Quote failed"}); }
    }));
  }
  planned.sort((a,b)=>a.number.localeCompare(b.number)); failures.sort((a,b)=>a.number.localeCompare(b.number));
  const backup=`/tmp/giftping-demo-delivery-backfill-${Date.now()}.json`;
  if (apply && planned.length) {
    await writeFile(backup,JSON.stringify({project:"qrcienpokiaplhtubtho",createdAt:new Date().toISOString(),planned},null,2),{mode:0o600,flag:"wx"});
    for (const row of planned) {
      const result=await db.from("orders").update({delivery_speed:row.updated}).eq("id",row.id).eq("delivery_speed",JSON.stringify(row.previous)).select("id");
      if(result.error || result.data?.length!==1) failures.push({number:row.number,reason:result.error?.message ?? "Order changed since reading; skipped"});
    }
  }
  console.log(JSON.stringify({mode:apply?"apply":"dry-run",orders:orders.length,planned:planned.length,failures:failures.length,failedOrders:failures,backup:apply&&planned.length?backup:undefined},null,2));
  if (failures.length) process.exitCode=2;
}
main().catch((error)=>{console.error(error instanceof Error?error.message:"Backfill failed");process.exitCode=1;});
