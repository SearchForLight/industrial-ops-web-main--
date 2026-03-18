"use client";

import { useState } from "react";

export default function StartTrainingButton() {
  const [loading, setLoading] = useState(false);

  const handleStartTraining = async () => {
    const confirmed = window.confirm("确定要开始训练当前任务吗？");
    if (!confirmed) return;

    setLoading(true);

    try {
      const res = await fetch("/api/task/train", {
        method: "POST",
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "申请训练失败");
        return;
      }

      alert("训练任务已提交");
      window.location.href = "/advice";
    } catch (error) {
      console.error("申请训练失败:", error);
      alert("请求失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleStartTraining}
      disabled={loading}
      className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700 disabled:opacity-50"
    >
      {loading ? "提交中..." : "申请训练"}
    </button>
  );
}