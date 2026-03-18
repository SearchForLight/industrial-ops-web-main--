import { NextResponse } from "next/server";
import { ensureWorkerAuthorized } from "@/lib/worker-auth";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

type ProgressRequestBody = {
  taskId?: string;
  progress?: number;
  stage?: string;
  message?: string;
};

export async function POST(request: Request) {
  const unauthorized = ensureWorkerAuthorized(request);
  if (unauthorized) return unauthorized;

  let body: ProgressRequestBody;

  try {
    body = (await request.json()) as ProgressRequestBody;
  } catch {
    return NextResponse.json({ error: "请求体必须是 JSON" }, { status: 400 });
  }

  if (!body.taskId) {
    return NextResponse.json({ error: "缺少 taskId" }, { status: 400 });
  }

  const normalizedProgress = Math.max(0, Math.min(100, Math.round(body.progress ?? 0)));
  const stage = (body.stage || "running").slice(0, 100);
  const now = new Date().toISOString();

  const supabase = createSupabaseAdminClient();

  const { error: updateError } = await supabase
    .from("user_tasks")
    .update({
      progress: normalizedProgress,
      task_status: "running",
      model_status: "training",
      last_heartbeat_at: now,
      training_stage: stage,
      updated_at: now,
    })
    .eq("id", body.taskId)
    .eq("is_closed", false)
    .in("task_status", ["running", "queued", "failed"]);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  if (body.message) {
    const { error: logError } = await supabase.from("task_logs").insert({
      task_id: body.taskId,
      level: "info",
      stage,
      message: body.message.slice(0, 1000),
    });

    if (logError) {
      console.warn("写入 task_logs 失败:", logError.message);
    }
  }

  return NextResponse.json({ success: true });
}
