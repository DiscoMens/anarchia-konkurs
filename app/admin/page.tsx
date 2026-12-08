import type { Metadata } from "next";
import { adminConfigured, isAdmin } from "@/lib/auth";
import { readEntries } from "@/lib/entries";
import AdminLogin from "@/components/admin/AdminLogin";
import AdminPanel from "@/components/admin/AdminPanel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Panel administratora – Anarchia.gg",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <section className="section">
        <div className="container">
          <AdminLogin configured={adminConfigured()} />
        </div>
      </section>
    );
  }

  const entries = await readEntries();
  return (
    <section className="section">
      <div className="container">
        <AdminPanel initialEntries={entries} />
      </div>
    </section>
  );
}
