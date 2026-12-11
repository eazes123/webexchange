import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Register on GROXchange to trade BTC, ETH, BNB, SOL and 300+ more spot pairs with low 0.1% fees and deep liquidity.",
  alternates: { canonical: "https://groxchange.com/register" },
  openGraph: {
    title: "Create Account | GROXchange",
    url: "https://groxchange.com/register",
  },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
