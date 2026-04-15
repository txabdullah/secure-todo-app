/**
 * Task service — the single module that knows how tasks move between
 * encrypted storage and plaintext domain objects.
 *
 * Rules:
 *  - Only this file encrypts/decrypts task titles.
 *  - All queries are scoped by `userId` so a tenant cannot read another's row.
 *  - IDs are generated server-side (`crypto.randomUUID()`).
 */
import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { tasks, type TaskRow } from "@/lib/db/schema";
import { decrypt, encrypt } from "@/lib/crypto";
import type { Task } from "@/types/task";

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: decrypt(row.encryptedTitle),
    isCompleted: row.isCompleted,
    createdAt: row.createdAt,
  };
}

export async function listTasks(userId: string): Promise<Task[]> {
  const rows = await db
    .select()
    .from(tasks)
    .where(eq(tasks.userId, userId))
    .orderBy(desc(tasks.createdAt));
  return rows.map(toTask);
}

export async function createTask(userId: string, title: string): Promise<Task> {
  const row: TaskRow = {
    id: randomUUID(),
    userId,
    encryptedTitle: encrypt(title),
    isCompleted: false,
    createdAt: new Date(),
  };
  await db.insert(tasks).values(row);
  return toTask(row);
}

export async function toggleTask(userId: string, id: string): Promise<void> {
  const [existing] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)))
    .limit(1);

  if (!existing) {
    throw new Error("Task not found");
  }

  await db
    .update(tasks)
    .set({ isCompleted: !existing.isCompleted })
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
}

export async function deleteTask(userId: string, id: string): Promise<void> {
  await db
    .delete(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, userId)));
}
