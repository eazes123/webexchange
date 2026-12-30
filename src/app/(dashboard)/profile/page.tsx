"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { User, Mail, Phone, Globe, Lock, CheckCircle, AlertCircle, ChevronDown, FileText, Clock, XCircle, ChevronRight, Eye, EyeOff, Shield, RefreshCw } from "lucide-react";
import { useStore } from "@/lib/store";
import { COUNTRIES, flagEmoji } from "@/lib/countries";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { gtmEvent } from "@/lib/gtm";

export default function ProfilePage() {
  const t = useTranslations("profile");
  const { demoUser, hydrate } = useStore();

  const [fullName, setFullName]       = useState("");
  const [phone, setPhone]             = useState("");
  const [dialCode, setDialCode]       = useState("+1");
  const [country, setCountry]         = useState("");
  const [countryOpen, setCountryOpen] = useState(false);
  const [dialOpen, setDialOpen]       = useState(false);
  const [saving, setSaving]           = useState(false);

  // Security / password
  const [pwSection, setPwSection]     = useState<"idle" | "otp_sent" | "ready">("idle");
  const [currentPw, setCurrentPw]     = useState("");
  const [otp, setOtp]                 = useState("");
  const [newPw, setNewPw]             = useState("");
  const [confirmPw, setConfirmPw]     = useState("");
  const [showPw, setShowPw]           = useState(false);
  const [pwLoading, setPwLoading]     = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const startCooldown = () => {
    setResendCooldown(60);
    const id = setInterval(() => setResendCooldown(c => { if (c <= 1) { clearInterval(id); return 0; } return c - 1; }), 1000);
  };

  const handleSendOtp = async () => {
    setPwLoading(true);
    try {
      const res  = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_otp" }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Failed to send code"); return; }
      startCooldown();
      setPwSection("otp_sent");
      toast.success("Verification code sent to your email");
    } catch { toast.error("Network error"); }
    finally { setPwLoading(false); }
  };

  const handleCreatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    if (newPw !== confirmPw) { toast.error("Passwords do not match"); return; }
    if (!otp || otp.length !== 6) { toast.error("Enter the 6-digit code"); return; }
    setPwLoading(true);
    try {
      const res  = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", code: otp, newPassword: newPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to set password");
        if (data.error?.includes("expired") || data.error?.includes("attempts")) {
          setPwSection("idle"); setOtp("");
        }
        return;
      }
      toast.success("Password created! You can now log in with email and password.");
      setPwSection("idle"); setOtp(""); setNewPw(""); setConfirmPw("");
      await hydrate();
    } catch { toast.error("Network error"); }
    finally { setPwLoading(false); }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPw) { toast.error("Enter your current password"); return; }
    if (newPw.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    if (newPw !== confirmPw) { toast.error("Passwords do not match"); return; }
    setPwLoading(true);
    try {
      const res  = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change", currentPassword: currentPw, newPassword: newPw }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Failed to change password"); return; }
      toast.success("Password changed successfully!");
      setCurrentPw(""); setNewPw(""); setConfirmPw(""); setPwSection("idle");
    } catch { toast.error("Network error"); }
    finally { setPwLoading(false); }
  };

  useEffect(() => {
    if (demoUser.name) {
      setFullName(demoUser.name);
      setCountry(demoUser.country ?? "");
      // Parse stored phone into dial+number
      if (demoUser.phone) {
        const match = COUNTRIES.find(c => demoUser.phone.startsWith(c.dial));
        if (match) {
          setDialCode(match.dial);
          setPhone(demoUser.phone.slice(match.dial.length).trim());
        } else {
          setPhone(demoUser.phone);
        }
      }
    }
  }, [demoUser.name]);

  const profileIncomplete = !demoUser.phone || !demoUser.country;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim() ? `${dialCode}${phone.trim()}` : "",
          country: country.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error ?? "Failed to save");
        return;
      }
      await hydrate();
      gtmEvent("profile_updated");
      toast.success("Profile updated!");
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  const selectedCountry = COUNTRIES.find(c => c.name === country);
  const selectedDial    = COUNTRIES.find(c => c.dial === dialCode);

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full">

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-black text-white tracking-tight">{t("title")}</h1>
        <p className="text-sm text-gray-500 mt-1">{t("subtitle")}</p>
      </div>

      {/* Incomplete profile alert */}
      {profileIncomplete && (
        <div className="bg-amber-500/8 border border-amber-500/25 rounded-xl p-4 mb-6 flex gap-3">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-amber-300">{t("incomplete_title")}</p>
            <p className="text-xs text-gray-400 mt-0.5">{t("incomplete_desc")}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">

        {/* Account info (read-only) */}
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">{t("account_section")}</h2>

          {/* Email */}
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">{t("email_label")}</label>
            <div className="ex-input flex items-center gap-2 opacity-60 cursor-not-allowed select-none">
              <Mail className="w-4 h-4 text-gray-500 shrink-0" />
              <span className="text-sm text-gray-300">{demoUser.email}</span>
            </div>
          </div>

          {/* Sign-in method */}
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">{t("signin_method")}</label>
            <div className="ex-input flex items-center gap-2 opacity-60 cursor-not-allowed select-none">
              {demoUser.phone === "" && demoUser.country === "" ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 48 48" className="shrink-0">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.08 17.74 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-3.58-13.46-8.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                  </svg>
                  <span className="text-sm text-gray-300">{t("google_signin")}</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-gray-500 shrink-0" />
                  <span className="text-sm text-gray-300">{t("password_signin")}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Personal info */}
        <div className="bg-ex-card border border-ex-border rounded-2xl p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">{t("personal_section")}</h2>

          {/* Full name */}
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">{t("full_name_label")}</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                className="ex-input pl-9 w-full"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder={t("full_name_placeholder")}
                required
                minLength={2}
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">
              {t("phone_label")}
              {!demoUser.phone && <span className="ml-2 text-amber-400 text-xs">{t("required_badge")}</span>}
            </label>
            <div className="flex gap-2">
              {/* Dial code picker */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => { setDialOpen(o => !o); setCountryOpen(false); }}
                  className="ex-input flex items-center gap-1.5 min-w-[80px] px-3 h-full"
                >
                  <span className="text-sm">{selectedDial ? flagEmoji(selectedDial.code) : "🌐"}</span>
                  <span className="text-xs text-gray-300">{dialCode}</span>
                  <ChevronDown className="w-3 h-3 text-gray-500 ml-auto" />
                </button>
                {dialOpen && (
                  <div className="absolute top-full left-0 mt-1 w-56 bg-ex-card2 border border-ex-border rounded-xl shadow-2xl z-50 max-h-52 overflow-y-auto">
                    {COUNTRIES.map(c => (
                      <button key={c.code} type="button"
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-white/5 text-left"
                        onClick={() => { setDialCode(c.dial); setDialOpen(false); }}
                      >
                        <span>{flagEmoji(c.code)}</span>
                        <span className="text-gray-300 truncate flex-1">{c.name}</span>
                        <span className="text-gray-500">{c.dial}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="relative flex-1">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  className="ex-input pl-9 w-full"
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder={t("phone_placeholder")}
                />
              </div>
            </div>
          </div>

          {/* Country */}
          <div>
            <label className="block text-xs font-semibold text-gray-400 mb-1.5">
              {t("country_label")}
              {!demoUser.country && <span className="ml-2 text-amber-400 text-xs">{t("required_badge")}</span>}
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => { setCountryOpen(o => !o); setDialOpen(false); }}
                className="ex-input w-full flex items-center gap-2 text-left"
              >
                <Globe className="w-4 h-4 text-gray-500 shrink-0" />
                {selectedCountry ? (
                  <span className="flex items-center gap-2 flex-1 text-sm text-white">
                    <span>{flagEmoji(selectedCountry.code)}</span>
                    {selectedCountry.name}
                  </span>
                ) : (
                  <span className="flex-1 text-sm text-gray-500">{t("country_placeholder")}</span>
                )}
                <ChevronDown className="w-4 h-4 text-gray-500 ml-auto" />
              </button>
              {countryOpen && (
                <div className="absolute top-full left-0 mt-1 w-full bg-ex-card2 border border-ex-border rounded-xl shadow-2xl z-50 max-h-56 overflow-y-auto">
                  {COUNTRIES.map(c => (
                    <button key={c.code} type="button"
                      className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-white/5 text-left"
                      onClick={() => { setCountry(c.name); setCountryOpen(false); }}
                    >
                      <span>{flagEmoji(c.code)}</span>
                      <span className="text-gray-300">{c.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Save */}
        <button type="submit" disabled={saving} className="btn-primary w-full py-3 font-bold text-sm">
          {saving ? t("saving") : t("save_button")}
        </button>

      </form>

      {/* KYC status card */}
      <div className="mt-5 bg-ex-card border border-ex-border rounded-2xl p-5">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4">{t("kyc_section")}</h2>
        {demoUser.kycStatus === "none" && (
          <Link href="/kyc" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-full bg-gray-800 border border-ex-border flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-gray-500" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-white">{t("kyc_not_submitted")}</p>
              <p className="text-xs text-gray-500">{t("kyc_not_submitted_desc")}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-gray-400 group-hover:translate-x-0.5 transition-all shrink-0" />
          </Link>
        )}
        {(demoUser.kycStatus === "under_review" || demoUser.kycStatus === "pending") && (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-300">{t("kyc_under_review")}</p>
              <p className="text-xs text-gray-500">{t("kyc_under_review_desc")}</p>
            </div>
          </div>
        )}
        {demoUser.kycStatus === "approved" && (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center shrink-0">
              <CheckCircle className="w-4 h-4 text-green-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-green-400">{t("kyc_verified")}</p>
              <p className="text-xs text-gray-500">{t("kyc_verified_desc")}</p>
            </div>
          </div>
        )}
        {demoUser.kycStatus === "rejected" && (
          <Link href="/kyc" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
              <XCircle className="w-4 h-4 text-red-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-red-400">{t("kyc_rejected")}</p>
              <p className="text-xs text-gray-500">{t("kyc_rejected_desc")}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-gray-400 group-hover:translate-x-0.5 transition-all shrink-0" />
          </Link>
        )}
      </div>

      {/* Security / password section */}
      <div className="mt-5 bg-ex-card border border-ex-border rounded-2xl p-5">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-4">Security</h2>

        {demoUser.isOauth ? (
          /* OAuth user: Create Password flow */
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-full bg-ex-yellow/10 border border-ex-yellow/20 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 text-ex-yellow" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Create a Password</p>
                <p className="text-xs text-gray-500">Set a password so you can also log in with email</p>
              </div>
            </div>

            {pwSection === "idle" && (
              <button
                onClick={handleSendOtp}
                disabled={pwLoading}
                className="w-full py-2.5 bg-ex-yellow/10 border border-ex-yellow/30 text-ex-yellow text-sm font-semibold rounded-xl hover:bg-ex-yellow/20 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {pwLoading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Sending...</> : <><Shield className="w-4 h-4" /> Send Verification Code</>}
              </button>
            )}

            {pwSection === "otp_sent" && (
              <form onSubmit={handleCreatePassword} className="space-y-3 mt-1">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">Verification Code (sent to {demoUser.email})</label>
                  <input
                    className="ex-input text-center text-xl font-num tracking-[0.3em] font-bold w-full"
                    type="text" inputMode="numeric" maxLength={6} placeholder="● ● ● ● ● ●"
                    value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ""))} autoFocus required
                  />
                  <div className="text-right mt-1">
                    <button type="button" onClick={handleSendOtp} disabled={resendCooldown > 0 || pwLoading}
                      className="text-xs text-ex-yellow hover:underline disabled:opacity-40 disabled:cursor-not-allowed">
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">New Password</label>
                  <div className="relative">
                    <input className="ex-input w-full pr-10" type={showPw ? "text" : "password"}
                      placeholder="Min. 8 characters" minLength={8}
                      value={newPw} onChange={e => setNewPw(e.target.value)} required />
                    <button type="button" onClick={() => setShowPw(s => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1.5">Confirm Password</label>
                  <input className="ex-input w-full" type={showPw ? "text" : "password"}
                    placeholder="Repeat new password" minLength={8}
                    value={confirmPw} onChange={e => setConfirmPw(e.target.value)} required />
                </div>
                <div className="flex gap-2 pt-1">
                  <button type="button" onClick={() => { setPwSection("idle"); setOtp(""); setNewPw(""); setConfirmPw(""); }}
                    className="flex-1 py-2.5 bg-white/5 border border-ex-border text-sm text-gray-400 font-semibold rounded-xl hover:bg-white/10 transition-colors">
                    Cancel
                  </button>
                  <button type="submit" disabled={pwLoading}
                    className="flex-1 py-2.5 btn-primary font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50">
                    {pwLoading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Setting...</> : "Create Password"}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* Regular user: Change Password flow */
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-full bg-white/5 border border-ex-border flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 text-gray-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Change Password</p>
                <p className="text-xs text-gray-500">Update your login password</p>
              </div>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Current Password</label>
                <div className="relative">
                  <input className="ex-input w-full pr-10" type={showPw ? "text" : "password"}
                    placeholder="Your current password"
                    value={currentPw} onChange={e => setCurrentPw(e.target.value)} required />
                  <button type="button" onClick={() => setShowPw(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">New Password</label>
                <input className="ex-input w-full" type={showPw ? "text" : "password"}
                  placeholder="Min. 8 characters" minLength={8}
                  value={newPw} onChange={e => setNewPw(e.target.value)} required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Confirm New Password</label>
                <input className="ex-input w-full" type={showPw ? "text" : "password"}
                  placeholder="Repeat new password" minLength={8}
                  value={confirmPw} onChange={e => setConfirmPw(e.target.value)} required />
              </div>
              <button type="submit" disabled={pwLoading}
                className="w-full py-2.5 btn-primary font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50">
                {pwLoading ? <><RefreshCw className="w-4 h-4 animate-spin" /> Updating...</> : "Update Password"}
              </button>
            </form>
          </div>
        )}
      </div>

    </div>
  );
}
