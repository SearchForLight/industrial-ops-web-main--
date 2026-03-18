"use client";

import { useState } from "react";

export default function MockCompleteButton() {
  const [loading, setLoading] = useState(false);

  const handleMockComplete = async () => {
    setLoading(true);

    try {
      const res = await fetch("/api/task/mock-complete", {
        method: "POST",
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "模拟完成失败");
        return;
      }

      alert("已模拟训练完成");
      window.location.href = "/advice";
    } catch (error) {
      console.error("模拟完成失败:", error);
      alert("请求失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleMockComplete}
      disabled={loading}
      className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
    >
      {loading ? "处理中..." : "模拟训练完成（开发阶段）"}
    </button>
  );
}