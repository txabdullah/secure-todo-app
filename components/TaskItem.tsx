"use client";

import { useTransition } from "react";
import type { Task } from "@/types/task";
import { deleteTaskAction, toggleTaskAction } from "@/server/actions/tasks";

export function TaskItem({ task }: { task: Task }) {
  const [isPending, startTransition] = useTransition();

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <input
        type="checkbox"
        checked={task.isCompleted}
        disabled={isPending}
        onChange={() => startTransition(() => toggleTaskAction(task.id))}
        className="h-4 w-4 cursor-pointer"
        aria-label={`Toggle ${task.title}`}
      />
      <span
        className={`flex-1 text-sm ${
          task.isCompleted ? "text-neutral-400 line-through" : "text-neutral-900"
        }`}
      >
        {task.title}
      </span>
      <button
        type="button"
        disabled={isPending}
        onClick={() => startTransition(() => deleteTaskAction(task.id))}
        className="text-xs text-red-600 hover:underline disabled:opacity-50"
        aria-label={`Delete ${task.title}`}
      >
        Delete
      </button>
    </li>
  );
}
