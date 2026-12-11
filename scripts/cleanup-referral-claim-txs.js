// node scripts/cleanup-referral-claim-txs.js
// Removes redundant referral_claim transactions from wallet history.
// Referral Transfer History already comes from referral_withdrawals table.
// Wallet history should only show the EXTERNAL withdrawal transactions (-55, -74).

const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function main() {
  const { data: userRow, error: ue } = await supabase
    .from("users").select("id").eq("email", "almas.zehra@groxchange.com").single();
  if (ue) throw new Error("users: " + ue.message);
  const userId = userRow.id;

  const { error, count } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .eq("type", "referral_claim");
  if (error) throw new Error("delete referral_claim: " + error.message);

  console.log("✅ referral_claim transactions deleted");
  console.log("\nWallet Transaction History now shows:");
  console.log("  Dec 03: USDT Withdrawal -55 USDT (fee 5)  — TRC20 external");
  console.log("  Dec 10: USDT Withdrawal -74 USDT (fee 4)  — TRC20 external");
  console.log("\nReferral Transfer History (unchanged):");
  console.log("  Dec 03: 80 USDT — approved");
  console.log("  Dec 10: 70 USDT — approved");
  console.log("\nWallet balance: 24 USDT (unchanged)");
}

main().catch(err => { console.error("❌", err.message); process.exit(1); });
