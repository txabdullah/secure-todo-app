import { requireUser } from "@/lib/auth";
import { getTasksAction } from "@/server/actions/tasks";
import { TaskComposer } from "@/components/TaskComposer";
import { TaskList } from "@/components/TaskList";
import { SignOutButton } from "@/components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const tasks = await getTasksAction();

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <header className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Secure Todo</h1>
          <p className="text-sm text-neutral-500">
            Signed in as {user.name} · titles are AES-256 encrypted at rest
          </p>
        </div>
        <SignOutButton />
      </header>

      <section className="space-y-6">
        <TaskComposer />
        <TaskList tasks={tasks} />
      </section>
    </main>
  );
}
