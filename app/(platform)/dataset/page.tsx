import { createServerSupabaseClient } from "@/lib/supabase-server";
import CloseTaskButton from "@/components/close-task-button";
import DatasetUploadForm from "@/components/dataset-upload-form";
import StartTrainingButton from "@/components/start-training-button";

export default async function DatasetPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let task: {
    id: string;
    dataset_name: string;
    dataset_type: string;
    task_status: string;
    progress: number;
    model_status: string;
    dataset_status?: string | null;
  } | null = null;

  let fileCount = 0;

  if (user) {
    const { data } = await supabase
      .from("user_tasks")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_closed", false)
      .maybeSingle();

    task = data;

    if (task) {
      const { count } = await supabase
        .from("task_files")
        .select("*", { count: "exact", head: true })
        .eq("task_id", task.id);

      fileCount = count ?? 0;
    }
  }

  const canStartTraining =
    !!task && task.task_status === "idle" && fileCount > 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">数据集上传</h1>

      {!task ? (
        <DatasetUploadForm />
      ) : (
        <div className="space-y-4 rounded-lg border p-6">
          <h2 className="text-xl font-semibold">当前任务</h2>

          <div className="space-y-2 text-sm">
            <p>
              <span className="font-medium">数据集名称：</span>
              {task.dataset_name}
            </p>
            <p>
              <span className="font-medium">数据类型：</span>
              {task.dataset_type}
            </p>
            <p>
              <span className="font-medium">任务状态：</span>
              {task.task_status}
            </p>
            <p>
              <span className="font-medium">训练进度：</span>
              {task.progress}%
            </p>
            <p>
              <span className="font-medium">模型状态：</span>
              {task.model_status}
            </p>
            <p>
              <span className="font-medium">文件数量：</span>
              {fileCount}
            </p>
          </div>

          {task.task_status === "idle" && fileCount === 0 && (
            <p className="rounded-md bg-yellow-50 px-3 py-2 text-sm text-yellow-700">
              当前任务还没有可用的文件记录，暂时不能申请训练。
            </p>
          )}

          <div className="flex gap-3">
            {canStartTraining && <StartTrainingButton />}
            <CloseTaskButton />
          </div>
        </div>
      )}
    </div>
  );
}