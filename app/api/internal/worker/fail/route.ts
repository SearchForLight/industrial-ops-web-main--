import { NextResponse } from "next/server";
import { ensureWorkerAuthorized } from "@/lib/worker-auth";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

type FailRequestBody = {
  taskId?: string;
  errorMessage?: string;
  stage?: string;
};

const RETRY_DELAY_MS = 10_000;

export async function POST(request: Request) {
  const unauthorized = ensureWorkerAuthorized(request);
  if (unauthorized) return unauthorized;

  let body: FailRequestBody;

  try {
    body = (await request.json()) as FailRequestBody;
  } catch {
    return NextResponse.json({ error: "请求体必须是 JSON" }, { status: 400 });
  }

  if (!body.taskId) {
    return NextResponse.json({ error: "缺少 taskId" }, { status: 400 });
  }

  const stage = body.stage || "running";
  const message = (body.errorMessage || "未知错误").slice(0, 1000);

  const supabase = createSupabaseAdminClient();

  const { data: task, error: taskError } = await supabase
    .from("user_tasks")
    .select("id, retry_count")
    .eq("id", body.taskId)
    .eq("is_closed", false)
    .maybeSingle();

  if (taskError) {
    return NextResponse.json({ error: taskError.message }, { status: 500 });
  }

  if (!task) {
    return NextResponse.json({ error: "任务不存在或已关闭" }, { status: 404 });
  }

  const retryCount = (task.retry_count ?? 0) + 1;
  const nextRetryAt = new Date(Date.now() + RETRY_DELAY_MS).toISOString();

  const { error: updateError } = await supabase
    .from("user_tasks")
    .update({
      task_status: "failed",
      model_status: "failed",
      error_message: message,
      retry_count: retryCount,
      next_retry_at: nextRetryAt,
      last_heartbeat_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      training_stage: stage,
    })
    .eq("id", body.taskId)
    .eq("is_closed", false);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  const { error: logError } = await supabase.from("task_logs").insert({
    task_id: body.taskId,
    level: "error",
    stage,
    message,
  });

  if (logError) {
    console.warn("写入 task_logs 失败:", logError.message);
  }

  return NextResponse.json({ success: true, retryCount, nextRetryAt });
}
