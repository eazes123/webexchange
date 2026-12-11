// node scripts/seed-almas.js
// Creates Almas Zehra demo account with 20 days history + 11 referrals (7 staked)
// Commission rate: 100% (referrer earns equal to what referee earns per day)

const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function q(table, data) {
  const { error } = await supabase.from(table).insert(data);
  if (error) throw new Error(`${table}: ${error.message}`);
}

// ── helpers ──────────────────────────────────────────────────────────────────
const uuid = () => crypto.randomUUID();
const daily = (amount) =>
  parseFloat((amount * 1.2 / 365).toFixed(6));

function dateStr(base, plusDays) {
  const d = new Date(base);
  d.setDate(d.getDate() + plusDays);
  return d.toISOString().split("T")[0];
}
function ts(base, plusDays, hh = "00:01:00") {
  return dateStr(base, plusDays) + "T" + hh + "+00:00";
}

// ── constants ─────────────────────────────────────────────────────────────────
const PW   = "$2b$10$JMkjlteWUqudIlFEk7re9ujH0pMYq8tF9g5/vkA65ALoux/pGyL6C";
const BASE = "2026-11-20"; // Almas account & first 3 referrals staked

// UIDs (9-digit)
const UIDS = {
  almas: 736142589, r1: 821934765, r2: 549327816, r3: 673812945,
  r4: 418263759,   r5: 952731408, r6: 387154926, r7: 614729835,
  r8: 783526149,   r9: 231894675, r10: 596431278, r11: 847295361,
};

// IDs
const ID = {
  almas: uuid(), almasMktr: uuid(),
  r1: uuid(), r2: uuid(), r3: uuid(),  r4: uuid(),
  r5: uuid(), r6: uuid(), r7: uuid(),  r8: uuid(),
  r9: uuid(), r10: uuid(), r11: uuid(),
};

// ── staking referrals data ────────────────────────────────────────────────────
// 7 staking referrals with their amounts and staked dates
const STAKERS = [
  { key: "r1", name: "Kamran Ali",    amount: 200,  stakedBase: "2026-11-20", days: 20 },
  { key: "r2", name: "Sana Tariq",    amount: 500,  stakedBase: "2026-11-20", days: 20 },
  { key: "r3", name: "Farhan Iqbal",  amount: 150,  stakedBase: "2026-11-20", days: 20 },
  { key: "r4", name: "Nadia Hussain", amount: 1000, stakedBase: "2026-11-27", days: 13 },
  { key: "r5", name: "Usman Malik",   amount: 350,  stakedBase: "2026-11-27", days: 13 },
  { key: "r6", name: "Hina Baig",     amount: 250,  stakedBase: "2026-12-02", days: 8  },
  { key: "r7", name: "Zahid Raza",    amount: 800,  stakedBase: "2026-12-02", days: 8  },
];

