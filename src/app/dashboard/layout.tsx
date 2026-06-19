import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/api-auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/");
  }

  if (user.mustChangePassword) {
    redirect("/cambiar-password");
  }

  return children;
}
