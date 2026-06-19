import { randomUUID } from "crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { isAuthError, requireApiAdmin } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { account, user, userProfile } from "@/lib/schema";

function generateTemporaryPassword() {
  return `Temp-${randomUUID().slice(0, 8)}-${Math.floor(
    1000 + Math.random() * 9000
  )}`;
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const { id } = await params;
  const now = new Date();

  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, id))
    .limit(1);

  if (!existingUser) {
    return Response.json({ error: "Usuario no encontrado." }, { status: 404 });
  }

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  await db.transaction(async (tx) => {
    const [credentialAccount] = await tx
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, id), eq(account.providerId, "credential")))
      .limit(1);

    if (credentialAccount) {
      await tx
        .update(account)
        .set({ password: passwordHash, updatedAt: now })
        .where(eq(account.id, credentialAccount.id));
    } else {
      await tx.insert(account).values({
        id: randomUUID(),
        accountId: id,
        providerId: "credential",
        userId: id,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      });
    }

    await tx
      .insert(userProfile)
      .values({ userId: id, mustChangePassword: true })
      .onConflictDoUpdate({
        target: userProfile.userId,
        set: { mustChangePassword: true, updatedAt: now },
      });
  });

  return Response.json({ temporaryPassword });
}
