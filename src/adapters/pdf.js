import { Worker } from "node:worker_threads";
// Bound public-document parsing outside the Host event loop. Stop on unload/timeout.
export function extractPdf(bytes, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("PDF 读取已取消"));
      return;
    }
    const worker = new Worker(new URL("./pdf-worker.js", import.meta.url), {
      workerData: bytes,
      execArgv: [],
      resourceLimits: { maxOldGenerationSizeMb: 384 },
    });
    let done = false;
    const finish = (error, result) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      worker.terminate().catch(() => {});
      error ? reject(error) : resolve(result);
    };
    const abort = () => finish(new Error("PDF 读取已取消"));
    const timer = setTimeout(
      () => finish(new Error("PDF 读取超过 90 秒限制")),
      90000,
    );
    signal?.addEventListener("abort", abort, { once: true });
    worker.once("error", (error) => finish(error));
    worker.once("message", (message) =>
      finish(message.ok ? null : new Error(message.error), message),
    );
    worker.once("exit", (code) => {
      if (!done) finish(new Error(`PDF 解析进程提前结束：${code}`));
    });
  });
}
