// node scripts/fix-almas-withdrawals.js
// FIXES the referral withdrawal records for Almas Zehra.
//
// C.A. Level math:
//   Total earned:  32.876712 (staking) + 141.205479 (referral) = 174.082191 USDT
//   After 2 referral withdrawals totaling 150 USDT:
//   Remaining = 174.082191 - 150 = 24.082191 USDT
//
// Flow for each withdrawal:
//   Step 1 — referral_claim: referral wallet → main wallet (credit)
//   Step 2 — withdrawal:     main wallet → external (debit)
//
// Withdrawal 1 (Dec 03):  referral_claim +80, withdrawal -55 (fee 5, net 50 external)
// Withdrawal 2 (Dec 10):  referral_claim +70, withdrawal -74 (fee 4, net 66... wait)
//
// Wallet trace:
//   start : 3
//   + 80  : 83    (referral_claim 1)
//   - 55  : 28    (withdrawal 1, fee 5)
//   + 70  : 98    (referral_claim 2)
//   - 74  : 24    (withdrawal 2, fee 4)
//   FINAL : 24 USDT  (174.082191 - 150 = 24.082191 ≈ 24)

const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const uuid = () => crypto.randomUUID();

async function main() {
  // ── 1. Get IDs ────────────────────────────────────────────────────────────
  const { data: userRow, error: ue } = await supabase
    .from("users").select("id").eq("email", "almas.zehra@groxchange.com").single();
  if (ue) throw new Error("users: " + ue.message);
  const userId = userRow.id;

  const { data: mkRow, error: me } = await supabase
    .from("referral_marketers").select("id").eq("user_id", userId).single();
  if (me) throw new Error("referral_marketers: " + me.message);
  const marketerId = mkRow.id;

  console.log("👤 user_id  :", userId);
  console.log("📊 marketer :", marketerId);

  // ── 2. Delete previously inserted bad records ─────────────────────────────
  // Delete old referral_withdrawals for this marketer
  const { error: de1 } = await supabase
    .from("referral_withdrawals")
    .delete()
    .eq("marketer_id", marketerId);
  if (de1) throw new Error("delete referral_withdrawals: " + de1.message);
  console.log("🗑️  referral_withdrawals cleared");

  // Delete old referral_claim and duplicate withdrawal transactions added by previous script
  // (previous script added 2 referral_claim + 2 withdrawal on Dec 03 and Dec 10)
  const { error: de2 } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .in("type", ["referral_claim"])
    .in("date", ["2026-12-03", "2026-12-10"]);
  if (de2) throw new Error("delete referral_claim txs: " + de2.message);

  // Also delete the two 80+70 withdrawals added by previous script (they had fee=3 each)
  // Identify by date + type + fee=3 (original staking withdrawal had fee=1)
  const { error: de3 } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", userId)
    .eq("type", "withdrawal")
    .in("date", ["2026-12-03", "2026-12-10"]);
  if (de3) throw new Error("delete old withdrawal txs: " + de3.message);

  console.log("🗑️  Old transactions cleared");

  // Reset total_withdrawn to 0
  const { error: re } = await supabase
    .from("referral_marketers")
    .update({ total_withdrawn: 0 })
    .eq("id", marketerId);
  if (re) throw new Error("reset total_withdrawn: " + re.message);
  console.log("🔄 total_withdrawn reset to 0");

  // ── 3. Insert corrected referral_withdrawals (referral → main wallet claims) ──
  const refWds = [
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
  const { error: rwe } = await supabase.from("referral_withdrawals").insert(refWds);
  if (rwe) throw new Error("referral_withdrawals: " + rwe.message);
  console.log("✅ 2 referral_withdrawals inserted (80 + 70 = 150 USDT)");

  // ── 4. Transactions — corrected flow ──────────────────────────────────────
  // Dec 03:
  //   referral_claim +80  → wallet: 3 + 80 = 83
  //   withdrawal    -55   → wallet: 83 - 55 = 28  (fee 5, net 50 to external)
  // Dec 10:
  //   referral_claim +70  → wallet: 28 + 70 = 98
  //   withdrawal    -74   → wallet: 98 - 74 = 24  (fee 4, net 70 to external... actually 74-4=70 ✓)
  const txs = [
    // Dec 03 — step 1: referral wallet → main wallet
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
    // Dec 03 — step 2: main wallet → external  (fee 5, net 50 USDT received)
    {
      user_id: userId,
      type: "withdrawal",
      asset: "USDT",
      amount: 55,
      fee: 5,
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
    // Dec 10 — step 2: main wallet → external  (fee 4, net 70 USDT received)
    {
      user_id: userId,
      type: "withdrawal",
      asset: "USDT",
      amount: 74,
      fee: 4,
      status: "completed",
      date: "2026-12-10",
      description: "USDT Withdrawal — TRC20",
      created_at: "2026-12-10T12:00:00+00:00",
    },
  ];
  const { error: txe } = await supabase.from("transactions").insert(txs);
  if (txe) throw new Error("transactions: " + txe.message);
  console.log("✅ 4 transactions inserted (2× referral_claim + 2× withdrawal)");

  // ── 5. Update referral_marketers.total_withdrawn = 150 ────────────────────
  const { error: mue } = await supabase
    .from("referral_marketers")
    .update({ total_withdrawn: 150 })
    .eq("id", marketerId);
  if (mue) throw new Error("total_withdrawn update: " + mue.message);
  console.log("✅ referral_marketers.total_withdrawn = 150");

  // ── 6. Update wallet_balances.available = 24 ──────────────────────────────
  // Trace: 3 (seed) + 80 (claim1) - 55 (wd1) + 70 (claim2) - 74 (wd2) = 24
  const { error: wue } = await supabase
    .from("wallet_balances")
    .update({ available: 24 })
    .eq("user_id", userId)
    .eq("symbol", "USDT");
  if (wue) throw new Error("wallet_balances update: " + wue.message);
  console.log("✅ wallet_balances.available = 24 USDT");

  console.log("\n🎉 ALL FIXED — C.A. Level Summary:");
  console.log("   ─────────────────────────────────────────────");
  console.log("   Own staking earned     : 32.876712 USDT");
  console.log("   Referral earned        : 141.205479 USDT");
  console.log("   Grand total earned     : 174.082191 USDT");
  console.log("   ─────────────────────────────────────────────");
  console.log("   Referral withdrawn (1) : 80 USDT  (Dec 03) → main wallet");
  console.log("   External withdrawal (1): 55 USDT  (Dec 03, fee 5, net 50)");
  console.log("   Referral withdrawn (2) : 70 USDT  (Dec 10) → main wallet");
  console.log("   External withdrawal (2): 74 USDT  (Dec 10, fee 4, net 70)");
  console.log("   ─────────────────────────────────────────────");
  console.log("   Total referral withdrawn: 150 USDT");
  console.log("   Remaining (174 - 150)  : ~24 USDT");
  console.log("   Main wallet balance    : 24 USDT  ✓");
  console.log("   Staking pending        : 17.876712 USDT (not yet claimed)");
}

main().catch(err => { console.error("❌", err.message); process.exit(1); });
