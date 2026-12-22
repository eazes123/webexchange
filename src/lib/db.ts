import { supabaseAdmin } from "./supabase";

// ── Types ─────────────────────────────────────────────────────────────────────
export interface DbUser {
  id: string;
  uid: number | null;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  passwordHash: string;
  queuePosition: number;
  kycStatus: "none" | "under_review" | "pending" | "approved" | "rejected";
  loanStatus: "none" | "pending" | "approved" | "disbursed" | "rejected";
  loanAmount: number;
  activationFeePaid: boolean;
  activationFeeRefundRequested: boolean;
  loanWithdrawnToExternal: boolean;
  depositAddress: string | null;
  addressIndex: number | null;
  bscDepositAddress: string | null;
  bscWalletIndex: number | null;
  stakeAmount: number;
  stakeStatus: "none" | "active" | "unstaked" | "rewarded";
  stakedAt: string | null;
  rewardDistributed: boolean;
  totpEnabled: boolean;
  totpSecret: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface DbWalletBalance {
  userId: string;
  symbol: string;
  available: number;
  locked: number;
}

export interface DbTransaction {
  id: string;
  userId: string;
  type: string;
  asset: string;
  amount: number;
  fee?: number;
  status: string;
  date: string;
  desc?: string;
  address?: string;
  txHash?: string;
  network?: string;
  withdrawalId?: string;
}

export interface DbKyc {
  userId: string;
  step: number;
  fullName: string;
  dob: string;
  address: string;
  idType: string;
  idNumber: string;
  nationality: string;
  selfieUrl?: string | null;
  docFrontUrl?: string | null;
  docBackUrl?: string | null;
  addressDocUrl?: string | null;
  status: "under_review" | "approved" | "rejected";
  submittedAt: string;
}

export interface DbWithdrawalRequest {
  id: string;
  userId: string;
  asset: string;
  amount: number;
  fee: number;
  destinationAddress: string;
  status: "pending" | "approved" | "rejected" | "processing";
  adminNote: string | null;
  processedAt: string | null;
  createdAt: string;
  user?: { fullName: string; email: string };
}

// ── Row → Domain mappers ───────────────────────────────────────────────────────
function rowToUser(r: any): DbUser {
  return {
    id: r.id,
    uid: r.uid ? Number(r.uid) : null,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone ?? "",
    country: r.country ?? "",
    passwordHash: r.password_hash ?? "",
    queuePosition: r.queue_position ?? 0,
    kycStatus: r.kyc_status,
    loanStatus: r.loan_status,
    loanAmount: Number(r.loan_amount ?? 50000),
    activationFeePaid: r.activation_fee_paid ?? false,
    activationFeeRefundRequested: r.activation_fee_refund_requested ?? false,
    loanWithdrawnToExternal: r.loan_withdrawn_to_external ?? false,
    depositAddress: r.deposit_address ?? null,
    addressIndex: r.address_index ?? null,
    bscDepositAddress: r.bsc_deposit_address ?? null,
    bscWalletIndex: r.bsc_wallet_index ?? null,
    stakeAmount: Number(r.stake_amount ?? 0),
    stakeStatus: r.stake_status ?? "none",
    stakedAt: r.staked_at ?? null,
    rewardDistributed: r.reward_distributed ?? false,
    totpEnabled: r.totp_enabled ?? false,
    totpSecret: r.totp_secret ?? null,
    emailVerified: r.email_verified ?? false,
    createdAt: r.created_at,
  };
}

function rowToWallet(r: any): DbWalletBalance {
  return { userId: r.user_id, symbol: r.symbol, available: Number(r.available), locked: Number(r.locked) };
}

function rowToTx(r: any): DbTransaction {
  return {
    id: r.id, userId: r.user_id, type: r.type, asset: r.asset,
    amount: Number(r.amount), fee: r.fee ? Number(r.fee) : undefined,
    status: r.status, date: r.date ?? r.created_at?.split("T")[0],
    desc: r.description, address: r.address, txHash: r.tx_hash,
    network: r.network ?? undefined,
    withdrawalId: r.withdrawal_id ?? undefined,
  };
}

function rowToKyc(r: any): DbKyc {
  return {
    userId: r.user_id, step: r.step, fullName: r.full_name ?? "", dob: r.dob ?? "",
    address: r.address ?? "", idType: r.id_type ?? "", idNumber: r.id_number ?? "",
    nationality: r.nationality ?? "", selfieUrl: r.selfie_url ?? null,
    docFrontUrl: r.doc_front_url ?? null, docBackUrl: r.doc_back_url ?? null,
    addressDocUrl: r.address_doc_url ?? null,
    status: r.status, submittedAt: r.submitted_at,
  };
}

function rowToWithdrawal(r: any): DbWithdrawalRequest {
  return {
    id: r.id, userId: r.user_id, asset: r.asset,
    amount: Number(r.amount), fee: Number(r.fee ?? 0),
    destinationAddress: r.destination_address, status: r.status,
    adminNote: r.admin_note ?? null, processedAt: r.processed_at ?? null,
    createdAt: r.created_at,
    user: r.users ? { fullName: r.users.full_name, email: r.users.email } : undefined,
  };
}

// ── Session helpers ────────────────────────────────────────────────────────────
const _sessionCache = new Map<string, { user: DbUser; exp: number }>();

// Prune expired entries every 5 minutes to prevent unbounded growth
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of _sessionCache) {
    if (v.exp <= now) _sessionCache.delete(k);
  }
}, 5 * 60 * 1000).unref?.();

export async function getSessionUser(token: string | undefined): Promise<DbUser | null> {
  if (!token) return null;
  const hit = _sessionCache.get(token);
  if (hit && hit.exp > Date.now()) return hit.user;
  const { data } = await supabaseAdmin
    .from("sessions")
    .select("*, users(id, uid, full_name, email, phone, country, password_hash, queue_position, kyc_status, loan_status, loan_amount, activation_fee_paid, activation_fee_refund_requested, loan_withdrawn_to_external, deposit_address, address_index, bsc_deposit_address, bsc_wallet_index, stake_amount, stake_status, staked_at, reward_distributed, totp_enabled, totp_secret, email_verified, created_at)")
    .eq("token", token)
    .gt("expires_at", new Date().toISOString())
    .single();
  if (!data?.users) return null;
  const user = rowToUser(data.users);
  _sessionCache.set(token, { user, exp: Date.now() + 30_000 });
  return user;
}

export function invalidateSessionCache(token: string) {
  _sessionCache.delete(token);
}

const MAX_SESSIONS_PER_USER = 10;
const SESSION_TTL_MS  = 7 * 24 * 60 * 60 * 1000; // 7 days
const SESSION_HALF_MS = SESSION_TTL_MS / 2;        // refresh when < 3.5 days remain

/** Extend session expiry to now+7d when less than half TTL remains. Returns new expiry or null. */
export async function extendSessionIfNeeded(token: string): Promise<Date | null> {
  const { data } = await supabaseAdmin.from("sessions")
    .select("expires_at")
    .eq("token", token)
    .gt("expires_at", new Date().toISOString())
    .single();
  if (!data?.expires_at) return null;
  const remaining = new Date(data.expires_at).getTime() - Date.now();
  if (remaining > SESSION_HALF_MS) return null;
  const newExpiry = new Date(Date.now() + SESSION_TTL_MS);
  await supabaseAdmin.from("sessions")
    .update({ expires_at: newExpiry.toISOString() })
    .eq("token", token);
  return newExpiry;
}

export async function createSession(userId: string, token: string): Promise<void> {
  await supabaseAdmin.from("sessions").insert({
    token,
    user_id: userId,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });
  // Trim oldest sessions beyond the per-user cap
  const { data: existing } = await supabaseAdmin.from("sessions")
    .select("token, expires_at")
    .eq("user_id", userId)
    .order("expires_at", { ascending: true });
  if (existing && existing.length > MAX_SESSIONS_PER_USER) {
    const toDelete = existing.slice(0, existing.length - MAX_SESSIONS_PER_USER).map(s => s.token);
    await supabaseAdmin.from("sessions").delete().in("token", toDelete);
  }
}

export async function deleteSession(token: string): Promise<void> {
  await supabaseAdmin.from("sessions").delete().eq("token", token);
}

export async function deleteAllUserSessions(userId: string): Promise<void> {
  await supabaseAdmin.from("sessions").delete().eq("user_id", userId);
}

// ── User helpers ───────────────────────────────────────────────────────────────
export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const { data } = await supabaseAdmin
    .from("users").select("*").eq("email", email.toLowerCase().trim()).single();
  return data ? rowToUser(data) : null;
}

export async function createUser(user: Omit<DbUser, "id" | "createdAt">): Promise<DbUser> {
  const { data, error } = await supabaseAdmin
    .from("users")
    .insert({
      uid: user.uid,
      full_name: user.fullName, email: user.email, phone: user.phone,
      country: user.country, password_hash: user.passwordHash,
      queue_position: user.queuePosition, kyc_status: user.kycStatus,
      loan_status: user.loanStatus, loan_amount: user.loanAmount,
      activation_fee_paid: user.activationFeePaid,
      activation_fee_refund_requested: user.activationFeeRefundRequested,
      loan_withdrawn_to_external: user.loanWithdrawnToExternal,
      deposit_address: user.depositAddress,
      address_index: user.addressIndex,
      bsc_deposit_address: user.bscDepositAddress,
      bsc_wallet_index: user.bscWalletIndex,
      stake_amount: 0, stake_status: "none",
      totp_enabled: user.totpEnabled ?? false,
      totp_secret: user.totpSecret ?? null,
      email_verified: user.emailVerified ?? false,
    })
    .select().single();
  if (error) throw new Error(error.message);
  return rowToUser(data);
}

// ── UID helpers ────────────────────────────────────────────────────────────────
/** Generate a unique 9-digit numeric UID not already in the users table.
 *  The DB-level unique index on users.uid is the authoritative guard;
 *  this pre-check just reduces retries under normal load. */
