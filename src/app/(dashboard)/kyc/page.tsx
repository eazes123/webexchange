"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Shield, User, FileText, Camera, Home, CheckCircle,
  Upload, ArrowRight, Clock, RefreshCw, X, BadgeCheck,
  AlertCircle, Lock, Sparkles, Info, Loader2,
  Smartphone, Copy, Check, Monitor,
} from "lucide-react";
import { COUNTRIES, flagEmoji } from "@/lib/countries";
import { QRCodeSVG } from "qrcode.react";
import { useStore } from "@/lib/store";
import { gtmEvent } from "@/lib/gtm";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";

function LivenessCheckLoading() {
  const t = useTranslations("kyc");
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
      <Loader2 className="w-5 h-5 animate-spin" />
      <span className="text-sm">{t("loading_liveness")}</span>
    </div>
  );
}

const LivenessCheck = dynamic(() => import("@/components/kyc/LivenessCheck"), {
  ssr: false,
  loading: LivenessCheckLoading,
});

const STEP_ICONS = [User, FileText, Camera, Home, CheckCircle];

function UploadZone({
  id, label, required = true, accepted = ".jpg,.jpeg,.png,.pdf",
  value, onChange, hint,
}: {
  id: string; label: string; required?: boolean; accepted?: string;
  value: File | null; onChange: (f: File | null) => void; hint?: string;
}) {
  const t = useTranslations("kyc");
  return (
    <div>
      <label className="text-sm font-semibold text-gray-300 block mb-2">{label}{required ? " *" : ""}</label>
      <div
        onClick={() => document.getElementById(id)?.click()}
        className={`relative border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
          value
            ? "border-[#0ecb81]/50 bg-[#0ecb81]/5"
            : "border-ex-border hover:border-[#f0b90b]/40 hover:bg-[#f0b90b]/3"
        }`}
      >
        {value ? (
          <div className="flex items-center justify-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0ecb81]/15 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-[#0ecb81]" />
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold text-[#0ecb81]">{t("uploaded_label")}</p>
              <p className="text-xs text-gray-500 truncate max-w-[180px]">{value.name}</p>
            </div>
            <button
              type="button"
              onClick={e => { e.stopPropagation(); onChange(null); }}
              className="ml-auto w-7 h-7 rounded-full bg-ex-card2 flex items-center justify-center hover:bg-[#f6465d]/20 transition-colors"
            >
              <X className="w-3.5 h-3.5 text-gray-400" />
            </button>
          </div>
        ) : (
          <>
            <div className="w-12 h-12 rounded-2xl bg-ex-card2 border border-ex-border flex items-center justify-center mx-auto mb-3">
              <Upload className="w-5 h-5 text-gray-500" />
            </div>
            <p className="text-sm font-semibold text-white mb-1">{t("click_to_upload")}</p>
            <p className="text-xs text-gray-500">{hint ?? t("upload_hint")}</p>
          </>
        )}
        <input id={id} type="file" className="hidden" accept={accepted}
          onChange={e => onChange(e.target.files?.[0] || null)} />
      </div>
    </div>
  );
}

export default function KycPage() {
  const t = useTranslations("kyc");
  const router = useRouter();
  const { demoUser, setKycStatus } = useStore();

  const STEPS = [
    { id: 1, label: t("step1_label"), icon: STEP_ICONS[0], title: t("step1_title") },
    { id: 2, label: t("step2_label"), icon: STEP_ICONS[1], title: t("step2_title") },
    { id: 3, label: t("step3_label"), icon: STEP_ICONS[2], title: t("step3_title") },
    { id: 4, label: t("step4_label"), icon: STEP_ICONS[3], title: t("step4_title") },
    { id: 5, label: t("step5_label"), icon: STEP_ICONS[4], title: t("step5_title") },
  ];
  const DOC_TYPES = [t("passport"), t("national_id"), t("drivers_license")];
  const [step, setStep] = useState(demoUser.kycStatus === "approved" ? 5 : 1);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(
    demoUser.kycStatus !== "none" && demoUser.kycStatus !== "rejected"
  );
  const [resubmitting, setResubmitting] = useState(false);

  const [formData, setFormData] = useState({
    fullName: demoUser.name || "", dob: "", nationality: "",
    address: "",
    docType: "Passport", docFront: null as File | null, docBack: null as File | null,
    selfie: null as File | null, addressDoc: null as File | null,
  });

  // ── Draft key (per-user) ────────────────────────────────────────────────────
  const draftKey = "kyc_draft_" + (demoUser.uid != null ? String(demoUser.uid) : (demoUser.email || "guest"));

  // Restore draft from localStorage on mount
  useEffect(() => {
    if (submitted) return;
    try {
      const saved = localStorage.getItem(draftKey);
      if (!saved) return;
      const d = JSON.parse(saved) as {
        step?: number; fullName?: string; dob?: string;
        nationality?: string; address?: string; docType?: string;
      };
      if (d.step && d.step > 1) {
        setStep(Math.min(d.step, 4));
        toast.info("Draft restored. Please re-upload any files.", { duration: 4000 });
      }
      setFormData(prev => ({
        ...prev,
        fullName:    d.fullName    || prev.fullName,
        dob:         d.dob         || "",
        nationality: d.nationality || "",
        address:     d.address     || "",
        docType:     d.docType     || prev.docType,
      }));
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraMode, setCameraMode] = useState<"idle" | "active" | "captured">("idle");
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [livenessMode, setLivenessMode] = useState<"idle" | "active" | "done">("idle");
  const [isDesktop, setIsDesktop] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [qrDismissed, setQrDismissed] = useState(false);
  const [qrCopied, setQrCopied] = useState(false);
  const [mobileDone, setMobileDone] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (step !== 3) {
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
      if (cameraMode === "active") setCameraMode("idle");
    }
  }, [step]);

  // Desktop QR handoff + status polling
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.innerWidth < 768) return;
    setIsDesktop(true);
    if (demoUser.kycStatus !== "none" && demoUser.kycStatus !== "rejected") return;

    fetch("/api/kyc/mobile-link", { method: "POST" })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.token) setQrUrl(`${window.location.origin}/kyc-mobile?t=${d.token}`);
      })
      .catch(() => {});

    pollingRef.current = setInterval(() => {
      fetch("/api/kyc")
        .then(r => r.ok ? r.json() : null)
        .then(d => {
          if (!d) return;
          if (d.kycStatus === "under_review" || d.kycStatus === "approved") {
            clearInterval(pollingRef.current!);
            setKycStatus(d.kycStatus);
            toast.success("KYC submitted from your phone!");
            setTimeout(() => router.push("/dashboard"), 1500);
          }
        })
        .catch(() => {});
    }, 5000);

    return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      setCameraMode("active");
    } catch {
      toast.error("Camera access denied. Please allow camera or upload a photo instead.");
    }
  };

  const stopCamera = () => { streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; };

  const capturePhoto = () => {
    const video = videoRef.current; const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640; canvas.height = video.videoHeight || 480;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    canvas.toBlob(blob => {
      if (!blob) return;
      const file = new File([blob], `selfie-${Date.now()}.jpg`, { type: "image/jpeg" });
      const url = URL.createObjectURL(blob);
      setFormData(d => ({ ...d, selfie: file }));
      setSelfiePreview(url); stopCamera(); setCameraMode("captured");
    }, "image/jpeg", 0.9);
  };

  const retakePhoto = () => {
    if (selfiePreview) URL.revokeObjectURL(selfiePreview);
    setSelfiePreview(null); setFormData(d => ({ ...d, selfie: null })); setCameraMode("idle");
  };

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

  const handleNext = async () => {
    if (step === 1) {
      if (!formData.fullName.trim())    { toast.error(t("err_full_name_required"));  return; }
      if (!formData.dob)                { toast.error(t("err_dob_required"));        return; }
      if (!formData.nationality.trim()) { toast.error(t("err_nationality_required")); return; }
      if (!formData.address.trim())     { toast.error(t("err_address_required"));    return; }
      const dob = new Date(formData.dob);
      const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
      if (isNaN(dob.getTime()) || age < 18) { toast.error(t("err_min_age")); return; }
    }
    if (step === 2 && !formData.docFront)  { toast.error(t("err_upload_id_front")); return; }
    if (step === 3 && !formData.selfie)    { toast.error(t("err_upload_selfie"));   return; }
    if (step === 4 && !formData.addressDoc){ toast.error(t("err_upload_address"));  return; }

    if (step < 5) {
      // Save draft after each validated step
      try {
        localStorage.setItem(draftKey, JSON.stringify({
          step:        step + 1,
          fullName:    formData.fullName,
          dob:         formData.dob,
          nationality: formData.nationality,
          address:     formData.address,
          docType:     formData.docType,
        }));
      } catch {}
      setStep(s => s + 1);
      return;
    }

    if (!formData.fullName.trim() || !formData.dob || !formData.nationality.trim() || !formData.address.trim()) {
      toast.error(t("err_incomplete_personal")); return;
    }
    if (!formData.docFront)  { toast.error(t("err_missing_id"));      return; }
    if (!formData.selfie)    { toast.error(t("err_missing_selfie"));   return; }
    if (!formData.addressDoc){ toast.error(t("err_missing_address")); return; }

    setLoading(true);
    try {
      // Helper to upload a file to /api/kyc/upload
      const uploadDoc = async (file: File, type: string): Promise<string | null> => {
        try {
          const fd = new FormData();
          fd.append("file", file);
          fd.append("type", type);
          const r = await fetch("/api/kyc/upload", { method: "POST", body: fd });
          if (r.ok) { const d = await r.json(); return d.url ?? null; }
        } catch {}
        return null;
      };

      // Upload selfie (compress to 1280px, 88% quality)
      let selfieUrl: string | null = null;
      if (formData.selfie) {
        try {
          const compressed = await compressImage(formData.selfie, 1280, 0.88);
          const fd = new FormData();
          fd.append("file", compressed);
          const r = await fetch("/api/kyc/selfie", { method: "POST", body: fd });
          if (r.ok) { const d = await r.json(); selfieUrl = d.url ?? null; }
        } catch {}
      }

      // Compress docs to 1920px, 82% quality, then upload in parallel
      const [docFrontUrl, docBackUrl, addressDocUrl] = await Promise.all([
        formData.docFront   ? compressImage(formData.docFront,   1920, 0.82).then(f => uploadDoc(f, "front"))   : Promise.resolve(null),
        formData.docBack    ? compressImage(formData.docBack,    1920, 0.82).then(f => uploadDoc(f, "back"))    : Promise.resolve(null),
        formData.addressDoc ? compressImage(formData.addressDoc, 1920, 0.82).then(f => uploadDoc(f, "address")) : Promise.resolve(null),
      ]);

      if (!selfieUrl)    { toast.error(t("err_missing_selfie"));   return; }
      if (!docFrontUrl)  { toast.error(t("err_missing_id"));       return; }
      if (!addressDocUrl){ toast.error(t("err_missing_address"));  return; }

      const res = await fetch("/api/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: 5, fullName: formData.fullName, dob: formData.dob,
          address: formData.address, idType: formData.docType,
          nationality: formData.nationality,
          selfieUrl, docFrontUrl, docBackUrl, addressDocUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) { toast.error(data.error); return; }
      setKycStatus("under_review"); setSubmitted(true);
      try { localStorage.removeItem(draftKey); } catch {}
      gtmEvent("kyc_submitted");
      toast.success("KYC submitted! Under review. Usually 24-48 hours.");
      if (!isDesktop) { setMobileDone(true); return; }
      router.push("/dashboard");
    } catch {
      toast.error(t("err_submit_failed"));
    } finally {
      setLoading(false);
    }
  };

  // ── Mobile done state (submitted via phone) ─────────────────────────────────
  if (mobileDone) return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full flex flex-col items-center justify-center min-h-[70vh] text-center space-y-4">
      <div className="w-20 h-20 rounded-full bg-[#0ecb81]/15 border-2 border-[#0ecb81]/30 flex items-center justify-center">
        <CheckCircle className="w-10 h-10 text-[#0ecb81]" />
      </div>
      <div>
        <h1 className="text-2xl font-black text-white mb-2">{t("mobile_submitted_title")}</h1>
        <p className="text-gray-400 text-sm max-w-xs mx-auto leading-relaxed">
          {t("mobile_submitted_desc")}
        </p>
      </div>
      <div className="flex items-center gap-2 bg-ex-card border border-ex-border rounded-xl px-4 py-2.5 text-xs text-gray-500">
        <Monitor className="w-4 h-4 text-[#58a6ff] shrink-0" />
        {t("continue_on_pc")}
      </div>
    </div>
  );

  // ── Approved state ──────────────────────────────────────────────────────────
  if (demoUser.kycStatus === "approved") return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full space-y-4">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-ex-border bg-ex-card">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,_#0ecb8122_0%,_transparent_60%)] pointer-events-none" />
        <div className="relative p-8 text-center">
          <div className="inline-flex items-center gap-2 bg-[#0ecb81]/10 border border-[#0ecb81]/30 rounded-full px-4 py-1.5 text-xs font-bold text-[#0ecb81] mb-5">
            <Sparkles className="w-3 h-3" /> {t("identity_verified_badge")}
          </div>
          <div className="w-20 h-20 rounded-full bg-[#0ecb81]/15 border-2 border-[#0ecb81]/30 flex items-center justify-center mx-auto mb-4">
            <BadgeCheck className="w-10 h-10 text-[#0ecb81]" />
          </div>
          <h1 className="text-3xl font-black text-white mb-2">{t("kyc_approved_title")}</h1>
          <p className="text-gray-400 text-sm max-w-sm mx-auto">{t("kyc_approved_desc")}</p>
        </div>
      </div>

      {/* Detail tiles */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: t("full_name_label"),  value: demoUser.name,                        icon: User },
          { label: t("status_field"),     value: t("status_verified"),                 icon: BadgeCheck },
          { label: t("verified_on"),      value: new Date().toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}), icon: Clock },
          { label: t("id_type_label"),    value: t("government_id"),                   icon: FileText },
        ].map(r => (
          <div key={r.label} className="bg-ex-card border border-ex-border rounded-2xl p-4">
            <div className="flex items-center gap-2 text-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">
              <r.icon className="w-3.5 h-3.5" /> {r.label}
            </div>
            <div className="font-bold text-white">{r.value}</div>
          </div>
        ))}
      </div>

      {/* Campaign eligibility */}
      <div className="bg-[#f0b90b]/8 border border-[#f0b90b]/25 rounded-2xl p-4 flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-[#f0b90b]/15 flex items-center justify-center shrink-0">
          <CheckCircle className="w-5 h-5 text-[#f0b90b]" />
        </div>
        <div>
          <div className="font-bold text-[#f0b90b] text-sm">{t("campaign_eligible_badge")}</div>
          <div className="text-xs text-gray-400 mt-0.5">{t("campaign_eligible_desc")}</div>
        </div>
      </div>
    </div>
  );

  // ── Rejected state ──────────────────────────────────────────────────────────
  if (demoUser.kycStatus === "rejected" && !resubmitting) return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full space-y-4">
      <div className="relative overflow-hidden rounded-3xl border border-red-500/20 bg-ex-card">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,_#ef444415_0%,_transparent_60%)] pointer-events-none" />
        <div className="relative p-8 text-center">
          <div className="inline-flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-full px-4 py-1.5 text-xs font-bold text-red-400 mb-5">
            <AlertCircle className="w-3 h-3" /> {t("kyc_rejected_badge")}
          </div>
          <div className="w-20 h-20 rounded-full bg-red-500/10 border-2 border-red-500/20 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-10 h-10 text-red-400" />
          </div>
          <h1 className="text-3xl font-black text-white mb-2">{t("verification_failed_title")}</h1>
          <p className="text-gray-400 text-sm max-w-sm mx-auto">{t("verification_failed_desc")}</p>
        </div>
      </div>
      <div className="bg-ex-card border border-red-500/20 rounded-2xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm text-gray-300 font-semibold">{t("rejection_reasons_title")}</p>
          <ul className="text-xs text-gray-500 mt-1 space-y-0.5 list-disc list-inside">
            <li>{t("rejection_reason1")}</li>
            <li>{t("rejection_reason2")}</li>
            <li>{t("rejection_reason3")}</li>
            <li>{t("rejection_reason4")}</li>
          </ul>
        </div>
      </div>
      <button
        onClick={() => setResubmitting(true)}
        className="w-full py-3.5 rounded-2xl bg-[#f0b90b] hover:bg-[#d4a30a] text-black font-bold text-sm transition-colors">
        {t("resubmit_kyc_btn")}
      </button>
    </div>
  );

  // ── Under review / pending state ────────────────────────────────────────────
  if (demoUser.kycStatus === "under_review" || demoUser.kycStatus === "pending") return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full space-y-4">
      <div className="relative overflow-hidden rounded-3xl border border-ex-border bg-ex-card">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,_#f0b90b15_0%,_transparent_60%)] pointer-events-none" />
        <div className="relative p-8 text-center">
          <div className="inline-flex items-center gap-2 bg-[#f0b90b]/10 border border-[#f0b90b]/30 rounded-full px-4 py-1.5 text-xs font-bold text-[#f0b90b] mb-5">
            <Clock className="w-3 h-3" /> {t("under_review_badge")}
          </div>
          <div className="w-20 h-20 rounded-full bg-[#f0b90b]/10 border-2 border-[#f0b90b]/20 flex items-center justify-center mx-auto mb-4">
            <Clock className="w-10 h-10 text-[#f0b90b]" />
          </div>
          <h1 className="text-3xl font-black text-white mb-2">{t("kyc_under_review_title")}</h1>
          <p className="text-gray-400 text-sm max-w-sm mx-auto">{t("kyc_under_review_desc")}</p>
        </div>
      </div>
      <div className="bg-ex-card border border-ex-border rounded-2xl p-4 flex items-center gap-3">
        <Info className="w-5 h-5 text-gray-500 shrink-0" />
        <p className="text-sm text-gray-400">{t("no_further_action")}</p>
      </div>
    </div>
  );

  // ── KYC Form ────────────────────────────────────────────────────────────────
  const completedCount = step - 1;
  const pct = Math.round((completedCount / STEPS.length) * 100);

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto w-full space-y-6">

      {/* Hero header */}
      <div className="relative overflow-hidden rounded-3xl border border-ex-border bg-ex-card">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,_#f0b90b18_0%,_transparent_60%)] pointer-events-none" />
        <div className="relative p-6 sm:p-8">
          <div className="inline-flex items-center gap-1.5 bg-[#f0b90b]/10 border border-[#f0b90b]/30 rounded-full px-3 py-1 text-xs font-bold text-[#f0b90b] mb-4">
            <Shield className="w-3 h-3" /> {t("identity_verification_required")}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black mb-1.5">{t("kyc_verification_title")}</h1>
          <p className="text-gray-400 text-sm">{t("unlock_loan_desc")}</p>

          {/* Progress bar */}
          <div className="mt-5">
            <div className="flex justify-between text-xs text-gray-500 mb-1.5">
              <span>{t("step_of", { step, total: STEPS.length })}</span>
              <span>{t("pct_complete", { pct })}</span>
            </div>
            <div className="h-1.5 bg-ex-card2 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#f0b90b] to-[#f0b90b]/70 rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Step stepper */}
      <div className="flex items-center gap-0">
        {STEPS.map((s, i) => {
          const done   = step > s.id || submitted;
          const active = step === s.id;
          return (
            <div key={s.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center gap-1 flex-1">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                  done   ? "bg-[#0ecb81] text-black"
                  : active ? "bg-[#f0b90b] text-black ring-4 ring-[#f0b90b]/20"
                  : "bg-ex-card2 border border-ex-border text-gray-500"
                }`}>
                  {done ? <CheckCircle className="w-4 h-4" /> : s.id}
                </div>
                <span className={`text-[9px] font-semibold text-center leading-tight hidden sm:block ${
                  active ? "text-[#f0b90b]" : done ? "text-[#0ecb81]" : "text-gray-600"
                }`}>
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`h-0.5 flex-1 mx-1 transition-colors ${step > s.id + 1 || (step > s.id) ? "bg-[#0ecb81]/40" : "bg-ex-card2"}`} />
              )}
            </div>
          );
        })}
      </div>

      {/* Security badge */}
      <div className="flex items-center gap-2 bg-ex-card border border-ex-border rounded-xl px-4 py-2.5 text-xs text-gray-500">
        <Lock className="w-3.5 h-3.5 text-[#0ecb81] shrink-0" />
        {t("encrypted_note")}
      </div>

      {/* Desktop QR handoff */}
      {isDesktop && !qrDismissed && !submitted && qrUrl && (
        <div className="relative bg-ex-card border border-ex-border rounded-3xl p-5 overflow-hidden">
          <button
            type="button"
            onClick={() => setQrDismissed(true)}
            className="absolute top-3 right-3 w-7 h-7 rounded-full bg-ex-card2 border border-ex-border flex items-center justify-center text-gray-500 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <div className="flex items-start gap-5">
            {/* QR code */}
            <div className="shrink-0 p-2.5 bg-white rounded-2xl">
              <QRCodeSVG value={qrUrl} size={112} bgColor="#ffffff" fgColor="#0d0d0d" level="M" />
            </div>
            {/* Text */}
            <div className="flex-1 min-w-0 pr-6">
              <div className="flex items-center gap-2 mb-1.5">
                <Smartphone className="w-4 h-4 text-[#f0b90b] shrink-0" />
                <span className="text-sm font-black text-white">{t("continue_on_phone")}</span>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed mb-3">
                {t("scan_phone_desc")}
              </p>
              <div className="space-y-1 mb-3">
                {[
                  t("selfie_liveness_mobile"),
                  t("progress_syncs"),
                ].map(item => (
                  <div key={item} className="flex items-center gap-2 text-xs text-gray-500">
                    <div className="w-1 h-1 rounded-full bg-[#0ecb81] shrink-0" />
                    {item}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(qrUrl).then(() => {
                    setQrCopied(true);
                    setTimeout(() => setQrCopied(false), 2000);
                  }).catch(() => {});
                }}
                className="flex items-center gap-1.5 text-xs font-semibold transition-colors"
                style={{ color: qrCopied ? "#0ecb81" : "#58a6ff" }}
              >
                {qrCopied
                  ? <><Check className="w-3.5 h-3.5" /><span>{t("copied_label")}</span></>
                  : <><Copy className="w-3.5 h-3.5" /><span>{t("copy_link")}</span></>
                }
              </button>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-ex-border flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#0ecb81] animate-pulse" />
            <span className="text-xs text-gray-600">{t("watching_mobile")}</span>
          </div>
        </div>
      )}

      {/* Step content card */}
      <div className="bg-ex-card border border-ex-border rounded-3xl p-5 sm:p-6">
        {/* Card header */}
        <div className="flex items-center gap-3 mb-6 pb-5 border-b border-ex-border">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
            step === 5 ? "bg-[#f0b90b]/15" : "bg-ex-card2 border border-ex-border"
          }`}>
            {(() => { const Icon = STEPS[step - 1].icon; return <Icon className={`w-5 h-5 ${step === 5 ? "text-[#f0b90b]" : "text-gray-400"}`} />; })()}
          </div>
          <div>
            <div className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide">{t("step_label", { step })}</div>
            <h2 className="text-lg font-black">{STEPS[step - 1].title}</h2>
          </div>
        </div>

        {/* ── Step 1: Personal Info ── */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-2">{t("full_name_field")} *</label>
              <input
                className="ex-input"
                type="text"
                placeholder={t("full_name_placeholder")}
                value={formData.fullName}
                onChange={e => setFormData(d => ({ ...d, fullName: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-2">{t("dob_field")} *</label>
              <input
                className="ex-input"
                type="date"
                min="1920-01-01"
                max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split("T")[0]}
                value={formData.dob}
                onChange={e => setFormData(d => ({ ...d, dob: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-2">{t("nationality_field")} *</label>
              <select
                className="ex-input"
                value={formData.nationality}
                onChange={e => setFormData(d => ({ ...d, nationality: e.target.value }))}
              >
                <option value="">{t("select_nationality")}</option>
                {COUNTRIES.map(c => (
                  <option key={c.code} value={c.name}>
                    {flagEmoji(c.code)} {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-2">{t("home_address_field")} *</label>
              <input
                className="ex-input"
                type="text"
                placeholder={t("home_address_placeholder")}
                value={formData.address}
                onChange={e => setFormData(d => ({ ...d, address: e.target.value }))}
              />
            </div>
          </div>
        )}

        {/* ── Step 2: ID Document ── */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <label className="text-sm font-semibold text-gray-300 block mb-2">{t("document_type_label")} *</label>
              <select className="ex-input" value={formData.docType}
                onChange={e => setFormData(d => ({ ...d, docType: e.target.value }))}>
                {DOC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <UploadZone id="docFront" label={t("front_side")} value={formData.docFront}
              onChange={f => setFormData(d => ({ ...d, docFront: f }))} hint={t("front_side_hint")} />
            <UploadZone id="docBack" label={t("back_side")} required={false} value={formData.docBack}
              onChange={f => setFormData(d => ({ ...d, docBack: f }))} hint={t("back_side_hint")} />
          </div>
        )}

        {/* ── Step 3: Selfie + Liveness ── */}
        {step === 3 && (
          <div className="space-y-4">

            {/* Liveness check active */}
            {livenessMode === "active" && (
              <LivenessCheck
                onComplete={blob => {
                  const url = URL.createObjectURL(blob);
                  const file = new File([blob], `selfie-${Date.now()}.jpg`, { type: "image/jpeg" });
                  setFormData(d => ({ ...d, selfie: file }));
                  setSelfiePreview(url);
                  setLivenessMode("done");
                  toast.success("Liveness check passed! Selfie captured.");
                }}
                onCancel={() => setLivenessMode("idle")}
              />
            )}

            {/* Idle / done states */}
            {livenessMode !== "active" && (
              <>
                {/* Captured preview */}
                {livenessMode === "done" && selfiePreview && (
                  <div className="relative rounded-2xl overflow-hidden border border-[#0ecb81]/30">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={selfiePreview} alt="Selfie" className="w-full max-h-60 object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-[#0ecb81] text-black text-xs font-bold px-3 py-1 rounded-full">
                      <CheckCircle className="w-3 h-3" /> {t("liveness_verified")}
                    </div>
                  </div>
                )}

                {/* Liveness launch card */}
                {livenessMode === "idle" && (
                  <div className="bg-ex-card2 border border-ex-border rounded-2xl p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#f0b90b]/10 border border-[#f0b90b]/20 flex items-center justify-center shrink-0 mt-0.5">
                        <Shield className="w-5 h-5 text-[#f0b90b]" />
                      </div>
                      <div>
                        <p className="font-bold text-white text-sm">{t("ai_liveness")}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{t("liveness_desc")}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {[
                        { icon: "←→", label: t("head_movements") },
                        { icon: "👁",  label: t("blink_detection") },
                        { icon: "📸",  label: t("auto_selfie") },
                      ].map(f => (
                        <div key={f.label} className="bg-ex-card rounded-xl p-2.5 text-center border border-ex-border">
                          <div className="text-lg mb-1">{f.icon}</div>
                          <div className="text-[10px] text-gray-500 leading-tight">{f.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action buttons */}
                <div className="space-y-2">
                  <button
                    onClick={() => setLivenessMode("active")}
                    className="w-full border-2 border-[#f0b90b]/40 rounded-2xl p-5 text-center hover:bg-[#f0b90b]/5 hover:border-[#f0b90b]/60 transition-all"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#f0b90b]/10 flex items-center justify-center mx-auto mb-2.5">
                      <Camera className="w-6 h-6 text-[#f0b90b]" />
                    </div>
                    <p className="font-bold text-white text-sm">
                      {livenessMode === "done" ? t("redo_liveness") : t("start_liveness")}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {livenessMode === "done" ? t("retake_desc") : t("recommended_secure")}
                    </p>
                  </button>

                </div>

                <div className="flex items-center justify-center gap-2 text-xs text-[#0ecb81]">
                  <Lock className="w-3 h-3" />
                  {t("biometric_note")}
                </div>
              </>
            )}
          </div>
        )}

        {/* ── Step 4: Proof of Address ── */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="bg-ex-card2 border border-ex-border rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-white uppercase tracking-wide mb-2">{t("accepted_docs_title")}</p>
              {[t("utility_bill"), t("bank_statement"), t("government_letter"), t("within_3_months")].map(item => (
                <div key={item} className="flex items-start gap-2 text-xs text-gray-400">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#f0b90b] mt-1.5 shrink-0" />
                  {item}
                </div>
              ))}
            </div>
            <UploadZone id="addressDoc" label={t("proof_of_address_doc_label")} value={formData.addressDoc}
              onChange={f => setFormData(d => ({ ...d, addressDoc: f }))} hint="JPG, PNG, PDF up to 5MB" />
          </div>
        )}

        {/* ── Step 5: Review ── */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: t("full_name_field"),       value: formData.fullName    || "-", ok: !!formData.fullName },
                { label: t("dob_field"),             value: formData.dob         || "-", ok: !!formData.dob },
                { label: t("nationality_field"),     value: formData.nationality || "-", ok: !!formData.nationality },
                { label: t("id_type_label"),         value: formData.docType,              ok: true },
                { label: t("front_side"),            value: formData.docFront    ? t("review_uploaded") : t("review_missing"), ok: !!formData.docFront },
                { label: t("selfie"),                value: formData.selfie      ? t("review_uploaded") : t("review_missing"), ok: !!formData.selfie },
                { label: t("proof_of_address"),      value: formData.addressDoc  ? t("review_uploaded") : t("review_missing"), ok: !!formData.addressDoc },
                { label: t("home_address_field"),    value: formData.address     || "-", ok: !!formData.address },
              ].map(r => (
                <div key={r.label} className={`bg-ex-card2 border rounded-xl p-3 ${r.ok ? "border-ex-border" : "border-[#f6465d]/40 bg-[#f6465d]/5"}`}>
                  <div className="text-[10px] text-gray-500 font-semibold uppercase tracking-wide mb-1">{r.label}</div>
                  <div className={`text-sm font-semibold truncate ${r.ok ? "text-white" : "text-[#f6465d]"}`}>{r.value}</div>
                </div>
              ))}
            </div>

            {(!formData.docFront || !formData.selfie || !formData.addressDoc) && (
              <div className="bg-[#f6465d]/10 border border-[#f6465d]/30 rounded-xl p-3 text-sm text-[#f6465d] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                {t("some_items_missing")}
              </div>
            )}
            <div className="bg-[#f0b90b]/8 border border-[#f0b90b]/25 rounded-xl p-3 text-xs text-[#f0b90b] flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" />
              {t("kyc_review_time")}
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex gap-3 mt-8">
          {step > 1 && (
            <button onClick={() => setStep(s => s - 1)}
              className="flex-1 py-3 rounded-2xl bg-ex-card2 border border-ex-border text-sm font-semibold text-gray-300 hover:bg-ex-card2 transition-colors">
              {t("back_btn")}
            </button>
          )}
          <button
            onClick={handleNext}
            disabled={loading || (step === 5 && (!formData.docFront || !formData.selfie || !formData.addressDoc))}
            className="flex-1 py-3 rounded-2xl bg-[#f0b90b] text-black font-black text-sm flex items-center justify-center gap-2 hover:bg-[#f0b90b]/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            {loading ? t("submitting_btn") : step < 5
              ? <><span>{t("continue_btn")}</span><ArrowRight className="w-4 h-4" /></>
              : t("submit_kyc_btn")}
          </button>
        </div>
      </div>
    </div>
  );
}
