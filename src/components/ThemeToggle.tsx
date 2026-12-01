"use client";
import { Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    setIsDark(current !== "light");
  }, []);

  const toggle = () => {
    const next = isDark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch {}
    setIsDark(!isDark);
  };

  return (
    <button
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="w-8 h-8 rounded-lg flex items-center justify-center transition-all hover:scale-105 active:scale-95"
      style={{
        background: "var(--toggle-bg)",
        border: "1px solid var(--ex-border)",
        color: "var(--toggle-icon)",
      }}
    >
      {isDark
        ? <Sun className="w-[15px] h-[15px]" />
        : <Moon className="w-[15px] h-[15px]" />
      }
    </button>
  );
}
