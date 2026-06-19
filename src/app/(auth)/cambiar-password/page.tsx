import { redirect } from "next/navigation";
import { ForcedPasswordChangeForm } from "@/components/auth/forced-password-change-form";
import { getAuthenticatedUser } from "@/lib/api-auth";

export default async function ChangePasswordPage() {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/login");
  }

  if (!user.mustChangePassword) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <ForcedPasswordChangeForm />
    </div>
  );
}