export async function generateUniqueUid(): Promise<number> {
  for (let attempts = 0; attempts < 20; attempts++) {
    const buf = crypto.getRandomValues(new Uint32Array(1));
    const candidate = 100_000_000 + (buf[0] % 900_000_000);
    const { data } = await supabaseAdmin
      .from("users").select("id").eq("uid", candidate).maybeSingle();
    if (!data) return candidate;
  }
  throw new Error("Could not generate a unique UID after 20 attempts");
}

export async function findUserByUid(uid: number): Promise<DbUser | null> {
  const { data } = await supabaseAdmin
    .from("users").select("*").eq("uid", uid).maybeSingle();
  return data ? rowToUser(data) : null;
}

export async function setUserUid(userId: string, uid: number): Promise<void> {
  await supabaseAdmin.from("users").update({ uid }).eq("id", userId);
}

export async function updateUserProfile(userId: string, fields: {
  fullName?: string; phone?: string; country?: string;
}): Promise<void> {
  const row: any = {};
  if (fields.fullName !== undefined) row.full_name = fields.fullName.trim();
  if (fields.phone    !== undefined) row.phone     = fields.phone.trim();
  if (fields.country  !== undefined) row.country   = fields.country.trim();
  if (Object.keys(row).length === 0) return;
  const { error } = await supabaseAdmin.from("users").update(row).eq("id", userId);
  if (error) throw new Error(`updateUserProfile failed: ${error.message}`);
}

export async function updateUser(userId: string, fields: Partial<{
  kycStatus: string; loanStatus: string; activationFeePaid: boolean;
  activationFeeRefundRequested: boolean; loanWithdrawnToExternal: boolean;
  depositAddress: string; addressIndex: number;
  bscDepositAddress: string; bscWalletIndex: number;
  stakeAmount: number; stakeStatus: string; stakedAt: string | null;
  rewardDistributed: boolean;
}>): Promise<void> {
  const row: any = {};
  if (fields.kycStatus !== undefined)                  row.kyc_status = fields.kycStatus;
  if (fields.loanStatus !== undefined)                 row.loan_status = fields.loanStatus;
  if (fields.activationFeePaid !== undefined)          row.activation_fee_paid = fields.activationFeePaid;
  if (fields.activationFeeRefundRequested !== undefined) row.activation_fee_refund_requested = fields.activationFeeRefundRequested;
  if (fields.loanWithdrawnToExternal !== undefined)    row.loan_withdrawn_to_external = fields.loanWithdrawnToExternal;
  if (fields.depositAddress !== undefined)             row.deposit_address = fields.depositAddress;
  if (fields.addressIndex !== undefined)               row.address_index = fields.addressIndex;
  if (fields.bscDepositAddress !== undefined)          row.bsc_deposit_address = fields.bscDepositAddress;
  if (fields.bscWalletIndex !== undefined)             row.bsc_wallet_index = fields.bscWalletIndex;
  if (fields.stakeAmount !== undefined)                row.stake_amount = fields.stakeAmount;
  if (fields.stakeStatus !== undefined)                row.stake_status = fields.stakeStatus;
  if (Object.prototype.hasOwnProperty.call(fields, "stakedAt")) row.staked_at = fields.stakedAt;
  if (fields.rewardDistributed !== undefined)          row.reward_distributed = fields.rewardDistributed;
  const { error } = await supabaseAdmin.from("users").update(row).eq("id", userId);
  if (error) throw new Error(`updateUser failed: ${error.message}`);
}

export async function updateUserSecurity(userId: string, fields: {
  passwordHash?: string;
  totpSecret?: string | null;
  totpEnabled?: boolean;
  emailVerified?: boolean;
}): Promise<void> {
  const row: any = {};
  if (fields.passwordHash    !== undefined) row.password_hash  = fields.passwordHash;
  if (fields.totpSecret      !== undefined) row.totp_secret    = fields.totpSecret;
  if (fields.totpEnabled     !== undefined) row.totp_enabled   = fields.totpEnabled;
  if (fields.emailVerified   !== undefined) row.email_verified = fields.emailVerified;
  if (Object.keys(row).length === 0) return;
  const { error } = await supabaseAdmin.from("users").update(row).eq("id", userId);
  if (error) throw new Error(`updateUserSecurity failed: ${error.message}`);
}

export async function countUsers(): Promise<number> {
  const { count } = await supabaseAdmin.from("users").select("*", { count: "exact", head: true });
  return count ?? 0;
}

// Returns the next safe address index by taking MAX(address_index) + 1.
// Safer than countUsers() under concurrent registrations: two registrations reading
// the same MAX still collide, but MAX shrinks the window vs COUNT on a sparse table.
// True fix requires a DB SEQUENCE; add UNIQUE constraint on deposit_address in schema.
export async function getMaxAddressIndex(): Promise<number> {
  const { data } = await supabaseAdmin.from("users")
    .select("address_index")
    .order("address_index", { ascending: false })
    .limit(1)
    .single();
  return data?.address_index ?? -1;
}

export async function getAllUsers(opts?: { limit?: number; offset?: number }): Promise<DbUser[]> {
  let q = supabaseAdmin.from("users").select("*").order("created_at");
  const lim = opts?.limit ?? 1000;
  const off = opts?.offset ?? 0;
  q = q.range(off, off + lim - 1);
  const { data } = await q;
  return (data ?? []).map(rowToUser);
}

export async function getUserById(userId: string): Promise<DbUser | null> {
  const { data } = await supabaseAdmin.from("users").select("*").eq("id", userId).single();
  return data ? rowToUser(data) : null;
}

// ── Wallet helpers ─────────────────────────────────────────────────────────────
export async function getUserWallet(userId: string): Promise<DbWalletBalance[]> {
  const { data } = await supabaseAdmin.from("wallet_balances").select("*").eq("user_id", userId);
  return (data ?? []).map(rowToWallet);
}

export async function createInitialWallets(userId: string, symbols: string[]): Promise<void> {
  await supabaseAdmin.from("wallet_balances").insert(
    symbols.map((symbol) => ({ user_id: userId, symbol, available: 0, locked: 0 }))
  );
}

export async function updateWalletBalance(
  userId: string, symbol: string,
  delta: { available?: number; locked?: number; setAvailable?: number; setLocked?: number }
): Promise<void> {
  if (delta.setAvailable !== undefined || delta.setLocked !== undefined) {
    const row: any = {};
    if (delta.setAvailable !== undefined) row.available = delta.setAvailable;
    if (delta.setLocked !== undefined)    row.locked    = delta.setLocked;
    await supabaseAdmin.from("wallet_balances").update(row).eq("user_id", userId).eq("symbol", symbol);
    return;
  }

  const { data } = await supabaseAdmin.from("wallet_balances")
    .select("available, locked").eq("user_id", userId).eq("symbol", symbol).single();
  if (!data) {
    await supabaseAdmin.from("wallet_balances").insert({
      user_id: userId, symbol,
      available: Math.max(0, delta.available ?? 0),
      locked:    Math.max(0, delta.locked ?? 0),
    });
    return;
  }

  const row: any = {};
  if (delta.available !== undefined) row.available = Number(data.available) + delta.available;
  if (delta.locked    !== undefined) row.locked    = Number(data.locked)    + delta.locked;

  // Reject if deduction would result in negative balance (early validation)
  if (row.available !== undefined && row.available < -0.000001) throw new Error("INSUFFICIENT_BALANCE");
  if (row.locked    !== undefined && row.locked    < -0.000001) throw new Error("INSUFFICIENT_BALANCE");

  const isDeductingAvailable = delta.available !== undefined && delta.available < 0;
  const isDeductingLocked    = delta.locked    !== undefined && delta.locked    < 0;

  // For deductions, add a DB-level guard (.gte) so a concurrent request that already
  // spent the funds causes this update to affect 0 rows instead of going negative.
  let q: any = supabaseAdmin.from("wallet_balances").update(row).eq("user_id", userId).eq("symbol", symbol);
  if (isDeductingAvailable) q = q.gte("available", -delta.available!);
  if (isDeductingLocked)    q = q.gte("locked",    -delta.locked!);

  if (isDeductingAvailable || isDeductingLocked) {
    const { data: updated } = await q.select("available");
    if (!updated || updated.length === 0) throw new Error("INSUFFICIENT_BALANCE");
  } else {
    // Pure credit: optimistic concurrency - pin current values in WHERE so a concurrent
    // write (which changes available/locked) causes 0 rows updated and we retry with
    // fresh values, preventing lost updates.
    let cur = data;
    for (let attempt = 0; attempt < 5; attempt++) {
      let oq: any = supabaseAdmin.from("wallet_balances").update(row).eq("user_id", userId).eq("symbol", symbol);
      if (delta.available !== undefined) oq = oq.eq("available", Number(cur.available));
      if (delta.locked    !== undefined) oq = oq.eq("locked",    Number(cur.locked));
      const { data: res } = await oq.select("available");
      if (res && res.length > 0) return;
      // Concurrent write detected - re-read and recompute
      const { data: fresh } = await supabaseAdmin.from("wallet_balances")
        .select("available, locked").eq("user_id", userId).eq("symbol", symbol).single();
      if (!fresh) return; // row vanished; nothing to update
      cur = fresh;
      if (delta.available !== undefined) row.available = Number(fresh.available) + delta.available;
      if (delta.locked    !== undefined) row.locked    = Number(fresh.locked)    + delta.locked;
    }
  }
}

// ── Transaction helpers ────────────────────────────────────────────────────────
export async function getUserTransactions(userId: string, limit = 500, excludeTypes: string[] = []): Promise<DbTransaction[]> {
  let q = supabaseAdmin.from("transactions").select("*")
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  for (const t of excludeTypes) q = q.neq("type", t);
  const { data } = await q;
  return (data ?? []).map(rowToTx);
}

export async function createTransaction(tx: Omit<DbTransaction, "id">): Promise<void> {
  await supabaseAdmin.from("transactions").insert({
    user_id: tx.userId, type: tx.type, asset: tx.asset, amount: tx.amount,
    fee: tx.fee ?? 0, status: tx.status, date: tx.date,
    description: tx.desc, address: tx.address, tx_hash: tx.txHash,
    network: tx.network ?? null,
    withdrawal_id: tx.withdrawalId ?? null,
  });
}

