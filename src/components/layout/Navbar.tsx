"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import {
  TrendingUp, Menu, X, ChevronDown,
  LogOut, LayoutDashboard, FileText, Zap, UserCircle, Shield, Users, Wallet, ArrowUpDown
} from "lucide-react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ThemeToggle from "@/components/ThemeToggle";

export default function Navbar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen]   = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [scrolled, setScrolled]       = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const drawerRef   = useRef<HTMLDivElement>(null);
  const { isLoggedIn, demoUser, logout, hydrate } = useStore();

  useEffect(() => { hydrate(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // F3: close user dropdown on click outside
  useEffect(() => {
    if (!userMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [userMenuOpen]);

  // F4: focus trap + Escape for mobile drawer
  useEffect(() => {
    if (!mobileOpen) return;
    const drawer = drawerRef.current;
    if (!drawer) return;
    const focusable = Array.from(drawer.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'
    ));
    const first = focusable[0];
    const last  = focusable[focusable.length - 1];
    first?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setMobileOpen(false); return; }
      if (e.key !== "Tab") return;
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last?.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [mobileOpen]);

  const NAV_LINKS: { href: string; label: string; badge?: string; badgeRed?: boolean }[] = [
    { href: "/markets",        label: t("markets") },
    { href: "/trade/BTC-USDT", label: t("trade") },
    { href: "/earn",           label: t("earn") },
  ];

  return (
    <>
    <nav
      aria-label="Main navigation"
      className="sticky top-0 z-40 transition-all duration-200"
      style={{
        background: scrolled ? "var(--nav-bg-scrolled)" : "var(--nav-bg)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        borderBottom: "1px solid var(--nav-border)",
      }}
    >
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0 group">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-all group-hover:scale-105"
            style={{ background: "#f0b90b" }}
          >
            <TrendingUp className="w-4 h-4 text-black" />
          </div>
          <span className="font-black text-base tracking-tight" style={{ color: "var(--ex-fg)" }}>
            GROX<span style={{ color: "#f0b90b" }}>change</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-0.5">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                className="relative px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150"
                style={{ color: active ? "var(--ex-fg)" : "var(--ex-fg-muted)" }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; (e.currentTarget as HTMLElement).style.color = "var(--ex-fg-secondary)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = active ? "var(--ex-fg)" : "var(--ex-fg-muted)"; }}
              >
                {active && (
                  <span
                    className="absolute inset-0 rounded-lg"
                    style={{ background: "rgba(128,128,128,0.08)" }}
                  />
                )}
                <span className="relative">{link.label}</span>
                {link.badge && (
                  <span
                    className="relative ml-1.5 text-[9px] font-black px-1.5 py-0.5 rounded-full"
                    style={link.badgeRed
                      ? { background: "rgba(246,70,93,0.12)", color: "#f6465d", letterSpacing: "0.06em" }
                      : { background: "rgba(240,185,11,0.15)", color: "#f0b90b", letterSpacing: "0.06em" }}
                  >
                    {link.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Right */}
        <div className="hidden md:flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
          {isLoggedIn ? (
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                aria-label="Account menu"
                aria-expanded={userMenuOpen}
                aria-haspopup="true"
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all text-sm"
                style={{ background: "var(--toggle-bg)", border: "1px solid var(--ex-border)" }}
                onMouseEnter={e => ((e.currentTarget as HTMLElement).style.borderColor = "var(--ex-fg-dim)")}
                onMouseLeave={e => ((e.currentTarget as HTMLElement).style.borderColor = "var(--ex-border)")}
              >
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-black font-black text-xs shrink-0"
                  style={{ background: "#f0b90b" }}
                >
                  {demoUser.name[0]}
                </div>
                <span className="text-xs" style={{ color: "var(--ex-fg-secondary)" }}>{demoUser.name}</span>
                <ChevronDown className="w-3 h-3" style={{ color: "var(--ex-fg-dim)" }} />
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-48 rounded-xl shadow-2xl py-1 z-50"
                  style={{ background: "var(--dropdown-bg)", border: "1px solid var(--ex-border)" }}
                >
                  <Link href="/dashboard" onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm transition-colors"
                    style={{ color: "var(--item-idle-text)" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; (e.currentTarget as HTMLElement).style.color = "var(--item-active-text)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--item-idle-text)"; }}>
                    <LayoutDashboard className="w-3.5 h-3.5" /> {t("dashboard")}
                  </Link>
                  <Link href="/profile" onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm transition-colors"
                    style={{ color: "var(--item-idle-text)" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; (e.currentTarget as HTMLElement).style.color = "var(--item-active-text)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--item-idle-text)"; }}>
                    <UserCircle className="w-3.5 h-3.5" /> {t("my_profile")}
                  </Link>
                  <Link href="/kyc" onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm transition-colors"
                    style={{ color: "var(--item-idle-text)" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; (e.currentTarget as HTMLElement).style.color = "var(--item-active-text)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--item-idle-text)"; }}>
                    <FileText className="w-3.5 h-3.5" /> {t("kyc_status")}
                  </Link>
                  <Link href="/security" onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm transition-colors"
                    style={{ color: "var(--item-idle-text)" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; (e.currentTarget as HTMLElement).style.color = "var(--item-active-text)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--item-idle-text)"; }}>
                    <Shield className="w-3.5 h-3.5" /> {t("security")}
                  </Link>
                  <div style={{ borderTop: "1px solid var(--ex-border)", margin: "4px 0" }} />
                  <button
                    onClick={async () => { await logout(); setUserMenuOpen(false); }}
                    className="flex items-center gap-2 w-full px-4 py-2.5 text-sm transition-colors"
                    style={{ color: "#f6465d" }}
                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                  >
                    <LogOut className="w-3.5 h-3.5" /> {t("logout")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login"
                className="px-3 py-1.5 text-sm transition-colors rounded-lg" style={{ color: "var(--ex-fg-muted)" }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; (e.currentTarget as HTMLElement).style.color = "var(--ex-fg-secondary)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--ex-fg-muted)"; }}>
                {t("login")}
              </Link>
              <Link href="/register"
                className="px-4 py-1.5 text-sm font-bold text-black rounded-lg transition-all"
                style={{ background: "#f0b90b" }}
                onMouseEnter={e => ((e.currentTarget as HTMLElement).style.background = "#ffc929")}
                onMouseLeave={e => ((e.currentTarget as HTMLElement).style.background = "#f0b90b")}
              >
                {t("register")}
              </Link>
            </div>
          )}
        </div>

        {/* Mobile btn */}
        <div className="md:hidden flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
          <button
            className="p-2 rounded-lg transition-colors"
            style={{ color: "#555" }}
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

    </nav>

      {/* Mobile drawer - full-height slide-in from right - OUTSIDE nav (nav has backdrop-filter which would trap fixed children) */}
      {/* Backdrop */}
      <div
        className="md:hidden fixed inset-0 z-50 transition-opacity duration-300"
        style={{
          background: "rgba(0,0,0,0.65)",
          backdropFilter: "blur(4px)",
          WebkitBackdropFilter: "blur(4px)",
          opacity: mobileOpen ? 1 : 0,
          pointerEvents: mobileOpen ? "auto" : "none",
        }}
        onClick={() => setMobileOpen(false)}
      />

      {/* Drawer panel */}
      <div
        id="mobile-nav-drawer"
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className="md:hidden fixed top-0 right-0 h-full z-50 flex flex-col"
        style={{
          width: "280px",
          background: "var(--drawer-bg)",
          borderLeft: "1px solid var(--nav-border)",
          transform: mobileOpen ? "translateX(0)" : "translateX(100%)",
          transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          boxShadow: mobileOpen ? "-24px 0 60px rgba(0,0,0,0.3)" : "none",
        }}
      >
        {/* Drawer header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid var(--ex-border)" }}>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "#f0b90b" }}>
              <TrendingUp className="w-4 h-4 text-black" />
            </div>
            <span className="font-black text-sm tracking-tight" style={{ color: "var(--ex-fg)" }}>
              GROX<span style={{ color: "#f0b90b" }}>change</span>
            </span>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors"
            style={{ background: "var(--item-hover-bg)", color: "var(--ex-fg-muted)" }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* User info (logged in) */}
        {isLoggedIn && (
          <div className="px-5 py-4" style={{ borderBottom: "1px solid var(--ex-border)" }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full flex items-center justify-center font-black text-sm text-black shrink-0"
                style={{ background: "#f0b90b" }}>
                {demoUser.name[0]}
              </div>
              <div>
                <div className="text-sm font-bold" style={{ color: "var(--ex-fg)" }}>{demoUser.name}</div>
                <div className="text-[11px]" style={{ color: "var(--ex-fg-muted)" }}>Member</div>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable links */}
        <div className="flex-1 overflow-y-auto py-3">

          {/* Main nav */}
          <div className="px-3 mb-2">
            <div className="text-[10px] font-bold tracking-widest uppercase px-2 mb-1" style={{ color: "var(--ex-fg-dim)" }}>
              Explore
            </div>
            {NAV_LINKS.map((link) => (
              <Link key={link.href} href={link.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors"
                style={{ color: "var(--item-idle-text)" }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; (e.currentTarget as HTMLElement).style.color = "var(--item-active-text)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--item-idle-text)"; }}
              >
                <span>{link.label}</span>
                {link.badge && (
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                    style={link.badgeRed
                      ? { background: "rgba(246,70,93,0.1)", color: "#f6465d" }
                      : { background: "rgba(240,185,11,0.12)", color: "#f0b90b" }}>
                    {link.badge}
                  </span>
                )}
              </Link>
            ))}
          </div>

          {/* Account links */}
          {isLoggedIn && (
            <div className="px-3 mt-2">
              <div className="text-[10px] font-bold tracking-widest uppercase px-2 mb-1" style={{ color: "var(--ex-fg-dim)" }}>
                Account
              </div>
              {[
                { href: "/dashboard", icon: <LayoutDashboard className="w-4 h-4" />, label: t("dashboard") },
                { href: "/wallet",    icon: <Wallet        className="w-4 h-4" />, label: t("wallet") },
                { href: "/referral",  icon: <Users         className="w-4 h-4" />, label: t("referral") },
                { href: "/convert",   icon: <ArrowUpDown   className="w-4 h-4" />, label: t("convert") },
                { href: "/profile",   icon: <UserCircle    className="w-4 h-4" />, label: t("my_profile") },
                { href: "/kyc",       icon: <FileText      className="w-4 h-4" />, label: t("kyc_status") },
                { href: "/security",  icon: <Shield        className="w-4 h-4" />, label: t("security") },
              ].map(item => (
                <Link key={item.href} href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors"
                  style={{ color: "var(--item-idle-text)" }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "var(--item-hover-bg)"; (e.currentTarget as HTMLElement).style.color = "var(--item-active-text)"; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--item-idle-text)"; }}
                >
                  <span style={{ color: "var(--ex-fg-dim)" }}>{item.icon}</span>
                  {item.label}
                </Link>
              ))}
            </div>
          )}

          {/* Guest links */}
          {!isLoggedIn && (
            <div className="px-5 mt-4 flex flex-col gap-2">
              <Link href="/login" onClick={() => setMobileOpen(false)}
                className="text-center py-2.5 text-sm rounded-xl transition-colors"
                style={{ color: "var(--item-idle-text)", border: "1px solid var(--ex-border)" }}>
                {t("login")}
              </Link>
              <Link href="/register" onClick={() => setMobileOpen(false)}
                className="text-center py-2.5 text-sm font-bold rounded-xl"
                style={{ background: "#f0b90b", color: "#000" }}>
                {t("register")}
              </Link>
            </div>
          )}
        </div>

        {/* Sign out pinned to bottom */}
        {isLoggedIn && (
          <div className="px-5 py-4" style={{ borderTop: "1px solid var(--ex-border)" }}>
            <button
              onClick={async () => { await logout(); setMobileOpen(false); }}
              className="flex items-center gap-2 w-full px-4 py-2.5 text-sm rounded-xl transition-colors"
              style={{ color: "#f6465d", border: "1px solid rgba(246,70,93,0.20)" }}
            >
              <LogOut className="w-4 h-4" /> {t("logout")}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
