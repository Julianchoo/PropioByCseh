import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/api-auth";

export default async function UsuariosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/");
  }

  if (user.role !== "admin") {
    redirect("/dashboard");
  }

  return children;
}
