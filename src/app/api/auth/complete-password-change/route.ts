import { randomUUID } from "crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { account, userProfile } from "@/lib/schema";

const passwordChangeSchema = z
  .object({
    password: z.string().min(8),
    confirmPassword: z.string().min(8),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  const currentUser = await getAuthenticatedUser();

  if (!currentUser) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON invalido." }, { status: 400 });
  }

  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const hashedPassword = await hashPassword(parsed.data.password);
  const now = new Date();

  await db.transaction(async (tx) => {
    const [credentialAccount] = await tx
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, currentUser.id),
          eq(account.providerId, "credential")
        )
      )
      .limit(1);

    if (credentialAccount) {
      await tx
        .update(account)
        .set({ password: hashedPassword, updatedAt: now })
        .where(eq(account.id, credentialAccount.id));
    } else {
      await tx.insert(account).values({
        id: randomUUID(),
        accountId: currentUser.id,
        providerId: "credential",
        userId: currentUser.id,
        password: hashedPassword,
        createdAt: now,
        updatedAt: now,
      });
    }

    await tx
      .update(userProfile)
      .set({ mustChangePassword: false, updatedAt: now })
      .where(eq(userProfile.userId, currentUser.id));
  });

  return Response.json({ ok: true });
}
