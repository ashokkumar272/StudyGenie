const API_BASE_URL = import.meta.env?.VITE_API_URL || "";

/**
 * Sends a POST request expecting a Server-Sent Events (SSE) stream,
 * invoking callbacks as `meta`, `chunk`, `done`, and `error` events arrive.
 */
export async function postSSE(
  path,
  body,
  { signal, onMeta, onChunk, onDone, onError } = {}
) {
  const token = globalThis.localStorage?.getItem("token");
  const headers = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...body, stream: true }),
    signal,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson?.message) message = errJson.message;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/event-stream") || !response.body) {
    const data = await response.json();
    onDone?.(data);
    return data;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let finalData = null;

  const dispatchBlock = (block) => {
    if (!block.trim()) return;
    let eventName = "message";
    const dataLines = [];
    for (const rawLine of block.split("\n")) {
      const line = rawLine.replace(/\r$/, "");
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (!dataLines.length) return;

    let payload;
    try {
      payload = JSON.parse(dataLines.join("\n"));
    } catch {
      return;
    }

    if (eventName === "meta") {
      onMeta?.(payload);
    } else if (eventName === "chunk") {
      if (payload?.text) onChunk?.(payload.text);
    } else if (eventName === "done") {
      finalData = payload;
      onDone?.(payload);
    } else if (eventName === "error") {
      finalData = payload;
      onError?.(payload);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      // CR and LF may arrive in separate network reads.
      buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, "\n");
      let sepIdx;
      while ((sepIdx = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, sepIdx);
        buffer = buffer.slice(sepIdx + 2);
        dispatchBlock(block);
      }
    }
    buffer += decoder.decode().replace(/\r\n/g, "\n");
    if (buffer.trim()) {
      dispatchBlock(buffer);
    }
  } finally {
    reader.releaseLock();
  }

  if (finalData === null) {
    throw new Error("Reply interrupted. Please try again.");
  }
  return finalData;
}
