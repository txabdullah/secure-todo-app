/**
 * Read-only JSON endpoint mirroring the server action, useful for clients
 * that can't call server actions (mobile, CLI, tests).
 */
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listTasks } from "@/lib/services/tasks";

export async function GET() {
  try {
    const user = await requireUser();
    const tasks = await listTasks(user.id);
    return NextResponse.json({ tasks });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
