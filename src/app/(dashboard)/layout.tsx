import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MobileNav } from "@/components/layout/mobile-nav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-neutral-50">
      <Sidebar />
      <div className="lg:pl-64">
        <Header />
        <main className="p-4 pb-20 sm:p-6 lg:pb-6">{children}</main>
      </div>
      <MobileNav />
    </div>
  );
}
