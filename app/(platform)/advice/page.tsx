import { createServerSupabaseClient } from "@/lib/supabase-server";
import MockCompleteButton from "@/components/mock-complete-button";

export default async function AdvicePage() {
  const isDev = process.env.NODE_ENV === "development";
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let task = null;

  if (user) {
    const { data } = await supabase
      .from("user_tasks")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_closed", false)
      .maybeSingle();

    task = data;
  }

  if (!task) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">模型建议</h1>
        <div className="rounded-lg border bg-white p-6">
          <p className="text-gray-600">
            当前没有任务，请先去数据集上传页创建任务。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">模型建议</h1>

      <div className="rounded-lg border bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold">当前训练状态</h2>
        <div className="space-y-2 text-sm">
          <p>
            <span className="font-medium">数据集名称：</span>
            {task.dataset_name}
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
        </div>
      </div>

      {task.model_status !== "ready" ? (
        <div className="rounded-lg border bg-white p-6 space-y-4">
          <p className="text-gray-600">
            当前模型尚不可用。请等待训练完成后再进行提问。
          </p>

          {isDev && (task.task_status === "queued" || task.task_status === "running") && (
            <MockCompleteButton />
          )}
        </div>
      ) : (
        <div className="rounded-lg border bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold">提问区</h2>
          <p className="text-gray-600">
            模型已经可用，下一步我们会在这里接入小样本提问表单。
          </p>
        </div>
      )}
    </div>
  );
}