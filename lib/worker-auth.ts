import { NextResponse } from "next/server";

export function ensureWorkerAuthorized(request: Request): NextResponse | null {
  const expectedToken = process.env.WORKER_SHARED_TOKEN;

  if (!expectedToken) {
    return NextResponse.json(
      { error: "服务器缺少 WORKER_SHARED_TOKEN 配置" },
      { status: 500 }
    );
  }

  const incomingToken = request.headers.get("x-worker-token");

  if (!incomingToken || incomingToken !== expectedToken) {
    return NextResponse.json({ error: "未授权的 Worker 请求" }, { status: 401 });
  }

  return null;
}
