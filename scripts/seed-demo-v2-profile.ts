/** Seed sample customer address, diary and simulated settlement ledger; no payment transfer. */
import {config} from 'dotenv';
import {createClient} from '@supabase/supabase-js';
config({path:'.env.local',quiet:true});
const url=process.env.NEXT_PUBLIC_SUPABASE_URL??'';
if(!url||new URL(url).hostname!=='qrcienpokiaplhtubtho.supabase.co'||!process.env.SUPABASE_SERVICE_ROLE_KEY||!process.argv.includes('--stage'))throw new Error('Wrong project or missing --stage');
const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function main(){
 const {data:users,error:uerr}=await db.from('users').select('id,email').in('email',['test-customer@giftping.test','test-admin@giftping.test']);if(uerr)throw uerr;const customer=users.find(u=>u.email.startsWith('test-customer'))?.id;const admin=users.find(u=>u.email.startsWith('test-admin'))?.id;if(!customer||!admin)throw Error('Missing test accounts');
 for(const table of ['addresses','diary_contacts']){const {error}=await db.from(table).delete().eq('user_id',customer);if(error)throw error;}
 const addr=await db.from('addresses').insert({user_id:customer,label:'Demo home — do not dispatch',recipient_name:'Demo Customer',phone:'9000000000',address_line1:'Demo address — do not dispatch',city:'Jaipur',state:'Rajasthan',pincode:'302001',country:'India',is_default:true});if(addr.error)throw addr.error;
 for(const [name,relation,interests,event,days] of [['Demo Aanya','Friend',['candles','chocolate'],'birthday',20],['Demo Kabir','Family',['coffee','personalised gifts'],'birthday',40],['Demo Meera','Colleague',['plants','wellness'],'anniversary',60]] as const){const c=await db.from('diary_contacts').insert({user_id:customer,name,relationship:relation,interests,notes:'Fictional demo contact — do not contact.'}).select('id').single();if(c.error)throw c.error;const date=new Date(Date.now()+days*86400000).toISOString().slice(0,10);const e=await db.from('diary_events').insert({user_id:customer,contact_id:c.data.id,event_type:event,event_date:date,is_recurring:true,reminder_days_before:7});if(e.error)throw e.error;}
 const {data:vendors,error:verr}=await db.from('vendors').select('id,business_name').like('slug','giftping-demo-v2-%').eq('status','approved').limit(5);if(verr)throw verr;
 let count=0;for(const vendor of vendors){if(count>=3)break;const prior=await db.from('vendor_settlements').select('id').eq('vendor_id',vendor.id);if(prior.error)throw prior.error;if(prior.data.length)continue;const result=await db.rpc('create_settlement',{p_vendor_id:vendor.id,p_admin_id:admin});if(result.error)throw result.error;if(result.data?.result==='created'){count++;if(count===2){const mark=await db.rpc('mark_settlement_paid',{p_settlement_id:result.data.settlement_id,p_reference:'DEMO ONLY — NO BANK TRANSFER',p_admin_id:admin});if(mark.error||mark.data?.result!=='settled')throw Error(`Simulated settlement: ${mark.error?.message??JSON.stringify(mark.data)}`)}}}
 console.log(`Added demo address, 3 diary contacts and ${count} simulated settlement records. No transfer was made.`);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
