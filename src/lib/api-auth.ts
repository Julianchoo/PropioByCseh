import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { userProfile } from "@/lib/schema";

export type UserRole = "admin" | "comercial";

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  mustChangePassword: boolean;
};

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return null;
  }

  const profile = await getOrCreateUserProfile(session.user.id);

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: profile.role,
    mustChangePassword: profile.mustChangePassword,
  };
}

export async function requireApiAuth() {
  const user = await getAuthenticatedUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return { user };
}

export async function requireApiAdmin() {
  const result = await requireApiAuth();

  if (isAuthError(result)) {
    return result;
  }

  if (result.user.role !== "admin") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  return result;
}

export function isAuthError(
  result: Response | { user: AuthenticatedUser }
): result is Response {
  return result instanceof Response;
}

async function getOrCreateUserProfile(userId: string) {
  const [profile] = await db
    .select({
      role: userProfile.role,
      mustChangePassword: userProfile.mustChangePassword,
    })
    .from(userProfile)
    .where(eq(userProfile.userId, userId))
    .limit(1);

  if (profile) {
    return profile;
  }

  await db.insert(userProfile).values({ userId }).onConflictDoNothing();

  const [createdProfile] = await db
    .select({
      role: userProfile.role,
      mustChangePassword: userProfile.mustChangePassword,
    })
    .from(userProfile)
    .where(eq(userProfile.userId, userId))
    .limit(1);

  if (!createdProfile) {
    throw new Error("No se pudo cargar el perfil del usuario.");
  }

  return createdProfile;
}