async function main() {
  // ── 1. Find fixed staking plan ──────────────────────────────────────────────
  const { data: plans, error: planErr } = await supabase
    .from("staking_plans").select("id").eq("type","fixed").eq("status","active")
    .order("apy", { ascending: false }).limit(1);
  if (planErr) throw new Error("staking_plans: " + planErr.message);
  if (!plans.length) throw new Error("No active fixed plan — add one first.");
  const planId = plans[0].id;
  console.log("📋 Fixed plan:", planId);

  // ── 2. ALMAS ZEHRA — main user ──────────────────────────────────────────────
  await q("users", {
    id: ID.almas, uid: UIDS.almas, full_name: "Almas Zehra",
    email: "almas.zehra@groxchange.com", phone: "+923001234567",
    country: "PK", password_hash: PW, kyc_status: "approved",
    created_at: ts(BASE, 0, "09:15:00"),
  });
  await q("wallet_balances", { user_id: ID.almas, symbol: "USDT", available: 3.000000, locked: 0 });
  await q("referral_marketers", {
    id: ID.almasMktr, user_id: ID.almas, ref_code: "ALMAS001",
    total_earned: 141.205479, total_withdrawn: 0,
    created_at: ts(BASE, 0, "09:15:00"),
  });
  // Staking: total_earned=32.876712, pending=17.876712 (15 claimed on day 10)
  await q("staking_positions", {
    user_id: ID.almas, plan_id: planId, amount: 500,
    pending_earnings: 17.876712, total_earned: 32.876712,
    status: "active", staked_at: ts(BASE, 0, "09:30:00"),
    last_credited_at: "2026-12-10", created_at: ts(BASE, 0, "09:30:00"),
  });

  // Almas's own staking transactions
  const almaTxs = [
    { user_id:ID.almas, type:"deposit",        asset:"USDT", amount:500,       fee:0, status:"completed", date:BASE,              description:"USDT Deposit — TRC20 Network",                        created_at:ts(BASE,0,"09:00:00") },
    { user_id:ID.almas, type:"stake",          asset:"USDT", amount:500,       fee:0, status:"completed", date:BASE,              description:"Staked 500 USDT — Fixed Plan (120% APY, 2-Year Lock)",created_at:ts(BASE,0,"09:30:00") },
  ];
  for (let d = 1; d <= 20; d++) {
    almaTxs.push({ user_id:ID.almas, type:"staking_earning", asset:"USDT", amount:1.643836, fee:0, status:"completed", date:dateStr(BASE,d), description:"Daily staking earning", created_at:ts(BASE,d) });
  }
  almaTxs.push({ user_id:ID.almas, type:"staking_claim", asset:"USDT", amount:15,  fee:0, status:"completed", date:dateStr(BASE,10), description:"Staking earnings claimed to wallet", created_at:ts(BASE,10,"12:00:00") });
  almaTxs.push({ user_id:ID.almas, type:"withdrawal",    asset:"USDT", amount:12,  fee:1, status:"completed", date:dateStr(BASE,11), description:"USDT Withdrawal — TRC20",                         created_at:ts(BASE,11,"10:00:00") });
  await q("transactions", almaTxs);
  console.log("✅ Almas main account + staking transactions");

  // ── 3. REFERRAL EARNING TRANSACTIONS for Almas ─────────────────────────────
  // One staking_referral tx per referral per day (accurate records, old dates)
  const refTxs = [];
  for (const s of STAKERS) {
    const rate = daily(s.amount);
    for (let d = 1; d <= s.days; d++) {
      const earnDate = dateStr(s.stakedBase, d);
      refTxs.push({ user_id:ID.almas, type:"staking_referral", asset:"USDT", amount:rate, fee:0, status:"completed", date:earnDate, description:"Referral daily earning", created_at:earnDate+"T00:02:00+00:00" });
    }
  }
  await q("transactions", refTxs);
  console.log("✅ Referral earning transactions added (102 entries)");

  // ── 4. REFERRAL USERS — 7 staking ──────────────────────────────────────────
  const REF_INFO = [
    { key:"r1",  name:"Kamran Ali",    email:"kamran.ali01@example.com",    phone:"+923111001001", code:"KAMR2601", walletAmt:0.150680, signupH:"10:00:00", stakeH:"10:30:00" },
    { key:"r2",  name:"Sana Tariq",    email:"sana.tariq02@example.com",    phone:"+923111001002", code:"SANA2602", walletAmt:0.876712, signupH:"11:00:00", stakeH:"11:30:00" },
    { key:"r3",  name:"Farhan Iqbal",  email:"farhan.iqbal03@example.com",  phone:"+923111001003", code:"FARH2603", walletAmt:0.263014, signupH:"13:00:00", stakeH:"13:30:00" },
    { key:"r4",  name:"Nadia Hussain", email:"nadia.hussain04@example.com", phone:"+923111001004", code:"NADI2604", walletAmt:2.739726, signupH:"09:00:00", stakeH:"09:30:00" },
    { key:"r5",  name:"Usman Malik",   email:"usman.malik05@example.com",   phone:"+923111001005", code:"USMA2605", walletAmt:0.458904, signupH:"11:00:00", stakeH:"11:30:00" },
    { key:"r6",  name:"Hina Baig",     email:"hina.baig06@example.com",     phone:"+923111001006", code:"HINA2606", walletAmt:0.075342, signupH:"10:00:00", stakeH:"10:30:00" },
    { key:"r7",  name:"Zahid Raza",    email:"zahid.raza07@example.com",    phone:"+923111001007", code:"ZAHI2607", walletAmt:1.041096, signupH:"14:00:00", stakeH:"14:30:00" },
  ];

  for (let i = 0; i < STAKERS.length; i++) {
    const s       = STAKERS[i];
    const info    = REF_INFO[i];
    const rid     = ID[s.key];
    const uid     = UIDS[s.key];
    const totalE  = parseFloat((s.amount * 1.2 / 365 * s.days).toFixed(6));
    const signupTs = ts(s.stakedBase, 0, info.signupH);
    const stakeTs  = ts(s.stakedBase, 0, info.stakeH);
    const clearsAt = ts(s.stakedBase, 1, info.stakeH);

    await q("users", { id:rid, uid, full_name:info.name, email:info.email, phone:info.phone, country:"PK", password_hash:PW, kyc_status:"approved", created_at:signupTs });
    await q("wallet_balances", { user_id:rid, symbol:"USDT", available:info.walletAmt, locked:0 });
    await q("referral_marketers", { user_id:rid, ref_code:info.code, total_earned:0, total_withdrawn:0, created_at:signupTs });
    await q("staking_positions", { user_id:rid, plan_id:planId, amount:s.amount, pending_earnings:totalE, total_earned:totalE, status:"active", staked_at:stakeTs, last_credited_at:"2026-12-10", created_at:stakeTs });
    await q("transactions", [
      { user_id:rid, type:"deposit", asset:"USDT", amount:s.amount, fee:0, status:"completed", date:s.stakedBase, description:"USDT Deposit — TRC20", created_at:signupTs },
      { user_id:rid, type:"stake",   asset:"USDT", amount:s.amount, fee:0, status:"completed", date:s.stakedBase, description:`Staked ${s.amount} USDT — Fixed Plan (120% APY)`, created_at:stakeTs },
    ]);
    await q("referral_signups", { referee_id:rid, marketer_id:ID.almasMktr, staked:true, stake_amount:s.amount, commission_earned:0, commission_rate:100.00, staked_at:stakeTs, clears_at:clearsAt, created_at:signupTs });
    console.log(`✅ ${info.name} (${s.amount} USDT × ${s.days} days = ${totalE} earned)`);
  }

  // ── 5. NON-STAKING REFERRALS ────────────────────────────────────────────────
  const NO_STAKE = [
    { key:"r8",  name:"Ayesha Khan",   email:"ayesha.khan08@example.com",   phone:"+923111001008", code:"AYES2608", date:"2026-11-25" },
    { key:"r9",  name:"Bilal Shah",    email:"bilal.shah09@example.com",    phone:"+923111001009", code:"BILA2609", date:"2026-11-28" },
    { key:"r10", name:"Kiran Perveen", email:"kiran.perveen10@example.com", phone:"+923111001010", code:"KIRA2610", date:"2026-12-03" },
    { key:"r11", name:"Tariq Mehmood", email:"tariq.mehmood11@example.com", phone:"+923111001011", code:"TARQ2611", date:"2026-12-07" },
  ];

  for (const ns of NO_STAKE) {
    const rid = ID[ns.key]; const uid = UIDS[ns.key];
    const signupTs = ns.date + "T09:00:00+00:00";
    await q("users", { id:rid, uid, full_name:ns.name, email:ns.email, phone:ns.phone, country:"PK", password_hash:PW, kyc_status:"none", created_at:signupTs });
    await q("wallet_balances", { user_id:rid, symbol:"USDT", available:0, locked:0 });
    await q("referral_marketers", { user_id:rid, ref_code:ns.code, total_earned:0, total_withdrawn:0, created_at:signupTs });
    await q("referral_signups", { referee_id:rid, marketer_id:ID.almasMktr, staked:false, commission_earned:0, commission_rate:100.00, created_at:signupTs });
    console.log(`✅ ${ns.name} (no stake)`);
  }

  console.log("\n🎉 ALL DONE");
  console.log("   Email    : almas.zehra@groxchange.com");
  console.log("   Password : Almas@1234");
  console.log("   Own stake: 500 USDT | Earned: 32.876712 | Pending: 17.876712");
  console.log("   Wallet   : 3 USDT");
  console.log("   Referrals: 11 total (7 staking) | Commission: 141.205479 USDT");
  console.log("   GRAND TOTAL EARNED: 174.082191 USDT");
}

main();
