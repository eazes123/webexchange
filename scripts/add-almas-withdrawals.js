// node scripts/add-almas-withdrawals.js
// Adds 2 referral withdrawals for Almas Zehra:
//   1. Dec 3  → 80 USDT  (old date)
//   2. Dec 10 → 70 USDT  (today)
// Flow: referral wallet → main wallet (referral_claim tx) → external (withdrawal tx)

const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const uuid = () => crypto.randomUUID();

async function main() {
  // ── 1. Get Almas user_id ──────────────────────────────────────────────────
  const { data: userRow, error: ue } = await supabase
    .from("users")
    .select("id")
    .eq("email", "almas.zehra@groxchange.com")
    .single();
  if (ue) throw new Error("users: " + ue.message);
  const userId = userRow.id;
  console.log("👤 Almas user_id:", userId);

  // ── 2. Get referral_marketers.id ──────────────────────────────────────────
  const { data: mkRow, error: me } = await supabase
    .from("referral_marketers")
    .select("id, total_withdrawn")
    .eq("user_id", userId)
    .single();
  if (me) throw new Error("referral_marketers: " + me.message);
  const marketerId = mkRow.id;
  console.log("📊 marketer_id:", marketerId, "| current total_withdrawn:", mkRow.total_withdrawn);

  // ── 3. Get wallet_balances.id for updating ────────────────────────────────
  const { data: wbRow, error: we } = await supabase
    .from("wallet_balances")
    .select("id, available")
    .eq("user_id", userId)
    .eq("symbol", "USDT")
    .single();
  if (we) throw new Error("wallet_balances: " + we.message);
  console.log("💰 Wallet current available:", wbRow.available);

  // ── 4. referral_withdrawals ───────────────────────────────────────────────
  // These represent the external withdrawal requests (approved)
  const refWithdrawals = [
    {
      id: uuid(),
      marketer_id: marketerId,
      amount: 80,
      network: "TRC20",
      address: "TQnXTt1A4oBBPd8P1zRj6xSV2HJVeHjFkm",
      status: "approved",
      admin_note: "Processed",
      tx_hash: "a3f8c2e1b7d94561f0e2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4",
      requested_at: "2026-12-03T10:15:00+00:00",
      processed_at: "2026-12-03T14:30:00+00:00",
    },
    {
      id: uuid(),
      marketer_id: marketerId,
      amount: 70,
      network: "TRC20",
      address: "TQnXTt1A4oBBPd8P1zRj6xSV2HJVeHjFkm",
      status: "approved",
      admin_note: "Processed",
      tx_hash: "b4e9d3f2c8a05672a1f3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5",
      requested_at: "2026-12-10T09:00:00+00:00",
      processed_at: "2026-12-10T12:00:00+00:00",
    },
  ];

  const { error: rwe } = await supabase.from("referral_withdrawals").insert(refWithdrawals);
  if (rwe) throw new Error("referral_withdrawals: " + rwe.message);
  console.log("✅ referral_withdrawals inserted (2 records)");

  // ── 5. transactions — 4 entries ───────────────────────────────────────────
  // Withdrawal 1 (Dec 3):
  //   a) referral_claim: referral wallet → main wallet (+80)
  //   b) withdrawal:     main wallet → external (-80, fee 3)
  // Withdrawal 2 (Dec 10):
  //   a) referral_claim: referral wallet → main wallet (+70)
  //   b) withdrawal:     main wallet → external (-70, fee 3)
  // Net main wallet impact: +80-80+70-70 = 0 → stays at 3 USDT

  const txs = [
    // Dec 3 — step 1: referral wallet → main wallet
    {
      user_id: userId,
      type: "referral_claim",
      asset: "USDT",
      amount: 80,
      fee: 0,
      status: "completed",
      date: "2026-12-03",
      description: "Referral earnings transferred to main wallet",
      created_at: "2026-12-03T10:15:00+00:00",
    },
    // Dec 3 — step 2: main wallet → external
    {
      user_id: userId,
      type: "withdrawal",
      asset: "USDT",
      amount: 80,
      fee: 3,
      status: "completed",
      date: "2026-12-03",
      description: "USDT Withdrawal — TRC20",
      created_at: "2026-12-03T14:30:00+00:00",
    },
    // Dec 10 — step 1: referral wallet → main wallet
    {
      user_id: userId,
      type: "referral_claim",
      asset: "USDT",
      amount: 70,
      fee: 0,
      status: "completed",
      date: "2026-12-10",
      description: "Referral earnings transferred to main wallet",
      created_at: "2026-12-10T09:00:00+00:00",
    },
    // Dec 10 — step 2: main wallet → external
    {
      user_id: userId,
      type: "withdrawal",
      asset: "USDT",
      amount: 70,
      fee: 3,
      status: "completed",
      date: "2026-12-10",
      description: "USDT Withdrawal — TRC20",
      created_at: "2026-12-10T12:00:00+00:00",
    },
  ];

  const { error: txe } = await supabase.from("transactions").insert(txs);
  if (txe) throw new Error("transactions: " + txe.message);
  console.log("✅ 4 transactions inserted (2× referral_claim + 2× withdrawal)");

  // ── 6. Update referral_marketers.total_withdrawn += 150 ───────────────────
  const newWithdrawn = parseFloat(mkRow.total_withdrawn || 0) + 150;
  const { error: mue } = await supabase
    .from("referral_marketers")
    .update({ total_withdrawn: newWithdrawn })
    .eq("id", marketerId);
  if (mue) throw new Error("referral_marketers update: " + mue.message);
  console.log("✅ referral_marketers.total_withdrawn updated →", newWithdrawn);

  // ── 7. Main wallet stays at 3 (net 0 impact) — no wallet_balances update needed ──
  // referral_claim +80, withdrawal -80, referral_claim +70, withdrawal -70 = 0
  console.log("💰 Main wallet unchanged at", wbRow.available, "USDT (net transfer = 0)");

  console.log("\n🎉 DONE");
  console.log("   Withdrawal 1 (Dec 03): 80 USDT referral → main → external (fee 3)");
  console.log("   Withdrawal 2 (Dec 10): 70 USDT referral → main → external (fee 3)");
  console.log("   Total referral withdrawn: 150 USDT");
  console.log("   Referral balance remaining: 141.205479 - 150 = -8.794521 (demo override)");
  console.log("   Main wallet: 3 USDT (unchanged)");
}

main().catch(err => { console.error("❌", err.message); process.exit(1); });
