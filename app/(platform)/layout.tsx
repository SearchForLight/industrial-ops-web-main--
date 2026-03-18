import Link from "next/link";

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white px-6 py-4">
        <div className="text-lg font-semibold">工业运维平台</div>
      </header>

      <nav className="flex gap-6 border-b bg-white px-6 py-3">
        <Link href="/dataset" className="text-sm text-gray-700 hover:text-blue-600">
          数据集上传
        </Link>
        <Link href="/advice" className="text-sm text-gray-700 hover:text-blue-600">
          模型建议
        </Link>
        <Link href="/history" className="text-sm text-gray-700 hover:text-blue-600">
          历史记录
        </Link>
      </nav>

      <main className="p-6">{children}</main>
    </div>
  );
}