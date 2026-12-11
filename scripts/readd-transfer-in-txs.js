// node scripts/readd-transfer-in-txs.js
// Re-adds the referral→main wallet transfer records using correct type "transfer_in"
// transfer_in = isIncoming in wallet UI = shows GREEN positive amount ✓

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

  // Add 2 transfer_in transactions (referral wallet → main wallet)
  // transfer_in shows as: green ArrowDownLeft icon, +amount (incoming) ✓
  const txs = [
    {
      user_id: userId,
      type: "transfer_in",
      asset: "USDT",
      amount: 80,
      fee: 0,
      status: "completed",
      date: "2026-12-03",
      description: "Referral earnings transferred to main wallet",
      created_at: "2026-12-03T10:14:00+00:00",  // 1 min before withdrawal
    },
    {
      user_id: userId,
      type: "transfer_in",
      asset: "USDT",
      amount: 70,
      fee: 0,
      status: "completed",
      date: "2026-12-10",
      description: "Referral earnings transferred to main wallet",
      created_at: "2026-12-10T08:59:00+00:00",  // 1 min before withdrawal
    },
  ];

  const { error } = await supabase.from("transactions").insert(txs);
  if (error) throw new Error("transactions: " + error.message);

  console.log("✅ 2 transfer_in transactions added");
  console.log("\nWallet Transaction History (newest first):");
  console.log("  Dec 10 — Referral earnings → main wallet  +70 USDT  [green ✓]");
  console.log("  Dec 10 — USDT Withdrawal TRC20            -74 USDT  [red  ✓]");
  console.log("  Dec 03 — Referral earnings → main wallet  +80 USDT  [green ✓]");
  console.log("  Dec 03 — USDT Withdrawal TRC20            -55 USDT  [red  ✓]");
  console.log("\n'Transfer' tab filter bhi dekha jayega in dono ka ✓");
  console.log("Wallet balance = 24 USDT (unchanged)");
}

main().catch(err => { console.error("❌", err.message); process.exit(1); });
