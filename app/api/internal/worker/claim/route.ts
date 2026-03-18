import { NextResponse } from "next/server";
import { ensureWorkerAuthorized } from "@/lib/worker-auth";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

type ClaimRequestBody = {
  workerId?: string;
};

export async function POST(request: Request) {
  const unauthorized = ensureWorkerAuthorized(request);
  if (unauthorized) return unauthorized;

  let body: ClaimRequestBody = {};

  try {
    body = (await request.json()) as ClaimRequestBody;
  } catch {
    body = {};
  }

  const workerId = body.workerId?.trim() || "local-worker";
  const now = new Date().toISOString();

  const supabase = createSupabaseAdminClient();

  const { data: pendingTasks, error: pendingError } = await supabase
    .from("user_tasks")
    .select("id, user_id, dataset_name, dataset_type, task_status, next_retry_at")
    .eq("is_closed", false)
    .in("task_status", ["queued", "failed"])
    .order("updated_at", { ascending: true })
    .limit(20);

  if (pendingError) {
    return NextResponse.json({ error: pendingError.message }, { status: 500 });
  }

  const claimableTask = (pendingTasks ?? []).find((task) => {
    if (task.task_status === "queued") return true;
    if (!task.next_retry_at) return true;
    return new Date(task.next_retry_at).getTime() <= Date.now();
  });

  if (!claimableTask) {
    return NextResponse.json({ task: null });
  }

  const { data: claimedTask, error: claimError } = await supabase
    .from("user_tasks")
    .update({
      task_status: "running",
      model_status: "training",
      worker_id: workerId,
      started_at: now,
      last_heartbeat_at: now,
      updated_at: now,
      error_message: null,
    })
    .eq("id", claimableTask.id)
    .in("task_status", ["queued", "failed"])
    .select("id, user_id, dataset_name, dataset_type, task_status, progress")
    .maybeSingle();

  if (claimError) {
    return NextResponse.json({ error: claimError.message }, { status: 500 });
  }

  if (!claimedTask) {
    return NextResponse.json({ task: null });
  }

  return NextResponse.json({ task: claimedTask });
}
