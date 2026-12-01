import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import type { AdminClaims } from "../middleware/auth";
import { conflict, unauthorized } from "../utils/errors";

export async function login(email: string, password: string): Promise<AdminClaims> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    // Spend similar time as a real check so response time doesn't reveal which emails exist.
    await bcrypt.hash(password, 10);
    throw unauthorized("Wrong email or password");
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw unauthorized("Wrong email or password");
  return { sub: user.id, name: user.name, email: user.email, role: user.role };
}

export async function listUsers() {
  return prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });
}

export async function createUser(input: { name: string; email: string; password: string; role: "ADMIN" | "VOLUNTEER" }) {
  const exists = await prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw conflict("DUPLICATE", "A user with this email already exists");
  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, role: input.role, passwordHash: await bcrypt.hash(input.password, 10) },
  });
  return { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
}

export async function deleteUser(actorId: string, id: string) {
  if (actorId === id) throw conflict("CANNOT_DELETE_SELF", "You cannot delete your own account");
  await prisma.user.delete({ where: { id } });
}
