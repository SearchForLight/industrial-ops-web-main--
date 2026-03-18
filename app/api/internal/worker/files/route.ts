import { NextResponse } from "next/server";
import { ensureWorkerAuthorized } from "@/lib/worker-auth";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

type FilesRequestBody = {
  taskId?: string;
};

export async function POST(request: Request) {
  const unauthorized = ensureWorkerAuthorized(request);
  if (unauthorized) return unauthorized;

  let body: FilesRequestBody;

  try {
    body = (await request.json()) as FilesRequestBody;
  } catch {
    return NextResponse.json({ error: "请求体必须是 JSON" }, { status: 400 });
  }

  if (!body.taskId) {
    return NextResponse.json({ error: "缺少 taskId" }, { status: 400 });
  }

  const supabase = createSupabaseAdminClient();

  const { data: task, error: taskError } = await supabase
    .from("user_tasks")
    .select("id, task_status")
    .eq("id", body.taskId)
    .eq("is_closed", false)
    .maybeSingle();

  if (taskError) {
    return NextResponse.json({ error: taskError.message }, { status: 500 });
  }

  if (!task) {
    return NextResponse.json({ error: "任务不存在或已关闭" }, { status: 404 });
  }

  if (task.task_status !== "running") {
    return NextResponse.json({ error: "任务不在 running 状态" }, { status: 400 });
  }

  const { data: fileRows, error: fileError } = await supabase
    .from("task_files")
    .select("file_name, storage_path, mime_type, size_bytes")
    .eq("task_id", body.taskId)
    .order("file_name", { ascending: true });

  if (fileError) {
    return NextResponse.json({ error: fileError.message }, { status: 500 });
  }

  if (!fileRows || fileRows.length === 0) {
    return NextResponse.json({ error: "任务没有可下载文件" }, { status: 400 });
  }

  const paths = fileRows.map((file) => file.storage_path);

  const { data: signedRows, error: signedError } = await supabase.storage
    .from("datasets")
    .createSignedUrls(paths, 60 * 30);

  if (signedError) {
    return NextResponse.json({ error: signedError.message }, { status: 500 });
  }

  const files = fileRows.map((file, index) => ({
    fileName: file.file_name,
    storagePath: file.storage_path,
    mimeType: file.mime_type,
    sizeBytes: file.size_bytes,
    signedUrl: signedRows?.[index]?.signedUrl ?? null,
  }));

  return NextResponse.json({ files });
}
