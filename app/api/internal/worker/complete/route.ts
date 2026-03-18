import { NextResponse } from "next/server";
import { ensureWorkerAuthorized } from "@/lib/worker-auth";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

type CompleteRequestBody = {
  taskId?: string;
  modelUri?: string;
  metrics?: Record<string, unknown>;
};

export async function POST(request: Request) {
  const unauthorized = ensureWorkerAuthorized(request);
  if (unauthorized) return unauthorized;

  let body: CompleteRequestBody;

  try {
    body = (await request.json()) as CompleteRequestBody;
  } catch {
    return NextResponse.json({ error: "请求体必须是 JSON" }, { status: 400 });
  }

  if (!body.taskId) {
    return NextResponse.json({ error: "缺少 taskId" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const supabase = createSupabaseAdminClient();

  const { error: updateError } = await supabase
    .from("user_tasks")
    .update({
      task_status: "completed",
      model_status: "ready",
      progress: 100,
      training_stage: "completed",
      model_uri: body.modelUri ?? null,
      training_metrics: body.metrics ?? null,
      error_message: null,
      finished_at: now,
      next_retry_at: null,
      updated_at: now,
      last_heartbeat_at: now,
    })
    .eq("id", body.taskId)
    .eq("is_closed", false);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  const { error: logError } = await supabase.from("task_logs").insert({
    task_id: body.taskId,
    level: "info",
    stage: "completed",
    message: "任务完成，模型可用",
  });

  if (logError) {
    console.warn("写入 task_logs 失败:", logError.message);
  }

  return NextResponse.json({ success: true });
}
