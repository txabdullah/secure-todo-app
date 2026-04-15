"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import * as taskService from "@/lib/services/tasks";
import type { Task } from "@/types/task";

const titleSchema = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(500, "Title too long");

const idSchema = z.string().uuid("Invalid task id");

export async function getTasksAction(): Promise<Task[]> {
  const user = await requireUser();
  return taskService.listTasks(user.id);
}

export async function createTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const title = titleSchema.parse(formData.get("title"));
  await taskService.createTask(user.id, title);
  revalidatePath("/dashboard");
}

export async function toggleTaskAction(id: string): Promise<void> {
  const user = await requireUser();
  const taskId = idSchema.parse(id);
  await taskService.toggleTask(user.id, taskId);
  revalidatePath("/dashboard");
}

export async function deleteTaskAction(id: string): Promise<void> {
  const user = await requireUser();
  const taskId = idSchema.parse(id);
  await taskService.deleteTask(user.id, taskId);
  revalidatePath("/dashboard");
}
