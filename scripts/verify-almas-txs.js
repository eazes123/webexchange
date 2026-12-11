const { createClient } = require("@supabase/supabase-js");
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

async function main() {
  const { data: u } = await supabase.from("users").select("id").eq("email","almas.zehra@groxchange.com").single();
  const { data: txs } = await supabase.from("transactions").select("type,amount,fee,date,created_at")
    .eq("user_id", u.id).in("type",["transfer_in","withdrawal"]).order("created_at",{ascending:false});

  console.log("transfer_in + withdrawal transactions:");
  txs.forEach(t => console.log(`  ${t.date}  ${t.type.padEnd(12)} amount=${t.amount}  fee=${t.fee}  created_at=${t.created_at}`));
}
main().catch(e => console.error(e.message));