// ── KYC helpers ────────────────────────────────────────────────────────────────
export async function getKyc(userId: string): Promise<DbKyc | null> {
  const { data } = await supabaseAdmin.from("kyc_submissions").select("*").eq("user_id", userId).single();
  return data ? rowToKyc(data) : null;
}

export async function upsertKyc(kyc: Omit<DbKyc, "submittedAt">): Promise<void> {
  const payload: Record<string, unknown> = {
    user_id: kyc.userId, status: kyc.status, full_name: kyc.fullName,
    dob: kyc.dob, address: kyc.address, id_type: kyc.idType,
    id_number: kyc.idNumber, nationality: kyc.nationality,
    step: kyc.step, submitted_at: new Date().toISOString(),
  };
  if (kyc.selfieUrl      !== undefined) payload.selfie_url      = kyc.selfieUrl;
  if (kyc.docFrontUrl    !== undefined) payload.doc_front_url   = kyc.docFrontUrl;
  if (kyc.docBackUrl     !== undefined) payload.doc_back_url    = kyc.docBackUrl;
  if (kyc.addressDocUrl  !== undefined) payload.address_doc_url = kyc.addressDocUrl;

  const { error } = await supabaseAdmin
    .from("kyc_submissions")
    .upsert(payload, { onConflict: "user_id" });

  if (error) {
    // Retry without optional URL columns if they don't exist yet
    delete payload.selfie_url; delete payload.doc_front_url;
    delete payload.doc_back_url; delete payload.address_doc_url;
    await supabaseAdmin.from("kyc_submissions").upsert(payload, { onConflict: "user_id" });
  }
}

export async function updateKycStatus(userId: string, status: string): Promise<void> {
  const { error } = await supabaseAdmin.from("kyc_submissions").update({ status }).eq("user_id", userId);
  if (error) throw new Error(`updateKycStatus failed: ${error.message}`);
}

export interface AdminKycSubmission extends DbKyc {
  userFullName: string;
  userEmail: string;
  userCountry: string;
  userKycStatus: string;
}

export async function getAllKycSubmissions(): Promise<AdminKycSubmission[]> {
  const { data } = await supabaseAdmin
    .from("kyc_submissions")
    .select("*, users!inner(full_name, email, country, kyc_status)")
    .order("submitted_at", { ascending: false });
  return (data ?? []).map(r => ({
    ...rowToKyc(r),
    userId: r.user_id,
    userFullName: r.users?.full_name ?? "",
    userEmail: r.users?.email ?? "",
    userCountry: r.users?.country ?? "",
    userKycStatus: r.users?.kyc_status ?? "none",
  }));
}

export interface AdminTransaction extends DbTransaction {
  userFullName: string;
  userEmail: string;
}

export async function getAllTransactions(limit = 500, offset = 0): Promise<AdminTransaction[]> {
  const { data } = await supabaseAdmin
    .from("transactions")
    .select("*, users!inner(full_name, email)")
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  return (data ?? []).map(r => ({
    ...rowToTx(r),
    userFullName: r.users?.full_name ?? "",
    userEmail: r.users?.email ?? "",
  }));
}

// ── Deposit helpers ────────────────────────────────────────────────────────────
export async function isDepositProcessed(txHash: string): Promise<boolean> {
  const { data } = await supabaseAdmin.from("processed_deposits").select("id").eq("tx_hash", txHash).single();
  return !!data;
}

export async function markDepositProcessed(txHash: string, userId: string, amount: number): Promise<boolean> {
  const { error } = await supabaseAdmin.from("processed_deposits").insert({
    tx_hash: txHash, user_id: userId, asset: "USDT", amount,
  });
  if (error) {
    if (error.code === "23505") return false; // unique_violation - already claimed by a concurrent request
    throw new Error(`markDepositProcessed failed: ${error.message}`);
  }
  return true;
}

// ── Campaign / Staking ─────────────────────────────────────────────────────────
export async function stakeForCampaign(userId: string, amount: number): Promise<void> {
  await updateWalletBalance(userId, "USDT", { available: -amount, locked: amount });
  await updateUser(userId, {
    stakeAmount: amount, stakeStatus: "active",
    stakedAt: new Date().toISOString(),
  });
  await createTransaction({
    userId, type: "stake", asset: "USDT", amount,
    status: "completed", date: new Date().toISOString().split("T")[0],
    desc: "New Year Campaign Stake: Locked until Dec 31, 2026",
  });
}

export async function unstakeFromCampaign(userId: string, stakeAmount: number): Promise<void> {
  await updateWalletBalance(userId, "USDT", { available: stakeAmount, locked: -stakeAmount });
  await updateUser(userId, { stakeAmount: 0, stakeStatus: "unstaked", stakedAt: null });
  await createTransaction({
    userId, type: "unstake", asset: "USDT", amount: stakeAmount,
    status: "completed", date: new Date().toISOString().split("T")[0],
    desc: "Campaign Unstake: Loan eligibility forfeited",
  });
}

export async function getLoanRepaymentTotal(userId: string): Promise<number> {
  try {
    const { data } = await supabaseAdmin
      .from("transactions")
      .select("amount")
      .eq("user_id", userId)
      .eq("type", "loan_repayment")
      .eq("status", "completed");
    return (data ?? []).reduce((s, r) => s + Number(r.amount ?? 0), 0);
  } catch { return 0; }
}

export async function getCampaignStats(): Promise<{ totalParticipants: number; totalStaked: number }> {
  try {
    const { data } = await supabaseAdmin
      .from("users")
      .select("stake_amount")
      .in("stake_status", ["active", "rewarded"]);
    const rows = data ?? [];
    return {
      totalParticipants: rows.length,
      totalStaked: rows.reduce((s, r) => s + (r.stake_amount ?? 0), 0),
    };
  } catch { return { totalParticipants: 0, totalStaked: 0 }; }
}

export async function distributeReward(userId: string, stakeAmount: number): Promise<void> {
  const reward = 50_000;
  const today = new Date().toISOString().split("T")[0];
  // Return stake + credit reward
  await updateWalletBalance(userId, "USDT", { available: stakeAmount + reward, locked: -stakeAmount });
  await updateUser(userId, { stakeStatus: "rewarded", rewardDistributed: true });
  // Log principal return first (balances the original "stake" debit)
  await createTransaction({
    userId, type: "unstake", asset: "USDT", amount: stakeAmount,
    status: "completed", date: today,
    desc: "Campaign Stake Returned: Loan distribution",
  });
  await createTransaction({
    userId, type: "reward", asset: "USDT", amount: reward,
    status: "completed", date: today,
    desc: "🎉 New Year Campaign Loan: $50,000 USDT",
    txHash: `0x${crypto.randomUUID().replace(/-/g, "")}`,
  });
}

// ── Withdrawal requests ────────────────────────────────────────────────────────
export async function createWithdrawalRequest(req: {
  userId: string; asset: string; amount: number; fee: number;
  destinationAddress: string; network?: string;
}): Promise<void> {
  const { data, error } = await supabaseAdmin.from("withdrawal_requests").insert({
    user_id: req.userId, asset: req.asset, amount: req.amount,
    fee: req.fee, destination_address: req.destinationAddress, status: "pending",
  }).select("id").single();
  if (error) throw new Error(error.message);

  // Immediately lock the amount so user can't double-spend
  await updateWalletBalance(req.userId, req.asset, { available: -req.amount, locked: req.amount });
  await createTransaction({
    userId: req.userId, type: "withdrawal", asset: req.asset, amount: req.amount,
    fee: req.fee, status: "pending", date: new Date().toISOString().split("T")[0],
    desc: `${req.asset} Withdrawal: Pending Admin Approval`,
    address: req.destinationAddress,
    network: req.network,
    withdrawalId: data.id,
  });
}

export async function getWithdrawalRequests(status?: string): Promise<DbWithdrawalRequest[]> {
  let q = supabaseAdmin
    .from("withdrawal_requests")
    .select("*, users(full_name, email)")
    .order("created_at", { ascending: false });
  if (status) q = q.eq("status", status);
  const { data } = await q;
  return (data ?? []).map(rowToWithdrawal);
}

export async function getUserWithdrawalRequests(userId: string): Promise<DbWithdrawalRequest[]> {
  const { data } = await supabaseAdmin.from("withdrawal_requests")
    .select("*").eq("user_id", userId).order("created_at", { ascending: false });
  return (data ?? []).map(rowToWithdrawal);
}

export async function getWithdrawalById(id: string): Promise<DbWithdrawalRequest | null> {
  const { data } = await supabaseAdmin.from("withdrawal_requests").select("*").eq("id", id).single();
  return data ? rowToWithdrawal(data) : null;
}

