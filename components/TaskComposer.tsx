"use client";

import { useState, useTransition } from "react";
import { createTaskAction } from "@/server/actions/tasks";

export function TaskComposer() {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        await createTaskAction(formData);
        setValue("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      }
    });
  }

  return (
    <form action={onSubmit} className="flex gap-2">
      <input
        name="title"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Add a task…"
        maxLength={500}
        required
        disabled={isPending}
        className="flex-1 rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm shadow-sm outline-none focus:border-neutral-500 disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={isPending || value.trim().length === 0}
        className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
      >
        {isPending ? "Adding…" : "Add"}
      </button>
      {error && (
        <p role="alert" className="basis-full text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}
