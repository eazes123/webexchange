/**
 * Centralised Resend email utility.
 * FROM address: set RESEND_FROM in .env.local for a verified domain,
 * e.g. "GROXchange <noreply@groxchange.com>". Falls back to Resend sandbox.
 */

const FROM =
  process.env.RESEND_FROM ?? "GROXchange <onboarding@resend.dev>";

// ── Base branded template ───────────────────────────────────────────────────
function baseTemplate(content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0b0b0b;font-family:Inter,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0b0b0b;padding:40px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
        <!-- Logo -->
        <tr>
          <td align="center" style="padding-bottom:32px;">
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#f0b90b;border-radius:10px;width:40px;height:40px;text-align:center;vertical-align:middle;">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;margin:9px auto;">
                    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline>
                    <polyline points="16 7 22 7 22 13"></polyline>
                  </svg>
                </td>
                <td style="padding-left:10px;vertical-align:middle;">
                  <span style="font-size:21px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;font-family:Inter,Arial,sans-serif;">GROX</span><span style="font-size:21px;font-weight:900;color:#f0b90b;letter-spacing:-0.5px;font-family:Inter,Arial,sans-serif;">change</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Card -->
        <tr>
          <td style="background:#111111;border:1px solid #1e1e1e;border-radius:16px;padding:40px 36px;">
            ${content}
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td align="center" style="padding-top:28px;">
            <p style="margin:0;font-size:12px;color:#555555;line-height:1.6;">
              You received this email because you have an account on GROXchange.<br>
              © 2026 GROXchange · All rights reserved
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ── Shared style helpers ────────────────────────────────────────────────────
const h1 = (text: string) =>
  `<h1 style="margin:0 0 8px;font-size:24px;font-weight:900;color:#ffffff;">${text}</h1>`;
const p = (text: string) =>
  `<p style="margin:0 0 16px;font-size:15px;color:#aaaaaa;line-height:1.6;">${text}</p>`;
const badge = (text: string, color = "#f0b90b") =>
  `<div style="display:inline-block;background:${color}22;border:1px solid ${color}44;border-radius:999px;padding:4px 14px;font-size:12px;font-weight:700;color:${color};margin-bottom:20px;">${text}</div>`;
const divider = () =>
  `<div style="border-top:1px solid #1e1e1e;margin:24px 0;"></div>`;
const btn = (text: string, href: string) =>
  `<a href="${href}" style="display:inline-block;background:#f0b90b;color:#000000;font-weight:900;font-size:15px;padding:14px 32px;border-radius:12px;text-decoration:none;margin-top:8px;">${text}</a>`;
const infoRow = (label: string, value: string) =>
  `<tr>
    <td style="padding:10px 0;font-size:13px;color:#666666;width:40%;">${label}</td>
    <td style="padding:10px 0;font-size:13px;color:#ffffff;font-weight:600;">${value}</td>
  </tr>`;

// ── Core send function ──────────────────────────────────────────────────────
export async function sendEmail({
  to, subject, html,
}: {
  to: string; subject: string; html: string;
}): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("[email] RESEND_API_KEY not set - email not sent");
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject, html }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[email] Resend error ${res.status} to ${to}: ${body}`);
      throw new Error(`Resend ${res.status}: ${body}`);
    }
  } catch (err) {
    console.error("[email] Failed to send email:", err);
    throw err;
  }
}

// ── 1. Welcome email ────────────────────────────────────────────────────────
export function sendWelcomeEmail(to: string, fullName: string): Promise<void> {
  const firstName = fullName.split(" ")[0];
  return sendEmail({
    to,
    subject: `Welcome to GROXchange, ${firstName}!`,
    html: baseTemplate(`
      ${badge("Welcome to GROXchange")}
      ${h1(`Hello, ${firstName}! 👋`)}
      ${p("Your account has been created. You're now ready to start earning daily rewards by staking your crypto on GROXchange.")}
      ${divider()}
      <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#ffffff;text-transform:uppercase;letter-spacing:0.08em;">Next Steps</p>
      <table cellpadding="0" cellspacing="0" width="100%">
        ${[
          ["1", "Complete KYC", "Verify your identity to unlock staking"],
          ["2", "Deposit & Stake", "Deposit USDT and start earning daily rewards"],
          ["3", "Earn Daily",   "Watch your rewards grow automatically every day"],
        ].map(([n, t, d]) => `
        <tr>
          <td style="padding:8px 0;" valign="top">
            <span style="display:inline-block;width:24px;height:24px;background:#f0b90b;border-radius:50%;text-align:center;line-height:24px;font-size:11px;font-weight:900;color:#000;margin-right:12px;">${n}</span>
          </td>
          <td style="padding:8px 0;" valign="top">
            <strong style="color:#ffffff;font-size:14px;">${t}</strong><br>
            <span style="color:#777;font-size:13px;">${d}</span>
          </td>
        </tr>`).join("")}
      </table>
      ${divider()}
      ${btn("Go to My Dashboard", `${process.env.NEXT_PUBLIC_APP_URL ?? "https://groxchange.com"}/dashboard`)}
    `),
  });
}

// ── 2. KYC submitted ────────────────────────────────────────────────────────
export function sendKycSubmittedEmail(to: string, fullName: string): Promise<void> {
  const firstName = fullName.split(" ")[0];
  return sendEmail({
    to,
    subject: "KYC Submitted: Under Review",
    html: baseTemplate(`
      ${badge("⏳ Under Review", "#f0b90b")}
      ${h1("KYC Submitted Successfully")}
      ${p(`Hi ${firstName}, we've received your KYC documents and they're now being reviewed by our compliance team.`)}
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0d0d0d;border:1px solid #1e1e1e;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Status", "Under Review")}
        ${infoRow("Review Time", "24–48 hours")}
        ${infoRow("What's Next", "You'll be notified once complete")}
      </table>
      ${divider()}
      ${p("No further action is needed. We'll email you as soon as a decision is made.")}
      ${btn("View KYC Status", `${process.env.NEXT_PUBLIC_APP_URL ?? "https://groxchange.com"}/kyc`)}
    `),
  });
}

// ── 3. KYC approved ─────────────────────────────────────────────────────────
export function sendKycApprovedEmail(to: string, fullName: string): Promise<void> {
  const firstName = fullName.split(" ")[0];
  return sendEmail({
    to,
    subject: "🎉 KYC Approved: Start Earning",
    html: baseTemplate(`
      ${badge("✓ Identity Verified", "#0ecb81")}
      ${h1("KYC Approved!")}
      ${p(`Congratulations, ${firstName}! Your identity has been successfully verified.`)}
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0ecb8108;border:1px solid #0ecb8130;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("KYC Status", "✓ Approved")}
        ${infoRow("Staking", "Unlocked")}
        ${infoRow("Daily Rewards", "Active on every stake")}
      </table>
      ${divider()}
      ${p("You can now stake USDT and start earning <strong style='color:#ffffff;'>daily rewards</strong> automatically. Deposit funds and choose a staking plan to get started.")}
      ${btn("Start Staking", `${process.env.NEXT_PUBLIC_APP_URL ?? "https://groxchange.com"}/earn`)}
    `),
  });
}

// ── 4. KYC rejected ─────────────────────────────────────────────────────────
export function sendKycRejectedEmail(to: string, fullName: string): Promise<void> {
  const firstName = fullName.split(" ")[0];
  return sendEmail({
    to,
    subject: "KYC Verification: Action Required",
    html: baseTemplate(`
      ${badge("⚠ Action Required", "#f6465d")}
      ${h1("KYC Needs Attention")}
      ${p(`Hi ${firstName}, unfortunately we were unable to verify your identity with the documents provided.`)}
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#f6465d08;border:1px solid #f6465d30;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Status", "Rejected")}
        ${infoRow("What to do", "Resubmit with clearer documents")}
      </table>
      ${divider()}
      <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#ffffff;">Common Reasons for Rejection</p>
      <table cellpadding="0" cellspacing="0" width="100%">
        ${[
          "Document image was blurry or cut off",
          "Name or date of birth did not match the ID",
          "Selfie did not clearly show your face",
          "Proof of address was older than 3 months",
        ].map(r => `<tr><td style="padding:4px 0;font-size:13px;color:#aaaaaa;">• ${r}</td></tr>`).join("")}
      </table>
      ${divider()}
      ${btn("Resubmit KYC", `${process.env.NEXT_PUBLIC_APP_URL ?? "https://groxchange.com"}/kyc`)}
    `),
  });
}

// ── 5. Stake confirmed ──────────────────────────────────────────────────────
export function sendStakeEmail(to: string, fullName: string, amount: number): Promise<void> {
  const firstName = fullName.split(" ")[0];
  return sendEmail({
    to,
    subject: `✅ ${amount.toLocaleString()} USDT Staked Successfully`,
    html: baseTemplate(`
      ${badge("✓ Stake Confirmed", "#0ecb81")}
      ${h1("You're Earning!")}
      ${p(`Hi ${firstName}, your stake of <strong style="color:#ffffff;">${amount.toLocaleString()} USDT</strong> has been confirmed and is now actively earning rewards.`)}
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0ecb8108;border:1px solid #0ecb8130;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Amount Staked", `${amount.toLocaleString()} USDT`)}
        ${infoRow("Status", "Active")}
        ${infoRow("Rewards", "Credited daily")}
      </table>
      ${divider()}
      ${p("Your stake is live and earning <strong style=\"color:#ffffff;\">daily rewards</strong> automatically. You can track your earnings and manage positions any time.")}
      ${btn("View My Positions", `${process.env.NEXT_PUBLIC_APP_URL ?? "https://groxchange.com"}/earn`)}
    `),
  });
}

// ── 6. Deposit confirmed ────────────────────────────────────────────────────
export function sendDepositConfirmedEmail(
  to: string,
  fullName: string,
  amount: number,
  txHash: string,
): Promise<void> {
  const firstName = fullName.split(" ")[0];
  const shortHash = txHash.length > 20
    ? `${txHash.slice(0, 10)}…${txHash.slice(-8)}`
    : txHash;
  return sendEmail({
    to,
    subject: `Deposit Confirmed: ${amount.toLocaleString()} USDT`,
    html: baseTemplate(`
      ${badge("✓ Deposit Confirmed", "#0ecb81")}
      ${h1(`${amount.toLocaleString()} USDT Received`)}
      ${p(`Hi ${firstName}, your USDT deposit has been confirmed on-chain and credited to your GROXchange wallet.`)}
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0ecb8108;border:1px solid #0ecb8130;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Amount", `${amount.toLocaleString()} USDT`)}
        ${infoRow("Network", "TRON (TRC20)")}
        ${infoRow("Status", "Confirmed")}
        ${infoRow("Tx Hash", shortHash)}
      </table>
      ${divider()}
      ${p("Your balance has been updated. You can now stake and start earning daily rewards.")}
      ${btn("View Wallet", `${process.env.NEXT_PUBLIC_APP_URL ?? "https://groxchange.com"}/wallet`)}
    `),
  });
}

// ── 6. Email OTP (registration / login verification) ───────────────────────
export function sendOtpEmail(to: string, code: string, type: "verify" | "login" | "reset" = "verify"): Promise<void> {
  const isLogin = type === "login";
  const isReset = type === "reset";
  const subject = isReset ? "GROXchange Password Reset Code" : isLogin ? "GROXchange Login Code" : "GROXchange Email Verification Code";
  const badgeText = isReset ? "Password Reset" : isLogin ? "Login Verification" : "Email Verification";
  const bodyText = isReset
    ? "Use this code to reset your password. It expires in 10 minutes."
    : isLogin
      ? "Use this code to complete your login. It expires in 10 minutes."
      : "Use this code to verify your email address. It expires in 10 minutes.";
  return sendEmail({
    to,
    subject,
    html: baseTemplate(`
      ${badge(badgeText)}
      ${h1("Your Verification Code")}
      ${p(bodyText)}
      <div style="background:#0d0d0d;border:1px solid #2a2a2a;border-radius:16px;padding:32px;text-align:center;margin:24px 0;">
        <span style="font-size:40px;font-weight:900;color:#f0b90b;letter-spacing:0.5em;font-family:monospace;">${code}</span>
      </div>
      ${p("If you did not request this code, you can safely ignore this email.")}
    `),
  });
}

// ── Admin: agent chat request (kept here, removed from chat route) ──────────
export function sendAgentRequestEmail(
  adminEmail: string,
  userName: string,
  userEmail: string,
  lastMessage: string,
): Promise<void> {
  return sendEmail({
    to: adminEmail,
    subject: `[GROXchange] Agent Request: ${userName}`,
    html: baseTemplate(`
      ${badge("Support Request")}
      ${h1("New Human Agent Request")}
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0d0d0d;border:1px solid #1e1e1e;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("User", userName)}
        ${infoRow("Email", userEmail)}
      </table>
      ${divider()}
      <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#ffffff;">Last Message</p>
      <blockquote style="margin:0;padding:12px 16px;background:#0d0d0d;border-left:3px solid #f0b90b;border-radius:0 8px 8px 0;font-size:14px;color:#cccccc;">${lastMessage}</blockquote>
    `),
  });
}

// ── 8. Transfer OTP ─────────────────────────────────────────────────────────
export function sendTransferOtpEmail(to: string, code: string, amount: number, asset: string, recipientName: string): Promise<void> {
  return sendEmail({
    to,
    subject: `GROXchange Transfer Verification Code`,
    html: baseTemplate(`
      ${badge("Transfer Verification")}
      ${h1("Confirm Your Transfer")}
      ${p(`You are about to send <strong style="color:#ffffff;">${amount} ${asset}</strong> to <strong style="color:#ffffff;">${recipientName}</strong>. Use the code below to confirm.`)}
      <div style="background:#0d0d0d;border:1px solid #2a2a2a;border-radius:16px;padding:32px;text-align:center;margin:24px 0;">
        <span style="font-size:40px;font-weight:900;color:#f0b90b;letter-spacing:0.5em;font-family:monospace;">${code}</span>
      </div>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0d0d0d;border:1px solid #1e1e1e;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Amount", `${amount} ${asset}`)}
        ${infoRow("Recipient", recipientName)}
        ${infoRow("Fee", "Free")}
        ${infoRow("Expires in", "10 minutes")}
      </table>
      ${p("If you did not initiate this transfer, please ignore this email and your account remains safe.")}
    `),
  });
}

// ── 9. Transfer received notification ───────────────────────────────────────
export function sendTransferReceivedEmail(to: string, fullName: string, amount: number, asset: string, senderName: string): Promise<void> {
  const firstName = fullName.split(" ")[0];
  return sendEmail({
    to,
    subject: `You received ${amount} ${asset} on GROXchange`,
    html: baseTemplate(`
      ${badge("✓ Transfer Received", "#0ecb81")}
      ${h1(`${amount} ${asset} Received`)}
      ${p(`Hi ${firstName}, you have received a transfer from <strong style="color:#ffffff;">${senderName}</strong>.`)}
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0ecb8108;border:1px solid #0ecb8130;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Amount", `${amount} ${asset}`)}
        ${infoRow("From", senderName)}
        ${infoRow("Fee", "Free")}
        ${infoRow("Status", "Completed")}
      </table>
      ${divider()}
      ${p("The funds are now available in your GROXchange wallet.")}
      ${btn("View Wallet", `${process.env.NEXT_PUBLIC_APP_URL ?? "https://groxchange.com"}/wallet`)}
    `),
  });
}

// ── 10. Withdrawal OTP ─────────────────────────────────────────────────────
export function sendWithdrawOtpEmail(
  to: string,
  code: string,
  amount: number,
  coin: string,
  address: string,
): Promise<void> {
  const short = address.length > 12 ? address.slice(0, 6) + "…" + address.slice(-6) : address;
  return sendEmail({
    to,
    subject: `GROXchange Withdrawal Verification Code`,
    html: baseTemplate(`
      ${badge("Withdrawal Verification")}
      ${h1("Confirm Your Withdrawal")}
      ${p(`You are about to withdraw <strong style="color:#ffffff;">${amount} ${coin}</strong> to the address below. Use the code to confirm.`)}
      <div style="background:#0d0d0d;border:1px solid #2a2a2a;border-radius:16px;padding:32px;text-align:center;margin:24px 0;">
        <span style="font-size:40px;font-weight:900;color:#f0b90b;letter-spacing:0.5em;font-family:monospace;">${code}</span>
      </div>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0d0d0d;border:1px solid #1e1e1e;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Amount", `${amount} ${coin}`)}
        ${infoRow("To Address", short)}
        ${infoRow("Expires in", "10 minutes")}
      </table>
      ${p("If you did not initiate this withdrawal, please secure your account immediately.")}
    `),
  });
}

// ── 11b. Whitelist address OTP ──────────────────────────────────────────────
export function sendWhitelistOtpEmail(
  to: string,
  code: string,
  address: string,
  network: string,
  label: string,
): Promise<void> {
  const short = address.length > 16
    ? `${address.slice(0, 8)}…${address.slice(-8)}`
    : address;
  return sendEmail({
    to,
    subject: "GROXchange: Whitelist Address Verification",
    html: baseTemplate(`
      ${badge("Whitelist Verification")}
      ${h1("Confirm Withdrawal Address")}
      ${p(`You requested to add <strong style="color:#ffffff;">${label}</strong> to your withdrawal whitelist. Use the code below to confirm.`)}
      <div style="background:#0d0d0d;border:1px solid #2a2a2a;border-radius:16px;padding:32px;text-align:center;margin:24px 0;">
        <span style="font-size:40px;font-weight:900;color:#f0b90b;letter-spacing:0.5em;font-family:monospace;">${code}</span>
      </div>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0d0d0d;border:1px solid #1e1e1e;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Address", short)}
        ${infoRow("Network", network)}
        ${infoRow("Label", label)}
        ${infoRow("Expires in", "10 minutes")}
        ${infoRow("Activation", "Active after 24-hour cooling period")}
      </table>
      ${p("If you did not initiate this request, please change your password immediately.")}
    `),
  });
}

// ── 11. Staking action OTP ──────────────────────────────────────────────────
export function sendStakingOtpEmail(
  to: string,
  code: string,
  action: "stake" | "unstake",
  amount: number,
  coin: string,
): Promise<void> {
  const isStake = action === "stake";
  return sendEmail({
    to,
    subject: `GROXchange ${isStake ? "Stake" : "Unstake"} Verification Code`,
    html: baseTemplate(`
      ${badge(isStake ? "Stake Verification" : "Unstake Verification")}
      ${h1(isStake ? "Confirm Your Stake" : "Confirm Unstake")}
      ${p(`You are about to <strong style="color:#ffffff;">${isStake ? "stake" : "unstake"} ${amount} ${coin}</strong>. Use the code below to confirm.`)}
      <div style="background:#0d0d0d;border:1px solid #2a2a2a;border-radius:16px;padding:32px;text-align:center;margin:24px 0;">
        <span style="font-size:40px;font-weight:900;color:#f0b90b;letter-spacing:0.5em;font-family:monospace;">${code}</span>
      </div>
      <table cellpadding="0" cellspacing="0" width="100%" style="background:#0d0d0d;border:1px solid #1e1e1e;border-radius:12px;padding:4px 16px;margin:16px 0;">
        ${infoRow("Action", isStake ? "Stake" : "Unstake")}
        ${infoRow("Amount", `${amount} ${coin}`)}
        ${infoRow("Expires in", "10 minutes")}
      </table>
      ${p("If you did not initiate this action, please ignore this email and your account remains safe.")}
    `),
  });
}
