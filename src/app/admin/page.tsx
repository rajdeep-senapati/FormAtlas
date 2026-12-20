import type { Metadata } from "next";
import { AdminConsole } from "@/components/admin/AdminConsole";

export const metadata: Metadata = {
  title: "Admin Console — FormAtlas",
  description: "Private role-protected administration console.",
};

export default function AdminPage() {
  return <AdminConsole />;
}
