import { eq } from "drizzle-orm";
import { z } from "zod";
import { isAuthError, requireApiAdmin } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { user, userProfile } from "@/lib/schema";

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email().max(180).optional(),
    role: z.enum(["admin", "comercial"]).optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Debe enviar al menos un campo.",
  });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON invalido." }, { status: 400 });
  }

  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const result = await db.transaction(async (tx) => {
    const userUpdates = Object.fromEntries(
      Object.entries({
        name: parsed.data.name,
        email: parsed.data.email,
      }).filter(([, value]) => value !== undefined)
    );

    const [existingUser] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, id))
      .limit(1);

    if (!existingUser) {
      return null;
    }

    if (Object.keys(userUpdates).length > 0) {
      await tx.update(user).set(userUpdates).where(eq(user.id, id));
    }

    if (parsed.data.role) {
      await tx
        .insert(userProfile)
        .values({ userId: id, role: parsed.data.role })
        .onConflictDoUpdate({
          target: userProfile.userId,
          set: { role: parsed.data.role, updatedAt: new Date() },
        });
    }

    const [updated] = await tx
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: userProfile.role,
        mustChangePassword: userProfile.mustChangePassword,
        createdAt: user.createdAt,
      })
      .from(user)
      .leftJoin(userProfile, eq(userProfile.userId, user.id))
      .where(eq(user.id, id))
      .limit(1);

    return updated;
  });

  if (!result) {
    return Response.json({ error: "Usuario no encontrado." }, { status: 404 });
  }

  return Response.json({
    usuario: {
      ...result,
      role: result.role ?? "comercial",
      mustChangePassword: result.mustChangePassword ?? false,
    },
  });
}
