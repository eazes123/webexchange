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
        classNames: {
          toast: isDark
            ? "!bg-[#0d0d0d] !border !border-[#1e1e1e] !text-[#e8e8e8]"
            : "!bg-white !border !border-[#e5e0d9] !text-[#1a1611]",
          success: "!border-[#0ecb81]/50",
          error:   "!border-[#f6465d]/50",
          warning: "!border-[#f0b90b]/50",
          info:    "!border-[#1890ff]/50",
        },
      }}
    />
  );
}