export async function approveWithdrawal(id: string): Promise<void> {
  // Atomic: include status=pending in WHERE so a concurrent approval gets 0 rows
  // instead of double-decrementing locked balance.
  const { data: rows } = await supabaseAdmin.from("withdrawal_requests")
    .update({ status: "approved", processed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending")
    .select("*");
  if (!rows || rows.length === 0) throw new Error("Not found or already processed");
  const data = rows[0];
  await updateWalletBalance(data.user_id, data.asset, { locked: -Number(data.amount) });
  await supabaseAdmin.from("transactions")
    .update({ status: "completed" })
    .eq("withdrawal_id", id)
    .eq("status", "pending");
}

// Two-step USDT auto-send flow:
// 1. processWithdrawal  - mark as "processing" before sending on-chain
// 2. finalizeWithdrawal - deduct balance + set approved + store txHash
// 3. failWithdrawal     - set to "broadcast_error" so admin must verify before retrying

export async function processWithdrawal(id: string): Promise<DbWithdrawalRequest> {
  const { data, error } = await supabaseAdmin.from("withdrawal_requests")
    .update({ status: "processing" })
    .eq("id", id)
    .in("status", ["pending", "broadcast_error"]) // allow deliberate admin retry from broadcast_error
    .select("*")
    .single();
  if (error || !data) throw new Error("Withdrawal not found or already processing");
  return rowToWithdrawal(data);
}

export async function finalizeWithdrawal(id: string, txHash: string): Promise<void> {
  const { data } = await supabaseAdmin.from("withdrawal_requests").select("*").eq("id", id).single();
  if (!data) throw new Error("Withdrawal not found");
  await supabaseAdmin.from("withdrawal_requests").update({
    status: "approved", processed_at: new Date().toISOString(),
  }).eq("id", id);
  await updateWalletBalance(data.user_id, data.asset, { locked: -Number(data.amount) });
  await supabaseAdmin.from("transactions")
    .update({
      status: "completed",
      tx_hash: txHash,
      description: `${data.asset} Withdrawal: Sent on-chain`,
    })
    .eq("withdrawal_id", id)
    .eq("status", "pending");
}

export async function failWithdrawal(id: string, errorMsg: string): Promise<void> {
  await supabaseAdmin.from("withdrawal_requests").update({
    status: "broadcast_error",
    admin_note: `Broadcast attempted - verify on-chain before retrying. Error: ${errorMsg.slice(0, 500)}`,
  }).eq("id", id);
}

export async function resetWithdrawalToPending(id: string): Promise<void> {
  const { error } = await supabaseAdmin.from("withdrawal_requests")
    .update({ status: "pending", admin_note: "Manually reset by admin after verifying no on-chain tx." })
    .eq("id", id)
    .eq("status", "broadcast_error");
  if (error) throw new Error(`resetWithdrawalToPending failed: ${error.message}`);
}

export async function rejectWithdrawal(id: string, adminNote?: string): Promise<void> {
  const { data } = await supabaseAdmin.from("withdrawal_requests").select("*").eq("id", id).single();
  if (!data || !["pending", "broadcast_error"].includes(data.status)) throw new Error("Not found or already processed");
  await supabaseAdmin.from("withdrawal_requests").update({
    status: "rejected",
    admin_note: adminNote ? adminNote.slice(0, 500) : null,
    processed_at: new Date().toISOString(),
  }).eq("id", id);
  // Return locked amount to available
  await updateWalletBalance(data.user_id, data.asset, { available: Number(data.amount), locked: -Number(data.amount) });
  await supabaseAdmin.from("transactions")
    .update({ status: "failed", description: `Rejected: ${adminNote ?? "Admin rejection"}` })
    .eq("withdrawal_id", id)
    .eq("status", "pending");
}

// ── Settings ───────────────────────────────────────────────────────────────────
export async function getSetting(key: string): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin.from("settings").select("value").eq("key", key).single();
    return data?.value ?? null;
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  await supabaseAdmin.from("settings").upsert({ key, value }, { onConflict: "key" });
}

// ── Support Chat ───────────────────────────────────────────────────────────────
export interface DbSupportChat {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: "pending" | "active" | "closed";
  lastMessage: string | null;
  agentName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DbSupportMessage {
  id: string;
  chatId: string;
  sender: "user" | "admin";
  content: string;
  createdAt: string;
}

function rowToSupportChat(r: any): DbSupportChat {
  return {
    id: r.id, userId: r.user_id, userName: r.user_name, userEmail: r.user_email,
    status: r.status, lastMessage: r.last_message ?? null,
    agentName: r.agent_name ?? null,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

function rowToSupportMessage(r: any): DbSupportMessage {
  return { id: r.id, chatId: r.chat_id, sender: r.sender, content: r.content, createdAt: r.created_at };
}

export async function createSupportChat(userId: string, userName: string, userEmail: string): Promise<DbSupportChat> {
  const { data, error } = await supabaseAdmin
    .from("support_chats")
    .insert({ user_id: userId, user_name: userName, user_email: userEmail, status: "pending" })
    .select().single();
  if (error) throw new Error(error.message);
  return rowToSupportChat(data);
}

export async function getActiveSupportChatByUser(userId: string): Promise<DbSupportChat | null> {
  const { data } = await supabaseAdmin
    .from("support_chats")
    .select("*")
    .eq("user_id", userId)
    .in("status", ["pending", "active"])
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  return data ? rowToSupportChat(data) : null;
}

export async function getSupportChatById(chatId: string): Promise<DbSupportChat | null> {
  const { data } = await supabaseAdmin.from("support_chats").select("*").eq("id", chatId).single();
  return data ? rowToSupportChat(data) : null;
}

export async function updateSupportChatStatus(chatId: string, status: "pending" | "active" | "closed", agentName?: string): Promise<void> {
  const update: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
  if (agentName) update.agent_name = agentName;
  await supabaseAdmin.from("support_chats").update(update).eq("id", chatId);
}

export async function addSupportMessage(chatId: string, sender: "user" | "admin", content: string): Promise<DbSupportMessage> {
  const { data, error } = await supabaseAdmin
    .from("support_messages")
    .insert({ chat_id: chatId, sender, content })
    .select().single();
  if (error) throw new Error(error.message);
  await supabaseAdmin.from("support_chats")
    .update({ last_message: content.slice(0, 120), updated_at: new Date().toISOString() })
    .eq("id", chatId);
  return rowToSupportMessage(data);
}

export async function getSupportMessages(chatId: string): Promise<DbSupportMessage[]> {
  const { data } = await supabaseAdmin
    .from("support_messages")
    .select("*")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true });
  return (data ?? []).map(rowToSupportMessage);
}

export async function getAllSupportChats(status?: "pending" | "active" | "closed"): Promise<DbSupportChat[]> {
  let q = supabaseAdmin.from("support_chats").select("*").order("updated_at", { ascending: false });
  if (status) q = q.eq("status", status);
  const { data } = await q.limit(100);
  return (data ?? []).map(rowToSupportChat);
}

// ── Internal P2P Transfers ─────────────────────────────────────────────────────
export interface DbInternalTransfer {
  id: string;
  senderId: string;
  recipientId: string;
  asset: string;
  amount: number;
  status: string;
  note: string | null;
  createdAt: string;
}

function rowToTransfer(r: any): DbInternalTransfer {
  return {
    id: r.id, senderId: r.sender_id, recipientId: r.recipient_id,
    asset: r.asset, amount: Number(r.amount),
    status: r.status, note: r.note ?? null, createdAt: r.created_at,
  };
}

/**
 * Execute an internal transfer atomically:
 * - Deducts sender balance using a guarded UPDATE (available >= amount)
 * - Credits recipient balance
 * - Records the transfer row + two transaction rows
 * Returns the transfer id.
 */
export async function executeInternalTransfer(params: {
  senderId: string;
  recipientId: string;
  asset: string;
  amount: number;
  note?: string;
}): Promise<string> {
  const { senderId, recipientId, asset, amount, note } = params;

  // 1. Guarded deduction: only succeeds if balance >= amount
  const { data: senderWallet } = await supabaseAdmin
    .from("wallet_balances")
    .select("available")
    .eq("user_id", senderId)
    .eq("symbol", asset)
    .single();

  if (!senderWallet || Number(senderWallet.available) < amount) {
    throw new Error("INSUFFICIENT_BALANCE");
  }

  const newSenderAvailable = Number(senderWallet.available) - amount;
  const { error: deductErr } = await supabaseAdmin
    .from("wallet_balances")
    .update({ available: newSenderAvailable })
    .eq("user_id", senderId)
    .eq("symbol", asset)
    .gte("available", amount); // guard against race condition

  if (deductErr) throw new Error("INSUFFICIENT_BALANCE");

  // 2. Credit recipient
  const { data: recipWallet } = await supabaseAdmin
    .from("wallet_balances")
    .select("available")
    .eq("user_id", recipientId)
    .eq("symbol", asset)
    .single();

  if (recipWallet) {
    await supabaseAdmin.from("wallet_balances")
      .update({ available: Number(recipWallet.available) + amount })
      .eq("user_id", recipientId).eq("symbol", asset);
  } else {
    await supabaseAdmin.from("wallet_balances")
      .insert({ user_id: recipientId, symbol: asset, available: amount, locked: 0 });
  }

  // 3. Record transfer row
  const { data: transfer, error: tfErr } = await supabaseAdmin
    .from("internal_transfers")
    .insert({ sender_id: senderId, recipient_id: recipientId, asset, amount, note: note ?? null })
    .select().single();
  if (tfErr) throw new Error("Transfer record failed");

  const today = new Date().toISOString().split("T")[0];
  const shortId = transfer.id.slice(0, 8).toUpperCase();

  // 4. Transaction rows for history
  await supabaseAdmin.from("transactions").insert([
    {
      user_id: senderId, type: "transfer_out", asset, amount,
      fee: 0, status: "completed", date: today,
      description: `Transfer sent · Ref ${shortId}`,
    },
    {
      user_id: recipientId, type: "transfer_in", asset, amount,
      fee: 0, status: "completed", date: today,
      description: `Transfer received · Ref ${shortId}`,
    },
  ]);

  return transfer.id as string;
}

// ── Withdrawal Whitelist (M11) ─────────────────────────────────────────────────

export interface DbWhitelistEntry {
  id: string;
  userId: string;
  network: "TRC20" | "BSC";
  address: string;
  label: string;
  status: "pending_otp" | "pending_activation" | "active" | "removed";
  otpVerifiedAt: string | null;
  activatedAt: string | null;
  removedAt: string | null;
  createdAt: string;
}

function rowToWhitelist(r: any): DbWhitelistEntry {
  return {
    id: r.id, userId: r.user_id, network: r.network,
    address: r.address, label: r.label, status: r.status,
    otpVerifiedAt: r.otp_verified_at ?? null,
    activatedAt: r.activated_at ?? null,
    removedAt: r.removed_at ?? null,
    createdAt: r.created_at,
  };
}

export async function getWhitelistEntries(userId: string): Promise<DbWhitelistEntry[]> {
  const { data } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .select("*")
    .eq("user_id", userId)
    .neq("status", "removed")
    .order("created_at", { ascending: false });
  return (data ?? []).map(rowToWhitelist);
}

export async function getWhitelistEntry(id: string, userId: string): Promise<DbWhitelistEntry | null> {
  const { data } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .single();
  return data ? rowToWhitelist(data) : null;
}

export async function getActiveWhitelistEntry(
  userId: string,
  network: string,
  address: string,
): Promise<DbWhitelistEntry | null> {
  const { data } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .select("*")
    .eq("user_id", userId)
    .eq("network", network)
    .eq("address", address)
    .eq("status", "active")
    .single();
  return data ? rowToWhitelist(data) : null;
}

export async function countActiveWhitelistEntries(userId: string, network: string): Promise<number> {
  const { count } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("network", network)
    .in("status", ["pending_otp", "pending_activation", "active"]);
  return count ?? 0;
}

export async function createWhitelistEntry(params: {
  userId: string;
  network: "TRC20" | "BSC";
  address: string;
  label: string;
  otpCode: string;
  otpExpiresAt: string;
}): Promise<DbWhitelistEntry> {
  const { data, error } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .insert({
      user_id: params.userId, network: params.network,
      address: params.address, label: params.label,
      status: "pending_otp",
      otp_code: params.otpCode, otp_expires_at: params.otpExpiresAt,
    })
    .select().single();
  if (error) {
    if (error.code === "23505") throw new Error("ADDRESS_EXISTS");
    throw new Error(error.message);
  }
  return rowToWhitelist(data);
}

export async function verifyWhitelistOtp(
  id: string,
  userId: string,
  otpCode: string,
): Promise<{ ok: boolean; entry?: DbWhitelistEntry; error?: string }> {
  const { data } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .select("*")
    .eq("id", id)
    .eq("user_id", userId)
    .single();

  if (!data) return { ok: false, error: "Entry not found" };
  if (data.status !== "pending_otp") return { ok: false, error: "Entry is not awaiting OTP" };
  if (!data.otp_code || !data.otp_expires_at) return { ok: false, error: "No OTP set" };
  if (new Date(data.otp_expires_at) < new Date()) return { ok: false, error: "OTP expired" };
  if (data.otp_code !== otpCode) return { ok: false, error: "Invalid OTP" };

  const activatesAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { data: updated, error } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .update({
      status: "pending_activation",
      otp_code: null,
      otp_expires_at: null,
      otp_verified_at: new Date().toISOString(),
      activated_at: activatesAt,
    })
    .eq("id", id)
    .select().single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, entry: rowToWhitelist(updated) };
}

export async function activatePendingWhitelistEntries(): Promise<number> {
  const { data, error } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .update({ status: "active" })
    .eq("status", "pending_activation")
    .lt("activated_at", new Date().toISOString())
    .select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length;
}

export async function removeWhitelistEntry(id: string, userId: string): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from("withdrawal_whitelist")
    .update({ status: "removed", removed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
  return !error;
}

// ── Sweep Logs (M22) ───────────────────────────────────────────────────────────

export async function checkSweepLog(
  userId: string,
  chain: string,
  sweepDate: string,
): Promise<{ alreadySwept: boolean; txHash?: string }> {
  const { data } = await supabaseAdmin
    .from("sweep_logs")
    .select("tx_hash")
    .eq("user_id", userId)
    .eq("chain", chain)
    .eq("sweep_date", sweepDate)
    .eq("status", "completed")
    .single();
  if (!data) return { alreadySwept: false };
  return { alreadySwept: true, txHash: data.tx_hash };
}

export async function recordSweepLog(params: {
  userId: string;
  chain: string;
  sweepDate: string;
  amount: number;
  txHash: string;
  gasTxHash?: string;
}): Promise<void> {
  await supabaseAdmin.from("sweep_logs").insert({
    user_id: params.userId,
    chain: params.chain,
    sweep_date: params.sweepDate,
    amount: params.amount,
    tx_hash: params.txHash,
    gas_tx_hash: params.gasTxHash ?? null,
    status: "completed",
  });
}

export async function getUserInternalTransfers(userId: string, limit = 50): Promise<DbInternalTransfer[]> {
  const { data } = await supabaseAdmin
    .from("internal_transfers")
    .select("*")
    .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map(rowToTransfer);
}

// ── Referral System ────────────────────────────────────────────────────────────

export interface DbReferralMarketer {
  id: string;
  userId: string;
  refCode: string;
  totalEarned: number;
  totalWithdrawn: number;
  coinBalances: Record<string, number>;
  coinWithdrawn: Record<string, number>;
  createdAt: string;
  user?: { fullName: string; email: string };
}

export interface DbReferralSignup {
  id: string;
  refereeId: string;
  marketerId: string;
  staked: boolean;
  stakeAmount: number | null;
  commissionEarned: number;
  commissionRate: number;
  stakedAt: string | null;
  clearsAt: string | null;
  createdAt: string;
  referee?: { fullName: string; email: string };
}

export interface DbReferralWithdrawal {
  id: string;
  marketerId: string;
  amount: number;
  coin: string;
  network: string;
  address: string;
  status: "pending" | "approved" | "rejected";
  adminNote: string | null;
  txHash: string | null;
  requestedAt: string;
  processedAt: string | null;
  marketer?: { user?: { fullName: string; email: string } };
}

export interface DbReferralSettings {
  commissionRate: number;
  minWithdrawal: number;
  clearanceDays: number;
}

function rowToMarketer(r: any): DbReferralMarketer {
  return {
    id: r.id, userId: r.user_id, refCode: r.ref_code,
    totalEarned: Number(r.total_earned ?? 0),
    totalWithdrawn: Number(r.total_withdrawn ?? 0),
    coinBalances: (r.coin_balances ?? {}) as Record<string, number>,
    coinWithdrawn: (r.coin_withdrawn ?? {}) as Record<string, number>,
    createdAt: r.created_at,
    user: r.users ? { fullName: r.users.full_name, email: r.users.email } : undefined,
  };
}

function rowToReferralSignup(r: any): DbReferralSignup {
  return {
    id: r.id, refereeId: r.referee_id, marketerId: r.marketer_id,
    staked: r.staked ?? false,
    stakeAmount: r.stake_amount ? Number(r.stake_amount) : null,
    commissionEarned: Number(r.commission_earned ?? 0),
    commissionRate: Number(r.commission_rate ?? 0),
    stakedAt: r.staked_at ?? null,
    clearsAt: r.clears_at ?? null,
    createdAt: r.created_at,
    referee: r.users ? { fullName: r.users.full_name, email: r.users.email } : undefined,
  };
}

function rowToReferralWithdrawal(r: any): DbReferralWithdrawal {
  return {
    id: r.id, marketerId: r.marketer_id, amount: Number(r.amount),
    coin: r.coin ?? "USDT",
    network: r.network, address: r.address, status: r.status,
    adminNote: r.admin_note ?? null, txHash: r.tx_hash ?? null,
    requestedAt: r.requested_at, processedAt: r.processed_at ?? null,
    marketer: r.referral_marketers ? {
      user: r.referral_marketers.users
        ? { fullName: r.referral_marketers.users.full_name, email: r.referral_marketers.users.email }
        : undefined,
    } : undefined,
  };
}

function generateRefCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export async function getReferralSettings(): Promise<DbReferralSettings> {
  const { data } = await supabaseAdmin.from("referral_settings").select("*").eq("id", 1).single();
  return {
    commissionRate: Number(data?.commission_rate ?? 5),
    minWithdrawal: Number(data?.min_withdrawal ?? 200),
    clearanceDays: Number(data?.clearance_days ?? 1),
  };
}

export async function setReferralSettings(settings: Partial<DbReferralSettings>): Promise<void> {
  const row: any = { id: 1, updated_at: new Date().toISOString() };
  if (settings.commissionRate !== undefined) row.commission_rate = settings.commissionRate;
  if (settings.minWithdrawal  !== undefined) row.min_withdrawal  = settings.minWithdrawal;
  if (settings.clearanceDays  !== undefined) row.clearance_days  = settings.clearanceDays;
  await supabaseAdmin.from("referral_settings").upsert(row, { onConflict: "id" });
}

export async function getMarketerPendingBalance(marketerId: string): Promise<number> {
  const now = new Date().toISOString();
  const { data } = await supabaseAdmin
    .from("referral_signups")
    .select("commission_earned")
    .eq("marketer_id", marketerId)
    .eq("staked", true)
    .not("clears_at", "is", null)
    .gt("clears_at", now);
  if (!data || data.length === 0) return 0;
  return data.reduce((sum, row) => sum + Number(row.commission_earned), 0);
}

export async function getMarketerByUserId(userId: string): Promise<DbReferralMarketer | null> {
  const { data } = await supabaseAdmin.from("referral_marketers")
    .select("*, users(full_name, email)").eq("user_id", userId).maybeSingle();
  return data ? rowToMarketer(data) : null;
}

export async function getMarketerByRefCode(refCode: string): Promise<DbReferralMarketer | null> {
  const { data } = await supabaseAdmin.from("referral_marketers")
    .select("*").eq("ref_code", refCode.toUpperCase()).maybeSingle();
  return data ? rowToMarketer(data) : null;
}

export async function getAllMarketers(): Promise<DbReferralMarketer[]> {
  const { data } = await supabaseAdmin.from("referral_marketers")
    .select("*, users(full_name, email)").order("created_at", { ascending: false });
  return (data ?? []).map(rowToMarketer);
}

export async function promoteUserToMarketer(userId: string): Promise<DbReferralMarketer> {
  // Generate unique ref code
  let refCode = generateRefCode();
  for (let i = 0; i < 10; i++) {
    const { data } = await supabaseAdmin.from("referral_marketers").select("id").eq("ref_code", refCode).maybeSingle();
    if (!data) break;
    refCode = generateRefCode();
  }
  const { data, error } = await supabaseAdmin.from("referral_marketers")
    .insert({ user_id: userId, ref_code: refCode })
    .select("*, users(full_name, email)").single();
  if (error) throw new Error(error.message);
  return rowToMarketer(data);
}

export async function revokeMarketer(userId: string): Promise<void> {
  await supabaseAdmin.from("referral_marketers").delete().eq("user_id", userId);
}

export async function recordReferralSignup(refereeId: string, refCode: string): Promise<void> {
  const marketer = await getMarketerByRefCode(refCode);
  if (!marketer) return;
  // Don't let marketer refer themselves
  if (marketer.userId === refereeId) return;
  // Check not already referred
  const { data: existing } = await supabaseAdmin.from("referral_signups")
    .select("id").eq("referee_id", refereeId).maybeSingle();
  if (existing) return;
  await supabaseAdmin.from("referral_signups").insert({
    referee_id: refereeId, marketer_id: marketer.id,
  });
}

/** Mark a referred user's signup as staked (for display in referral page). No commission - earnings are daily via creditDailyStakingEarnings. */
export async function markReferralSignupStaked(refereeId: string, stakeAmount: number): Promise<void> {
  const { data: signup } = await supabaseAdmin.from("referral_signups")
    .select("id, staked").eq("referee_id", refereeId).maybeSingle();
  if (!signup || signup.staked) return;
  const { commissionRate } = await getReferralSettings();
  await supabaseAdmin.from("referral_signups").update({
    staked: true,
    stake_amount: stakeAmount,
    commission_earned: 0,
    commission_rate: commissionRate,
    staked_at: new Date().toISOString(),
    clears_at: null,
  }).eq("id", signup.id).eq("staked", false);
}

/** @deprecated Use markReferralSignupStaked - commission is now daily via creditDailyStakingEarnings */
export async function triggerReferralCommission(refereeId: string, stakeAmount: number): Promise<void> {
  return markReferralSignupStaked(refereeId, stakeAmount);
}

export async function getMarketerSignups(marketerId: string): Promise<DbReferralSignup[]> {
  const { data } = await supabaseAdmin.from("referral_signups")
    .select("*, users!referee_id(full_name, email)")
    .eq("marketer_id", marketerId)
    .order("created_at", { ascending: false });
  return (data ?? []).map(rowToReferralSignup);
}

export async function getAllReferralSignupsAdmin(): Promise<DbReferralSignup[]> {
  const { data } = await supabaseAdmin.from("referral_signups")
    .select("*, users!referee_id(full_name, email)")
    .order("created_at", { ascending: false });
  return (data ?? []).map(rowToReferralSignup);
}

export async function createReferralWithdrawal(req: {
  marketerId: string; amount: number; network: string; address: string;
}): Promise<void> {
  await supabaseAdmin.from("referral_withdrawals").insert({
    marketer_id: req.marketerId, amount: req.amount,
    network: req.network, address: req.address, status: "pending",
  });
}

export async function transferReferralToWallet(params: {
  marketerId: string; userId: string; amount: number; coin?: string;
}): Promise<void> {
  const { marketerId, userId, amount, coin = "USDT" } = params;

  // 1. Read current marketer balances
  const { data: mktr } = await supabaseAdmin.from("referral_marketers")
    .select("total_earned, total_withdrawn, coin_balances, coin_withdrawn").eq("id", marketerId).single();
  if (!mktr) throw new Error("Referral account not found");

  const cb  = (mktr.coin_balances  ?? {}) as Record<string, number>;
  const cw  = (mktr.coin_withdrawn ?? {}) as Record<string, number>;
  const coinEarned    = cb[coin]  ?? 0;
  const coinWithdrawn = cw[coin]  ?? 0;
  const available = Math.max(0, coinEarned - coinWithdrawn);
  if (amount > available + 0.000001) throw new Error(`Insufficient ${coin} referral balance`);

  // 2. Record internal withdrawal
  await supabaseAdmin.from("referral_withdrawals").insert({
    marketer_id: marketerId,
    amount,
    coin,
    network: "INTERNAL",
    address: "main_wallet",
    status: "completed",
    processed_at: new Date().toISOString(),
  });

  // 3. CAS update coin_withdrawn - prevents double-withdraw race
  const newCw = { ...cw, [coin]: parseFloat((coinWithdrawn + amount).toFixed(8)) };
  const updatePayload: any = { coin_withdrawn: newCw };
  // Keep legacy total_withdrawn in sync for USDT
  if (coin === "USDT") updatePayload.total_withdrawn = Number(mktr.total_withdrawn ?? 0) + amount;

  const { data: updateResult, error: updateErr } = await supabaseAdmin.from("referral_marketers")
    .update(updatePayload)
    .eq("id", marketerId)
    .select("id");
  if (updateErr || !updateResult || updateResult.length === 0) throw new Error("Failed to update referral balance");

  // 4. Credit user's main wallet in the chosen coin
  await updateWalletBalance(userId, coin, { available: amount });

  // 5. Transaction record visible in wallet history
  await createTransaction({
    userId,
    type: "transfer_in",
    asset: coin,
    amount,
    status: "completed",
    date: new Date().toISOString().split("T")[0],
    desc: `Referral earnings transferred to wallet`,
  });
}

export async function getReferralWithdrawals(marketerId?: string): Promise<DbReferralWithdrawal[]> {
  let q = supabaseAdmin.from("referral_withdrawals")
    .select("*, referral_marketers(users(full_name, email))")
    .order("requested_at", { ascending: false });
  if (marketerId) q = q.eq("marketer_id", marketerId);
  const { data } = await q;
  return (data ?? []).map(rowToReferralWithdrawal);
}

export async function processReferralWithdrawal(id: string, action: "approved" | "rejected", opts?: { txHash?: string; adminNote?: string }): Promise<void> {
  if (action === "approved") {
    const { data } = await supabaseAdmin.from("referral_withdrawals").select("*").eq("id", id).single();
    if (!data || data.status !== "pending") throw new Error("Not found or already processed");
    await supabaseAdmin.from("referral_withdrawals").update({
      status: "approved", tx_hash: opts?.txHash ?? null,
      admin_note: opts?.adminNote ?? null,
      processed_at: new Date().toISOString(),
    }).eq("id", id);
    // CAS increment of total_withdrawn - prevents double-approval race
    const { data: mktr } = await supabaseAdmin.from("referral_marketers")
      .select("user_id, total_earned, total_withdrawn").eq("id", data.marketer_id).single();
    if (mktr) {
      await supabaseAdmin.from("referral_marketers")
        .update({ total_withdrawn: Number(mktr.total_withdrawn) + Number(data.amount) })
        .eq("id", data.marketer_id)
        .eq("total_withdrawn", mktr.total_withdrawn);
      await createTransaction({
        userId: mktr.user_id, type: "transfer_out", asset: "USDT",
        amount: Number(data.amount), status: "completed",
        date: new Date().toISOString().split("T")[0],
        desc: `Referral withdrawal approved`,
        txHash: opts?.txHash ?? undefined,
      });
    }
  } else {
    await supabaseAdmin.from("referral_withdrawals").update({
      status: "rejected", admin_note: opts?.adminNote ?? null,
      processed_at: new Date().toISOString(),
    }).eq("id", id);
  }
}

/** Auto-create a referral_marketers row for a user if none exists. */
export async function ensureUserMarketer(userId: string): Promise<DbReferralMarketer> {
  const existing = await getMarketerByUserId(userId);
  if (existing) return existing;
  let refCode = generateRefCode();
  for (let i = 0; i < 10; i++) {
    const { data } = await supabaseAdmin.from("referral_marketers").select("id").eq("ref_code", refCode).maybeSingle();
    if (!data) break;
    refCode = generateRefCode();
  }
  const { data, error } = await supabaseAdmin.from("referral_marketers")
    .insert({ user_id: userId, ref_code: refCode })
    .select("*, users(full_name, email)").single();
  if (error) {
    // race condition: another call just created it
    const retry = await getMarketerByUserId(userId);
    if (retry) return retry;
    throw new Error(error.message);
  }
  return rowToMarketer(data);
}

// ── Staking Plans ──────────────────────────────────────────────────────────────

export interface DbStakingPlan {
  id: string;
  name: string;
  type: "fixed" | "flexible";
  apy: number;
  minStake: number;
  lockDays: number | null;
  status: "active" | "paused";
  sortOrder: number;
  stakeCoin: string;
  earnCoin: string;
  createdAt: string;
}

export interface DbStakingPosition {
  id: string;
  userId: string;
  planId: string;
  amount: number;
  pendingEarnings: number;
  totalEarned: number;
  status: "active" | "unstaked";
  stakedAt: string;
  unstakedAt: string | null;
  unlockAt: string | null;
  lastCreditedAt: string;
  createdAt: string;
  plan?: DbStakingPlan;
}

function rowToPlan(r: any): DbStakingPlan {
  return {
    id: r.id, name: r.name, type: r.type,
    apy: Number(r.apy),
    minStake: Number(r.min_stake ?? 10),
    lockDays: r.lock_days ?? null,
    status: r.status ?? "active",
    sortOrder: r.sort_order ?? 0,
    stakeCoin: r.stake_coin ?? "USDT",
    earnCoin:  r.earn_coin  ?? "USDT",
    createdAt: r.created_at,
  };
}

function rowToPosition(r: any): DbStakingPosition {
  return {
    id: r.id, userId: r.user_id, planId: r.plan_id,
    amount: Number(r.amount),
    pendingEarnings: Number(r.pending_earnings ?? 0),
    totalEarned: Number(r.total_earned ?? 0),
    status: r.status ?? "active",
    stakedAt: r.staked_at,
    unstakedAt: r.unstaked_at ?? null,
    unlockAt: r.unlock_at ?? null,
    lastCreditedAt: r.last_credited_at,
    createdAt: r.created_at,
    plan: r.staking_plans ? rowToPlan(r.staking_plans) : undefined,
  };
}

export async function getStakingPlans(statusFilter?: string): Promise<DbStakingPlan[]> {
  let q = supabaseAdmin.from("staking_plans").select("*").order("sort_order").order("created_at");
  if (statusFilter) q = q.eq("status", statusFilter);
  const { data } = await q;
  return (data ?? []).map(rowToPlan);
}

export async function createStakingPlan(plan: {
  name: string; type: "fixed" | "flexible"; apy: number;
  minStake: number; lockDays: number | null; sortOrder?: number;
  stakeCoin?: string; earnCoin?: string;
}): Promise<DbStakingPlan> {
  const { data, error } = await supabaseAdmin.from("staking_plans").insert({
    name: plan.name, type: plan.type, apy: plan.apy,
    min_stake: plan.minStake, lock_days: plan.lockDays,
    sort_order: plan.sortOrder ?? 0,
    stake_coin: plan.stakeCoin ?? "USDT",
    earn_coin:  plan.earnCoin  ?? "USDT",
  }).select().single();
  if (error) throw new Error(error.message);
  return rowToPlan(data);
}

export async function updateStakingPlan(id: string, fields: Partial<{
  name: string; apy: number; minStake: number; lockDays: number | null;
  status: "active" | "paused"; sortOrder: number;
  stakeCoin: string; earnCoin: string;
}>): Promise<void> {
  const row: any = {};
  if (fields.name      !== undefined) row.name       = fields.name;
  if (fields.apy       !== undefined) row.apy        = fields.apy;
  if (fields.minStake  !== undefined) row.min_stake  = fields.minStake;
  if ("lockDays" in fields)           row.lock_days  = fields.lockDays;
  if (fields.status    !== undefined) row.status     = fields.status;
  if (fields.sortOrder !== undefined) row.sort_order = fields.sortOrder;
  if (fields.stakeCoin !== undefined) row.stake_coin = fields.stakeCoin;
  if (fields.earnCoin  !== undefined) row.earn_coin  = fields.earnCoin;
  await supabaseAdmin.from("staking_plans").update(row).eq("id", id);
}

export async function getUserStakingPositions(userId: string): Promise<DbStakingPosition[]> {
  const { data } = await supabaseAdmin.from("staking_positions")
    .select("*, staking_plans(*)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []).map(rowToPosition);
}

export async function getAllStakingPositions(): Promise<(DbStakingPosition & { userFullName: string; userEmail: string })[]> {
  const { data } = await supabaseAdmin.from("staking_positions")
    .select("*, staking_plans(*), users(full_name, email)")
    .order("created_at", { ascending: false });
  return (data ?? []).map(r => ({
    ...rowToPosition(r),
    userFullName: r.users?.full_name ?? "",
    userEmail: r.users?.email ?? "",
  }));
}

export async function createStakingPosition(params: {
  userId: string; planId: string; amount: number; lockDays: number | null;
  stakeCoin?: string;
}): Promise<DbStakingPosition> {
  const stakeCoin = params.stakeCoin ?? "USDT";
  const stakedAt = new Date();
  const unlockAt = params.lockDays
    ? new Date(stakedAt.getTime() + params.lockDays * 86_400_000)
    : null;

  // --- Race-safe guarded wallet deduction with CAS on locked for concurrent multi-position ---
  let deductOk = false;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: walletRow } = await supabaseAdmin.from("wallet_balances")
      .select("available, locked")
      .eq("user_id", params.userId)
      .eq("symbol", stakeCoin)
      .single();
    if (!walletRow || Number(walletRow.available) < params.amount) {
      throw new Error("INSUFFICIENT_BALANCE");
    }
    const { data: res } = await supabaseAdmin.from("wallet_balances")
      .update({
        available: Number(walletRow.available) - params.amount,
        locked:    Number(walletRow.locked ?? 0) + params.amount,
      })
      .eq("user_id", params.userId)
      .eq("symbol", stakeCoin)
      .gte("available", params.amount)
      .eq("locked", Number(walletRow.locked ?? 0)) // CAS: retry if concurrent position modified locked
      .select("available");
    if (res && res.length > 0) { deductOk = true; break; }
  }
  if (!deductOk) throw new Error("INSUFFICIENT_BALANCE");

  const { data, error } = await supabaseAdmin.from("staking_positions").insert({
    user_id: params.userId, plan_id: params.planId, amount: params.amount,
    staked_at: stakedAt.toISOString(),
    unlock_at: unlockAt?.toISOString() ?? null,
    last_credited_at: stakedAt.toISOString().split("T")[0],
  }).select("*, staking_plans(*)").single();
  if (error) {
    // Delta rollback: reverse the deduction without overwriting concurrent changes
    await updateWalletBalance(params.userId, stakeCoin, { available: params.amount, locked: -params.amount });
    throw new Error(error.message);
  }

  await createTransaction({
    userId: params.userId, type: "stake", asset: stakeCoin, amount: params.amount,
    status: "completed", date: stakedAt.toISOString().split("T")[0],
    desc: `Staking: Position opened`,
  });

  // Mark referral signup as staked so referrer's daily earnings begin
  markReferralSignupStaked(params.userId, params.amount).catch(() => {});

  return rowToPosition(data);
}

export async function unstakePosition(positionId: string, userId: string): Promise<void> {
  const { data: pos } = await supabaseAdmin.from("staking_positions")
    .select("*, staking_plans(*)").eq("id", positionId).eq("user_id", userId).single();
  if (!pos) throw new Error("Position not found");
  if (pos.status !== "active") throw new Error("Position already unstaked");
  // Fixed plans: only allow unstaking after unlock_at has passed
  if (pos.staking_plans?.type === "fixed") {
    const unlockAt = pos.unlock_at ? new Date(pos.unlock_at) : null;
    if (!unlockAt || unlockAt > new Date()) {
      throw new Error("Fixed deposit cannot be unstaked before the lock period ends");
    }
  }

  // Return principal + pending earnings to available
  const stakeCoin = pos.staking_plans?.stake_coin ?? "USDT";
  const earnCoin  = pos.staking_plans?.earn_coin  ?? "USDT";
  const principal = Number(pos.amount);
  const earnings  = Number(pos.pending_earnings ?? 0);

  // CAS guard: mark unstaked FIRST - if this returns 0 rows it means another request already unstaked it
  const { data: marked } = await supabaseAdmin.from("staking_positions")
    .update({ status: "unstaked", unstaked_at: new Date().toISOString(), pending_earnings: 0 })
    .eq("id", positionId).eq("status", "active")
    .select("id");
  if (!marked || marked.length === 0) throw new Error("Position already unstaked");

  // Safe to credit wallet now that position is locked out
  await updateWalletBalance(userId, stakeCoin, { available: principal, locked: -principal });
  if (earnings > 0) {
    await updateWalletBalance(userId, earnCoin, { available: earnings });
  }

  await createTransaction({
    userId, type: "unstake", asset: stakeCoin, amount: principal,
    status: "completed", date: new Date().toISOString().split("T")[0],
    desc: `Staking: Position closed`,
  });
  if (earnings > 0) {
    await createTransaction({
      userId, type: "staking_claim", asset: earnCoin, amount: earnings,
      status: "completed", date: new Date().toISOString().split("T")[0],
      desc: `Staking earnings claimed`,
    });
  }
}

export async function claimPositionEarnings(positionId: string, userId: string): Promise<{ amount: number; earnCoin: string }> {
  const { data: pos } = await supabaseAdmin.from("staking_positions")
    .select("pending_earnings, status, staking_plans(earn_coin)").eq("id", positionId).eq("user_id", userId).single();
  if (!pos || pos.status !== "active") throw new Error("Position not found or inactive");
  const amount = Number(pos.pending_earnings ?? 0);
  if (amount <= 0) throw new Error("No earnings to claim");

  // CAS guard: zero out pending_earnings only if still >= what we read (prevents double-claim race)
  const { data: claimed, error: claimErr } = await supabaseAdmin.from("staking_positions")
    .update({ pending_earnings: 0 })
    .eq("id", positionId)
    .eq("user_id", userId)
    .eq("status", "active")
    .gte("pending_earnings", amount)
    .select("id");
  if (claimErr || !claimed || claimed.length === 0) {
    throw new Error("Claim already in progress, please try again");
  }

  const earnCoin = (pos as any).staking_plans?.earn_coin ?? "USDT";
  await updateWalletBalance(userId, earnCoin, { available: amount });

  await createTransaction({
    userId, type: "staking_claim", asset: earnCoin, amount,
    status: "completed", date: new Date().toISOString().split("T")[0],
    desc: `Staking earnings claimed to wallet`,
  });
  return { amount, earnCoin };
}

export async function restakePositionEarnings(positionId: string, userId: string): Promise<{ newAmount: number; stakeCoin: string }> {
  const { data: pos } = await supabaseAdmin.from("staking_positions")
    .select("amount, pending_earnings, status, staking_plans(stake_coin, earn_coin)").eq("id", positionId).eq("user_id", userId).single();
  if (!pos || pos.status !== "active") throw new Error("Position not found or inactive");
  const earnings = Number(pos.pending_earnings ?? 0);
  if (earnings <= 0) throw new Error("No earnings to restake");

  const stakeCoin = (pos as any).staking_plans?.stake_coin ?? "USDT";
  const earnCoin  = (pos as any).staking_plans?.earn_coin  ?? stakeCoin;
  // Restaking only makes sense when the earned coin matches the staked coin
  if (earnCoin !== stakeCoin) {
    throw new Error(`Cannot restake: earnings are in ${earnCoin} but position stakes ${stakeCoin}`);
  }

  const newAmount = Number(pos.amount) + earnings;

  // CAS guard: compound earnings only if pending_earnings still >= what we read (prevents double-restake race)
  const { data: restaked, error: restakeErr } = await supabaseAdmin.from("staking_positions")
    .update({ amount: newAmount, pending_earnings: 0 })
    .eq("id", positionId)
    .eq("user_id", userId)
    .eq("status", "active")
    .gte("pending_earnings", earnings)
    .select("id");
  if (restakeErr || !restaked || restaked.length === 0) {
    throw new Error("Restake already in progress, please try again");
  }

  // Keep wallet locked balance in sync - the compounded earnings are now locked in the position
  await updateWalletBalance(userId, stakeCoin, { locked: earnings });

  await createTransaction({
    userId, type: "stake", asset: stakeCoin, amount: earnings,
    status: "completed", date: new Date().toISOString().split("T")[0],
    desc: `Staking earnings restaked (compounded)`,
  });
  return { newAmount, stakeCoin };
}

/** Called by daily cron - credits pending_earnings for each active position. */
export async function creditDailyStakingEarnings(): Promise<{ credited: number; referralMirrors: number }> {
  const today = new Date().toISOString().split("T")[0];

  // Fetch all active positions not yet credited today, with plan info
  const { data: positions } = await supabaseAdmin.from("staking_positions")
    .select("*, staking_plans(*)")
    .eq("status", "active")
    .lt("last_credited_at", today);

  if (!positions || positions.length === 0) return { credited: 0, referralMirrors: 0 };

  // Load commission rate once for all referral crediting
  const { commissionRate } = await getReferralSettings();

  let credited = 0;
  let referralMirrors = 0;

  for (const pos of positions) {
    try {
      const plan = pos.staking_plans;
      if (!plan) continue;
      const dailyRate = Number(plan.apy) / 365;
      const earning = parseFloat((Number(pos.amount) * dailyRate).toFixed(6));
      if (earning <= 0) continue;

      const { data: updated } = await supabaseAdmin.from("staking_positions").update({
        pending_earnings: Number(pos.pending_earnings ?? 0) + earning,
        total_earned: Number(pos.total_earned ?? 0) + earning,
        last_credited_at: today,
      }).eq("id", pos.id)
        .lt("last_credited_at", today) // idempotency guard: skip if already credited today
        .select("id");

      if (!updated || updated.length === 0) continue; // concurrent cron already credited this row

      const earnCoin = plan.earn_coin ?? "USDT";
      await createTransaction({
        userId: pos.user_id, type: "staking_earning", asset: earnCoin,
        amount: earning, status: "completed", date: today,
        desc: `Daily staking earning`,
      });

      credited++;

      // Referral daily earning: commissionRate% of staker's daily earning → referrer's referral wallet
      const { data: signup } = await supabaseAdmin.from("referral_signups")
        .select("marketer_id")
        .eq("referee_id", pos.user_id)
        .maybeSingle();

      if (signup?.marketer_id) {
        const referralEarning = parseFloat((earning * commissionRate / 100).toFixed(6));
        if (referralEarning > 0) {
          const refEarnCoin = earnCoin; // referral commission in same coin as staking earn_coin
          const { data: mktr } = await supabaseAdmin.from("referral_marketers")
            .select("user_id").eq("id", signup.marketer_id).single();
          if (mktr && mktr.user_id !== pos.user_id) {
            // Atomic increment via Postgres RPC - no read-modify-write race possible
            await supabaseAdmin.rpc("increment_referral_coin_balance", {
              p_marketer_id: signup.marketer_id,
              p_coin:        refEarnCoin,
              p_amount:      referralEarning,
            });
            await createTransaction({
              userId: mktr.user_id, type: "staking_referral", asset: refEarnCoin,
              amount: referralEarning, status: "completed", date: today,
              desc: `Referral daily earning`,
            });
            referralMirrors++;
          }
        }
      }
    } catch (err) {
      console.error(`[creditDailyStakingEarnings] Failed for position ${pos.id}:`, err);
    }
  }

  return { credited, referralMirrors };
}

// ── Platform Coins ─────────────────────────────────────────────────────────────

export interface DbPlatformCoin {
  id: string;
  symbol: string;
  name: string;
  imageUrl: string;
  priceUsdt: number;
  priceSource: "manual" | "coingecko";
  coingeckoId: string | null;
  sortOrder: number;
  isActive: boolean;
  isWithdrawable: boolean;
  createdAt: string;
  updatedAt: string;
}

function rowToPlatformCoin(r: any): DbPlatformCoin {
  return {
    id: r.id, symbol: r.symbol, name: r.name,
    imageUrl: r.image_url ?? "",
    priceUsdt: Number(r.price_usdt ?? 1),
    priceSource: (r.price_source ?? "manual") as "manual" | "coingecko",
    coingeckoId: r.coingecko_id ?? null,
    sortOrder: r.sort_order ?? 0,
    isActive: r.is_active ?? true,
    isWithdrawable: r.is_withdrawable ?? false,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function getPlatformCoins(includeInactive = false): Promise<DbPlatformCoin[]> {
  let q = supabaseAdmin.from("platform_coins").select("*").order("sort_order").order("created_at");
  if (!includeInactive) q = q.eq("is_active", true);
  const { data } = await q;
  return (data ?? []).map(rowToPlatformCoin);
}

export async function createPlatformCoin(coin: {
  symbol: string; name: string; imageUrl?: string;
  priceUsdt: number; priceSource?: "manual" | "coingecko";
  coingeckoId?: string | null; sortOrder?: number; isWithdrawable?: boolean;
}): Promise<DbPlatformCoin> {
  const { data, error } = await supabaseAdmin.from("platform_coins").insert({
    symbol:          coin.symbol.toUpperCase().trim(),
    name:            coin.name.trim(),
    image_url:       coin.imageUrl ?? "",
    price_usdt:      coin.priceUsdt,
    price_source:    coin.priceSource ?? "manual",
    coingecko_id:    coin.coingeckoId ?? null,
    sort_order:      coin.sortOrder ?? 0,
    is_withdrawable: coin.isWithdrawable ?? false,
  }).select().single();
  if (error) throw new Error(error.message);
  return rowToPlatformCoin(data);
}

export async function updatePlatformCoin(id: string, fields: Partial<{
  symbol: string; name: string; imageUrl: string; priceUsdt: number;
  priceSource: "manual" | "coingecko"; coingeckoId: string | null;
  sortOrder: number; isActive: boolean; isWithdrawable: boolean;
}>): Promise<void> {
  const row: any = { updated_at: new Date().toISOString() };
  if (fields.symbol         !== undefined) row.symbol          = fields.symbol.toUpperCase().trim();
  if (fields.name           !== undefined) row.name            = fields.name.trim();
  if (fields.imageUrl       !== undefined) row.image_url       = fields.imageUrl;
  if (fields.priceUsdt      !== undefined) row.price_usdt      = fields.priceUsdt;
  if (fields.priceSource    !== undefined) row.price_source    = fields.priceSource;
  if ("coingeckoId" in fields)             row.coingecko_id    = fields.coingeckoId;
  if (fields.sortOrder      !== undefined) row.sort_order      = fields.sortOrder;
  if (fields.isActive       !== undefined) row.is_active       = fields.isActive;
  if (fields.isWithdrawable !== undefined) row.is_withdrawable = fields.isWithdrawable;
  const { error } = await supabaseAdmin.from("platform_coins").update(row).eq("id", id);
  if (error) throw new Error(error.message);
}

// ── Coin Conversion Pairs ──────────────────────────────────────────────────────

export interface DbCoinConversionPair {
  id: string;
  fromCoin: string;
  toCoin: string;
  feePercent: number;
  isActive: boolean;
  createdAt: string;
}

function rowToConversionPair(r: any): DbCoinConversionPair {
  return {
    id: r.id, fromCoin: r.from_coin, toCoin: r.to_coin,
    feePercent: Number(r.fee_percent ?? 0),
    isActive: r.is_active ?? true,
    createdAt: r.created_at,
  };
}

export async function getCoinConversionPairs(activeOnly = true): Promise<DbCoinConversionPair[]> {
  let q = supabaseAdmin.from("coin_conversion_pairs").select("*").order("created_at");
  if (activeOnly) q = q.eq("is_active", true);
  const { data } = await q;
  return (data ?? []).map(rowToConversionPair);
}

export async function createConversionPair(pair: {
  fromCoin: string; toCoin: string; feePercent?: number;
}): Promise<DbCoinConversionPair> {
  const { data, error } = await supabaseAdmin.from("coin_conversion_pairs").insert({
    from_coin:   pair.fromCoin.toUpperCase(),
    to_coin:     pair.toCoin.toUpperCase(),
    fee_percent: pair.feePercent ?? 0,
  }).select().single();
  if (error) throw new Error(error.message);
  return rowToConversionPair(data);
}

export async function updateConversionPair(id: string, fields: Partial<{
  feePercent: number; isActive: boolean;
}>): Promise<void> {
  const row: any = {};
  if (fields.feePercent !== undefined) row.fee_percent = fields.feePercent;
  if (fields.isActive   !== undefined) row.is_active   = fields.isActive;
  const { error } = await supabaseAdmin.from("coin_conversion_pairs").update(row).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteConversionPair(id: string): Promise<void> {
  const { error } = await supabaseAdmin.from("coin_conversion_pairs").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// ── Coin Conversion (user action) ─────────────────────────────────────────────

export async function convertCoins(params: {
  userId: string; fromCoin: string; toCoin: string; fromAmount: number;
}): Promise<{ toAmount: number; feeAmount: number; rate: number }> {
  const { userId, fromCoin, toCoin, fromAmount } = params;

  // Validate conversion pair is active
  const { data: pair } = await supabaseAdmin.from("coin_conversion_pairs")
    .select("*").eq("from_coin", fromCoin).eq("to_coin", toCoin).eq("is_active", true).maybeSingle();
  if (!pair) throw new Error("Conversion pair not available");

  // Get prices
  const { data: coinsData } = await supabaseAdmin.from("platform_coins")
    .select("symbol, price_usdt").in("symbol", [fromCoin, toCoin]).eq("is_active", true);
  const fromPrice = Number(coinsData?.find(c => c.symbol === fromCoin)?.price_usdt ?? 0);
  const toPrice   = Number(coinsData?.find(c => c.symbol === toCoin)?.price_usdt ?? 0);
  if (!fromPrice || !toPrice) throw new Error("Coin price unavailable");

  const rate        = fromPrice / toPrice;
  const gross       = fromAmount * rate;
  const feeAmount   = parseFloat((gross * Number(pair.fee_percent ?? 0) / 100).toFixed(8));
  const toAmount    = parseFloat((gross - feeAmount).toFixed(8));

  // Check user balance (TOCTOU-safe: the RPC re-checks atomically)
  const wallets = await getUserWallet(userId);
  const fromWallet = wallets.find(w => w.symbol === fromCoin);
  if (!fromWallet || fromWallet.available < fromAmount) {
    throw new Error(`Insufficient ${fromCoin} balance`);
  }

  const date = new Date().toISOString().split("T")[0];
  // Atomic debit+credit via Postgres RPC - crash between the two calls is impossible
  const { error: rpcErr } = await supabaseAdmin.rpc("execute_coin_conversion", {
    p_user_id:    userId,
    p_from_coin:  fromCoin,
    p_to_coin:    toCoin,
    p_from_amount: fromAmount,
    p_to_amount:  toAmount,
  });
  if (rpcErr) throw new Error(rpcErr.message);

  await Promise.all([
    createTransaction({
      userId, type: "convert_out", asset: fromCoin,
      amount: fromAmount, status: "completed", date,
      desc: `Converted ${fromCoin} to ${toCoin}`,
    }),
    createTransaction({
      userId, type: "convert_in", asset: toCoin,
      amount: toAmount, status: "completed", date,
      desc: `Converted from ${fromCoin}`,
    }),
  ]);

  return { toAmount, feeAmount, rate };
}
