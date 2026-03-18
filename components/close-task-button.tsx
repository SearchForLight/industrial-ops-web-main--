"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CloseTaskButton() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleCloseTask = async () => {
    const confirmed = window.confirm("确定要关闭当前任务吗？关闭后才能重新上传新的数据集。");
    if (!confirmed) return;

    setLoading(true);

    try {
      const res = await fetch("/api/task/close", {
        method: "POST",
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "关闭任务失败");
        setLoading(false);
        return;
      }

      alert("当前任务已关闭");
      router.refresh();
    } catch {
      alert("请求失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleCloseTask}
      disabled={loading}
      className="rounded bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50"
    >
      {loading ? "关闭中..." : "关闭当前任务"}
    </button>
  );
}