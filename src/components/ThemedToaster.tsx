"use client";
import { Toaster } from "sonner";
import { useEffect, useState } from "react";

export default function ThemedToaster() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const update = () => {
      setIsDark(document.documentElement.getAttribute("data-theme") !== "light");
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return (
    <Toaster
      theme={isDark ? "dark" : "light"}
      toastOptions={{
        style: isDark
          ? { background: "#0d0d0d", border: "1px solid #1e1e1e", color: "#e8e8e8" }
          : { background: "#ffffff", border: "1px solid #e5e0d9", color: "#1a1611" },
      }}
    />
  );
}
