export default function KycMobileLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[200] bg-ex-bg overflow-y-auto">
      {children}
    </div>
  );
}
