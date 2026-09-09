import { redirect } from "next/navigation";
import { verifyOwnerAuthorization } from "@/lib/auth/server-auth";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const auth = await verifyOwnerAuthorization();
  if (!auth.authorized) redirect("/login");
  return children;
}
