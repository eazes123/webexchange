"use client";
import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  Shield, User, FileText, Camera, Home, CheckCircle,
  Upload, ArrowRight, AlertCircle, Lock, Loader2, X, Monitor, Clock,
} from "lucide-react";
import { COUNTRIES, flagEmoji } from "@/lib/countries";

const LivenessCheck = dynamic(() => import("@/components/kyc/LivenessCheck"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
      <Loader2 className="w-5 h-5 animate-spin" />
      <span className="text-sm">Loading liveness check…</span>
    </div>
  ),
});

const STEPS = [
  { id: 1, label: "Personal",  icon: User },
  { id: 2, label: "ID Doc",    icon: FileText },
  { id: 3, label: "Selfie",    icon: Camera },
  { id: 4, label: "Address",   icon: Home },
  { id: 5, label: "Review",    icon: CheckCircle },
];

const DOC_TYPES = ["Passport", "National ID Card", "Driver's License"];

function UploadBtn({
  id, label, value, onChange, capture, required = true,
}: {
  id: string; label: string; value: File | null;
  onChange: (f: File | null) => void;
  capture?: "user" | "environment";
  required?: boolean;
}) {
  return (
    <div>
      <p className="text-sm font-semibold text-gray-300 mb-2">{label}{required ? " *" : ""}</p>
      <div
        onClick={() => document.getElementById(id)?.click()}
        className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all ${
          value
            ? "border-[#0ecb81]/50 bg-[#0ecb81]/5"
            : "border-[#2a2a2a] hover:border-[#f0b90b]/40"
        }`}
      >
        {value ? (
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-[#0ecb81] shrink-0" />
            <span className="text-sm font-semibold text-[#0ecb81] flex-1 text-left truncate">{value.name}</span>
            <button
              type="button"
              onClick={e => { e.stopPropagation(); onChange(null); }}
              className="w-6 h-6 rounded-full bg-ex-border flex items-center justify-center"
            >
              <X className="w-3 h-3 text-gray-400" />
            </button>
          </div>
        ) : (
          <>
            <Upload className="w-6 h-6 text-gray-500 mx-auto mb-2" />
            <p className="text-sm text-white font-semibold">Tap to {capture ? "take photo" : "upload"}</p>
            <p className="text-xs text-gray-500 mt-1">JPG or PNG</p>
          </>
        )}
        <input
          id={id}
          type="file"
          accept="image/*"
          capture={capture}
          className="hidden"
          onChange={e => onChange(e.target.files?.[0] || null)}
        />
      </div>
    </div>
  );
}

export default function KycMobilePage() {
  const [token, setToken]       = useState<string | null>(null);
  const [validating, setValidating] = useState(true);
  const [expired, setExpired]   = useState(false);
  const [step, setStep]         = useState(1);
  const [loading, setLoading]   = useState(false);
  const [done, setDone]         = useState(false);
  const [err, setErr]           = useState("");
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const [livenessMode, setLivenessMode]   = useState<"idle" | "active" | "done">("idle");
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: "", dob: "", nationality: "", address: "",
    docType: "Passport",
    docFront:   null as File | null,
    docBack:    null as File | null,
    selfie:     null as File | null,
    addressDoc: null as File | null,
  });

  const showToast = useCallback((msg: string, ok = false) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t");
    if (!t) { setExpired(true); setValidating(false); return; }

    fetch(`/api/kyc/mobile-link?token=${encodeURIComponent(t)}`)
      .then(r => r.json())
      .then(d => {
        if (!d.valid) { setExpired(true); return; }

        // 1. Base: pre-fill from user account (fullName, nationality from country)
        setForm(prev => ({
          ...prev,
          fullName:    d.fullName    || prev.fullName,
          nationality: d.nationality || prev.nationality,
        }));

        // 2. Override with localStorage draft if present (user may have typed different values)
        try {
          const saved = localStorage.getItem("kyc_mobile_" + t);
          if (saved) {
            const draft = JSON.parse(saved) as {
              step?: number; fullName?: string; dob?: string;
              nationality?: string; address?: string; docType?: string;
            };
            if (draft.step && draft.step > 1) setStep(Math.min(draft.step, 4));
            setForm(prev => ({
              ...prev,
              fullName:    draft.fullName    || prev.fullName,
              dob:         draft.dob         || prev.dob,
              nationality: draft.nationality || prev.nationality,
              address:     draft.address     || prev.address,
              docType:     draft.docType     || prev.docType,
            }));
          }
        } catch {}

        setToken(t);
      })
      .catch(() => setExpired(true))
      .finally(() => setValidating(false));
  }, []);

  const compressImage = (file: File, maxPx: number, quality: number): Promise<File> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
        const w = Math.round(img.width  * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          blob => resolve(blob ? new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }) : file),
          "image/jpeg", quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = URL.createObjectURL(file);
    });

  const uploadFile = async (file: File, type: string): Promise<string | null> => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("type", type);
    fd.append("kycToken", token!);
    const r = await fetch("/api/kyc/mobile-upload", { method: "POST", body: fd });
    if (!r.ok) return null;
    const d = await r.json();
    return d.url ?? null;
  };

  const handleNext = async () => {
    setErr("");
    if (step === 1) {
      if (!form.fullName.trim())    { showToast("Full name required"); return; }
      if (!form.dob)                { showToast("Date of birth required"); return; }
      if (!form.nationality.trim()) { showToast("Nationality required"); return; }
      if (!form.address.trim())     { showToast("Home address required"); return; }
      const dob = new Date(form.dob);
      const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
      if (isNaN(dob.getTime()) || age < 18) { showToast("Must be at least 18 years old"); return; }
    }
    if (step === 2 && !form.docFront)   { showToast("Please upload front of your ID"); return; }
    if (step === 3 && !form.selfie)     { showToast("Please complete the liveness check"); return; }
    if (step === 4 && !form.addressDoc) { showToast("Please upload proof of address"); return; }

    if (step < 5) {
      try {
        localStorage.setItem("kyc_mobile_" + token, JSON.stringify({
          step:        step + 1,
          fullName:    form.fullName,
          dob:         form.dob,
          nationality: form.nationality,
          address:     form.address,
          docType:     form.docType,
        }));
      } catch {}
      setStep(s => s + 1);
      return;
    }

    if (!form.fullName.trim() || !form.dob || !form.nationality.trim() || !form.address.trim()) {
      setErr("Personal information is incomplete. Go back to Step 1."); return;
    }
    if (!form.docFront)   { setErr("ID document is missing. Go back to Step 2."); return; }
    if (!form.selfie)     { setErr("Selfie is missing. Go back to Step 3."); return; }
    if (!form.addressDoc) { setErr("Proof of address is missing. Go back to Step 4."); return; }

    setLoading(true);
    try {
      const [selfieUrl, docFrontUrl, docBackUrl, addressDocUrl] = await Promise.all([
        form.selfie     ? compressImage(form.selfie,     1280, 0.88).then(f => uploadFile(f, "selfie"))  : Promise.resolve(null),
        form.docFront   ? compressImage(form.docFront,   1920, 0.82).then(f => uploadFile(f, "front"))   : Promise.resolve(null),
        form.docBack    ? compressImage(form.docBack,    1920, 0.82).then(f => uploadFile(f, "back"))    : Promise.resolve(null),
        form.addressDoc ? compressImage(form.addressDoc, 1920, 0.82).then(f => uploadFile(f, "address")) : Promise.resolve(null),
      ]);

      if (!selfieUrl)    { setErr("Selfie upload failed. Please go back and retake."); return; }
      if (!docFrontUrl)  { setErr("ID document upload failed. Please go back and re-upload."); return; }
      if (!addressDocUrl){ setErr("Address document upload failed. Please go back and re-upload."); return; }

      const res = await fetch("/api/kyc/mobile-submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kycToken: token,
          fullName: form.fullName, dob: form.dob,
          nationality: form.nationality, address: form.address,
          idType: form.docType,
          selfieUrl, docFrontUrl, docBackUrl, addressDocUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setErr(data.error ?? "Submission failed. Please try again."); return; }
      try { localStorage.removeItem("kyc_mobile_" + token); } catch {}
      setDone(true);
    } catch {
      setErr("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── Validating ──────────────────────────────────────────────────────────────
  if (validating) return (
    <div className="min-h-screen bg-ex-bg flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-[#f0b90b] animate-spin" />
    </div>
  );

  // ── Expired / invalid ───────────────────────────────────────────────────────
  if (expired) return (
    <div className="min-h-screen bg-ex-bg flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-full bg-red-500/10 border-2 border-red-500/20 flex items-center justify-center mb-4">
        <AlertCircle className="w-8 h-8 text-red-400" />
      </div>
      <h1 className="text-xl font-black text-white mb-2">Link Expired</h1>
      <p className="text-sm text-gray-400 max-w-xs">
        This QR code has expired or is invalid. Ask the person on the PC to generate a new QR code.
      </p>
    </div>
  );

  // ── Done ────────────────────────────────────────────────────────────────────
  if (done) return (
    <div className="min-h-screen bg-ex-bg flex flex-col items-center justify-center p-6 text-center space-y-5">
      <div className="w-20 h-20 rounded-full bg-[#0ecb81]/15 border-2 border-[#0ecb81]/30 flex items-center justify-center">
        <CheckCircle className="w-10 h-10 text-[#0ecb81]" />
      </div>
      <div>
        <h1 className="text-2xl font-black text-white mb-2">KYC Submitted!</h1>
        <p className="text-gray-400 text-sm max-w-xs mx-auto leading-relaxed">
          Your documents are under review. You can close this tab and go back to your computer. The page there will update automatically.
        </p>
      </div>
      <div className="flex items-center gap-2 bg-ex-card border border-ex-border rounded-xl px-4 py-3 text-xs text-gray-500">
        <Monitor className="w-4 h-4 text-[#58a6ff] shrink-0" />
        Continue on your PC or laptop
      </div>
    </div>
  );

  // ── KYC Form ────────────────────────────────────────────────────────────────
  const pct = Math.round(((step - 1) / STEPS.length) * 100);

  return (
    <div className="min-h-screen bg-ex-bg text-white" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 left-4 right-4 z-50 text-sm font-semibold px-4 py-3 rounded-xl shadow-lg text-center transition-all ${
          toast.ok ? "bg-[#0ecb81] text-black" : "bg-[#f6465d] text-white"
        }`}>
          {toast.msg}
        </div>
      )}

      {/* Logo header - centered, no menu, no nav */}
      <div className="flex flex-col items-center pt-10 pb-5 px-4">
        <div className="w-12 h-12 rounded-2xl bg-[#f0b90b] flex items-center justify-center mb-3 shadow-lg shadow-[#f0b90b]/20">
          <Shield className="w-6 h-6 text-black" />
        </div>
        <span className="text-xl font-black text-white tracking-tight">GROXchange</span>
        <span className="text-xs text-gray-500 mt-0.5">Identity Verification</span>
      </div>

      {/* Progress bar */}
      <div className="px-4 pb-2">
        <div className="flex items-center gap-2 mb-2">
          <div className="flex-1 h-1.5 bg-ex-border rounded-full overflow-hidden">
            <div
              className="h-full bg-[#f0b90b] rounded-full transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[10px] text-gray-500 shrink-0">Step {step}/{STEPS.length}</span>
        </div>
        {/* Step dots */}
        <div className="flex gap-1">
          {STEPS.map(s => (
            <div key={s.id} className={`flex-1 h-1 rounded-full transition-colors ${
              step > s.id ? "bg-[#0ecb81]" : step === s.id ? "bg-[#f0b90b]" : "bg-ex-border"
            }`} />
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="px-4 pb-28 pt-4 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          {(() => { const Icon = STEPS[step - 1].icon; return <Icon className="w-5 h-5 text-[#f0b90b]" />; })()}
          <h2 className="text-lg font-black">{STEPS[step - 1].label}</h2>
        </div>

        {/* Step 1: Personal Info */}
        {step === 1 && (
          <div className="space-y-3">
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-1.5">Full Name *</label>
              <input
                type="text"
                placeholder="John Doe"
                value={form.fullName}
                onChange={e => setForm(d => ({ ...d, fullName: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-ex-card2 border border-ex-border text-white placeholder-gray-600 text-sm outline-none focus:border-[#f0b90b]/50"
              />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-1.5">Date of Birth *</label>
              <input
                type="date"
                min="1920-01-01"
                max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split("T")[0]}
                value={form.dob}
                onChange={e => setForm(d => ({ ...d, dob: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-ex-card2 border border-ex-border text-white text-sm outline-none focus:border-[#f0b90b]/50"
              />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-1.5">Nationality *</label>
              <select
                value={form.nationality}
                onChange={e => setForm(d => ({ ...d, nationality: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-ex-card2 border border-ex-border text-white text-sm outline-none focus:border-[#f0b90b]/50 appearance-none"
              >
                <option value="">Select nationality</option>
                {COUNTRIES.map(c => (
                  <option key={c.code} value={c.name}>
                    {flagEmoji(c.code)} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-1.5">Home Address *</label>
              <input
                type="text"
                placeholder="123 Main St, New York"
                value={form.address}
                onChange={e => setForm(d => ({ ...d, address: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-ex-card2 border border-ex-border text-white placeholder-gray-600 text-sm outline-none focus:border-[#f0b90b]/50"
              />
            </div>
          </div>
        )}

        {/* Step 2: ID Document */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-1.5">Document Type *</label>
              <select
                value={form.docType}
                onChange={e => setForm(d => ({ ...d, docType: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl bg-ex-card2 border border-ex-border text-white text-sm outline-none"
              >
                {DOC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <UploadBtn id="m-docFront" label="Front Side"
              value={form.docFront} onChange={f => setForm(d => ({ ...d, docFront: f }))} />
            <UploadBtn id="m-docBack" label="Back Side" required={false}
              value={form.docBack} onChange={f => setForm(d => ({ ...d, docBack: f }))} />
          </div>
        )}

        {/* Step 3: Selfie - AI Liveness Check */}
        {step === 3 && (
          <div className="space-y-4">
            {livenessMode === "active" && (
              <LivenessCheck
                onComplete={blob => {
                  const url = URL.createObjectURL(blob);
                  const file = new File([blob], `selfie-${Date.now()}.jpg`, { type: "image/jpeg" });
                  setForm(d => ({ ...d, selfie: file }));
                  setSelfiePreview(url);
                  setLivenessMode("done");
                  showToast("Liveness check passed!", true);
                }}
                onCancel={() => setLivenessMode("idle")}
              />
            )}

            {livenessMode !== "active" && (
              <>
                {/* Selfie preview after liveness done */}
                {livenessMode === "done" && selfiePreview && (
                  <div className="relative rounded-2xl overflow-hidden border border-[#0ecb81]/30">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={selfiePreview} alt="Selfie" className="w-full max-h-60 object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-[#0ecb81] text-black text-xs font-bold px-3 py-1 rounded-full">
                      <CheckCircle className="w-3 h-3" /> Liveness Verified
                    </div>
                  </div>
                )}

                {/* Info card when idle */}
                {livenessMode === "idle" && (
                  <div className="bg-ex-card2 border border-ex-border rounded-2xl p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#f0b90b]/10 border border-[#f0b90b]/20 flex items-center justify-center shrink-0 mt-0.5">
                        <Shield className="w-5 h-5 text-[#f0b90b]" />
                      </div>
                      <div>
                        <p className="font-bold text-white text-sm">AI Liveness Check</p>
                        <p className="text-xs text-gray-500 mt-0.5">Follow 3 on-screen instructions to verify you&apos;re a real person</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {[
                        { icon: "←→", label: "Head movements" },
                        { icon: "👁",  label: "Blink detection" },
                        { icon: "📸",  label: "Auto selfie" },
                      ].map(f => (
                        <div key={f.label} className="bg-ex-card rounded-xl p-2.5 text-center border border-ex-border">
                          <div className="text-lg mb-1">{f.icon}</div>
                          <div className="text-[10px] text-gray-500 leading-tight">{f.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Launch / redo button */}
                <button
                  type="button"
                  onClick={() => setLivenessMode("active")}
                  className="w-full border-2 border-[#f0b90b]/40 rounded-2xl p-5 text-center hover:bg-[#f0b90b]/5 hover:border-[#f0b90b]/60 transition-all"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#f0b90b]/10 flex items-center justify-center mx-auto mb-2.5">
                    <Camera className="w-6 h-6 text-[#f0b90b]" />
                  </div>
                  <p className="font-bold text-white text-sm">
                    {livenessMode === "done" ? "Redo Liveness Check" : "Start Liveness Check"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {livenessMode === "done"
                      ? "Retake if you want a better photo"
                      : "AI-verified, most secure method"}
                  </p>
                </button>

                <div className="flex items-center justify-center gap-2 text-xs text-[#0ecb81]">
                  <Lock className="w-3 h-3" />
                  All biometric data is processed locally, never shared with third parties
                </div>
              </>
            )}
          </div>
        )}

        {/* Step 4: Proof of Address */}
        {step === 4 && (
          <div className="space-y-4">
            <div className="bg-ex-card2 border border-ex-border rounded-2xl p-4 space-y-1.5">
              <p className="text-xs font-bold text-white uppercase tracking-wide mb-2">Accepted documents</p>
              {[
                "Utility bill (electricity, water, gas)",
                "Bank statement",
                "Government letter",
                "Dated within last 3 months",
              ].map(t => (
                <div key={t} className="flex items-start gap-2 text-xs text-gray-400">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#f0b90b] mt-1.5 shrink-0" />
                  {t}
                </div>
              ))}
            </div>
            <UploadBtn id="m-addressDoc" label="Proof of Address"
              value={form.addressDoc} onChange={f => setForm(d => ({ ...d, addressDoc: f }))} />
          </div>
        )}

        {/* Step 5: Review */}
        {step === 5 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: "Full Name",     value: form.fullName    || "-", ok: !!form.fullName },
                { label: "Date of Birth", value: form.dob         || "-", ok: !!form.dob },
                { label: "Nationality",   value: form.nationality || "-", ok: !!form.nationality },
                { label: "ID Type",       value: form.docType,              ok: true },
                { label: "Front ID",      value: form.docFront  ? "✓ Ready" : "✗ Missing", ok: !!form.docFront },
                { label: "Selfie",        value: form.selfie    ? "✓ Verified" : "✗ Missing", ok: !!form.selfie },
                { label: "Proof of Addr", value: form.addressDoc? "✓ Ready" : "✗ Missing", ok: !!form.addressDoc },
                { label: "Home Address",  value: form.address   || "-", ok: !!form.address },
              ].map(r => (
                <div key={r.label} className={`bg-ex-card2 border rounded-xl p-3 ${r.ok ? "border-ex-border" : "border-[#f6465d]/40 bg-[#f6465d]/5"}`}>
                  <div className="text-[9px] text-gray-500 font-semibold uppercase tracking-wide mb-1">{r.label}</div>
                  <div className={`text-sm font-semibold truncate ${r.ok ? "text-white" : "text-[#f6465d]"}`}>{r.value}</div>
                </div>
              ))}
            </div>
            {(!form.docFront || !form.selfie || !form.addressDoc) && (
              <div className="bg-[#f6465d]/10 border border-[#f6465d]/30 rounded-xl p-3 text-sm text-[#f6465d] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                Some required items are missing. Go back and complete all steps.
              </div>
            )}
            <div className="bg-[#f0b90b]/8 border border-[#f0b90b]/25 rounded-xl p-3 text-xs text-[#f0b90b] flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" />
              KYC review takes 24–48 hours. You&apos;ll be notified once complete.
            </div>
            {err && (
              <div className="bg-[#f6465d]/10 border border-[#f6465d]/30 rounded-xl p-3 text-sm text-[#f6465d]">{err}</div>
            )}
          </div>
        )}
      </div>

      {/* Fixed bottom nav - no footer, just nav buttons */}
      <div className="fixed bottom-0 left-0 right-0 bg-ex-bg/95 backdrop-blur border-t border-ex-border p-4 flex gap-3">
        {step > 1 && (
          <button
            type="button"
            onClick={() => { setErr(""); setStep(s => s - 1); }}
            className="flex-1 py-3.5 rounded-2xl bg-ex-card2 border border-ex-border text-sm font-semibold text-gray-300"
          >
            ← Back
          </button>
        )}
        <button
          type="button"
          onClick={handleNext}
          disabled={loading || (step === 5 && (!form.docFront || !form.selfie || !form.addressDoc))}
          className="flex-1 py-3.5 rounded-2xl bg-[#f0b90b] text-black font-black text-sm flex items-center justify-center gap-2 disabled:opacity-40"
        >
          {loading
            ? <Loader2 className="w-5 h-5 animate-spin" />
            : step < 5
              ? <><span>Continue</span><ArrowRight className="w-4 h-4" /></>
              : "Submit KYC →"
          }
        </button>
      </div>
    </div>
  );
}
