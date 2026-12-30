"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Shield, Lock, Eye, EyeOff, ArrowRight, RefreshCw, CheckCircle } from "lucide-react";
import { toast } from "sonner";

type Step = "email" | "otp" | "password" | "done";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep]           = useState<Step>("email");
  const [email, setEmail]         = useState("");
  const [otp, setOtp]             = useState("");
  const [newPw, setNewPw]         = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showPw, setShowPw]       = useState(false);
  const [loading, setLoading]     = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const startCooldown = () => {
    setResendCooldown(60);
    const id = setInterval(() => setResendCooldown(c => {
      if (c <= 1) { clearInterval(id); return 0; }
      return c - 1;
    }), 1000);
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res  = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Failed to send code"); return; }
      startCooldown();
      setStep("otp");
      toast.success("Verification code sent to your email");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) { toast.error("Enter the 6-digit code"); return; }
    setStep("password");
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setLoading(true);
    try {
      const res  = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error ?? "Failed to resend"); return; }
      startCooldown();
      toast.success("New code sent!");
    } catch {
      toast.error("Network error.");
    } finally {
      setLoading(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    if (newPw !== confirmPw) { toast.error("Passwords do not match"); return; }
    setLoading(true);
    try {
      const res  = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: otp, newPassword: newPw }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to reset password");
        if (data.error?.includes("expired") || data.error?.includes("attempts")) {
          setStep("otp");
          setOtp("");
        }
        return;
      }
      setStep("done");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (step === "done") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <div className="bg-ex-card border border-ex-border rounded-2xl p-8 text-center">
            <div className="w-16 h-16 bg-ex-green/10 rounded-full flex items-center justify-center mx-auto mb-5">
              <CheckCircle className="w-8 h-8 text-ex-green" />
            </div>
            <h2 className="text-2xl font-black mb-2">Password Reset!</h2>
            <p className="text-gray-400 text-sm mb-6">
              Your password has been updated. You can now log in with your new password.
            </p>
            <button onClick={() => router.push("/login")} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
              Go to Login <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (step === "password") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <div className="bg-ex-card border border-ex-border rounded-2xl p-8">
            <div className="w-14 h-14 bg-ex-yellow/10 rounded-2xl flex items-center justify-center mb-5">
              <Lock className="w-7 h-7 text-ex-yellow" />
            </div>
            <h2 className="text-2xl font-black mb-1">New Password</h2>
            <p className="text-gray-400 text-sm mb-6">Set a strong new password for your account.</p>
            <form onSubmit={handleSetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">New Password</label>
                <div className="relative">
                  <input
                    className="ex-input pr-10 w-full"
                    type={showPw ? "text" : "password"}
                    placeholder="Min. 8 characters"
                    minLength={8}
                    value={newPw}
                    onChange={e => setNewPw(e.target.value)}
                    autoFocus
                    required
                  />
                  <button type="button" onClick={() => setShowPw(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Confirm Password</label>
                <input
                  className="ex-input w-full"
                  type={showPw ? "text" : "password"}
                  placeholder="Repeat new password"
                  minLength={8}
                  value={confirmPw}
                  onChange={e => setConfirmPw(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
                {loading ? <><RefreshCw className="w-4 h-4 animate-spin inline mr-2" />Setting...</> : "Set New Password"}
              </button>
              <button type="button" onClick={() => setStep("otp")}
                className="text-xs text-gray-500 hover:text-gray-300 w-full text-center transition-colors">
                Back
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (step === "otp") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <div className="bg-ex-card border border-ex-border rounded-2xl p-8">
            <div className="w-14 h-14 bg-ex-green/10 rounded-2xl flex items-center justify-center mb-5">
              <Shield className="w-7 h-7 text-ex-green" />
            </div>
            <h2 className="text-2xl font-black mb-1">Check Your Email</h2>
            <p className="text-gray-400 text-sm mb-6">
              We sent a 6-digit code to <strong className="text-white">{email}</strong>. Enter it below.
            </p>
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <input
                className="ex-input text-center text-2xl font-num tracking-[0.4em] font-bold"
                type="text" inputMode="numeric" maxLength={6} placeholder="● ● ● ● ● ●"
                autoComplete="one-time-code"
                value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ""))} autoFocus required
              />
              <button type="submit" className="btn-primary w-full py-3" disabled={loading || otp.length < 6}>
                Verify Code
              </button>
              <div className="text-center">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendCooldown > 0 || loading}
                  className="text-xs text-ex-yellow hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
                </button>
              </div>
              <button type="button" onClick={() => setStep("email")}
                className="text-xs text-gray-500 hover:text-gray-300 w-full text-center transition-colors">
                Use a different email
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="bg-ex-card border border-ex-border rounded-2xl p-8">
          <div className="w-14 h-14 bg-ex-yellow/10 rounded-2xl flex items-center justify-center mb-5">
            <Mail className="w-7 h-7 text-ex-yellow" />
          </div>
          <h2 className="text-2xl font-black mb-1">Forgot Password?</h2>
          <p className="text-gray-400 text-sm mb-6">
            Enter your account email and we will send you a verification code to reset your password.
          </p>
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1.5">Email Address</label>
              <input
                className="ex-input w-full"
                type="email" required autoComplete="email"
                placeholder="you@example.com"
                value={email} onChange={e => setEmail(e.target.value)}
                autoFocus
              />
            </div>
            <button type="submit" className="btn-primary w-full py-3 flex items-center justify-center gap-2" disabled={loading}>
              {loading ? <><RefreshCw className="w-4 h-4 animate-spin" />Sending...</> : <>Send Code <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-5">
            Remembered it?{" "}
            <Link href="/login" className="text-ex-yellow hover:underline font-semibold">
              Back to Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
