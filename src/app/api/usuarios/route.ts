import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { isAuthError, requireApiAdmin } from "@/lib/api-auth";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { user, userProfile } from "@/lib/schema";

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(180),
  password: z.string().min(8),
  role: z.enum(["admin", "comercial"]),
});

export async function GET() {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  const users = await db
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
    .orderBy(user.createdAt);

  return Response.json({
    usuarios: users.map((row) => ({
      ...row,
      role: row.role ?? "comercial",
      mustChangePassword: row.mustChangePassword ?? false,
    })),
  });
}

export async function POST(request: Request) {
  const authResult = await requireApiAdmin();
  if (isAuthError(authResult)) return authResult;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON invalido." }, { status: 400 });
  }

  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Datos invalidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const result = await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      },
      headers: await headers(),
    });

    if (!result?.user?.id) {
      return Response.json({ error: "No se pudo crear el usuario." }, { status: 500 });
    }

    await db
      .insert(userProfile)
      .values({
        userId: result.user.id,
        role: parsed.data.role,
        mustChangePassword: false,
      })
      .onConflictDoUpdate({
        target: userProfile.userId,
        set: {
          role: parsed.data.role,
          mustChangePassword: false,
          updatedAt: new Date(),
        },
      });

    return Response.json(
      {
        usuario: {
          id: result.user.id,
          name: parsed.data.name,
          email: parsed.data.email,
          role: parsed.data.role,
          mustChangePassword: false,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "No se pudo crear el usuario.",
      },
      { status: 400 }
    );
  }
}
