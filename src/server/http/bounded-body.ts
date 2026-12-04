export class BodyLimitError extends Error {}

// Count the bytes received even when a proxy omits the content length.
export async function boundedBody(request: Request, limit: number): Promise<Blob> {
  if (Number(request.headers.get("content-length")) > limit) throw new BodyLimitError();
  const reader = request.body?.getReader();
  const chunks: ArrayBuffer[] = [];
  let received = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > limit) {
          await reader.cancel();
          throw new BodyLimitError();
        }
        chunks.push(new Uint8Array(value).buffer);
      }
    } finally {
      reader.releaseLock();
    }
  }
  return new Blob(chunks, { type: request.headers.get("content-type") ?? "" });
}
