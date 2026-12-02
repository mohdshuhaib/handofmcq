export class NetworkCancelledError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NetworkCancelledError";
  }
}

/**
 * Runs an async server action safely with:
 * - Immediate offline detection
 * - Live `offline` event listener that cancels waiting immediately if internet drops mid-request
 * - Timeout guard (default 15s) so a stalled socket never hangs the screen
 * - Optional external AbortSignal (for a Cancel button)
 */
export async function runNetworkSafeAction<T>(
  actionFn: () => Promise<T>,
  options?: { timeoutMs?: number; signal?: AbortSignal }
): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? 15000;

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new NetworkCancelledError(
      "No internet connection. Please reconnect and try again."
    );
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      if (typeof window !== "undefined") {
        window.removeEventListener("offline", onOffline);
      }
      if (options?.signal) {
        options.signal.removeEventListener("abort", onAbort);
      }
    };

    const fail = (msg: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new NetworkCancelledError(msg));
    };

    const onOffline = () => {
      fail("Internet connection lost. Request cancelled — your data is safe, please try again once connected.");
    };

    const onAbort = () => {
      fail("Submission cancelled. Your data is safe — you can submit again when ready.");
    };

    const timer = setTimeout(() => {
      fail("Request timed out due to slow or lost network. Your data is safe — please try again.");
    }, timeoutMs);

    if (typeof window !== "undefined") {
      window.addEventListener("offline", onOffline);
    }
    if (options?.signal) {
      if (options.signal.aborted) {
        onAbort();
        return;
      }
      options.signal.addEventListener("abort", onAbort);
    }

    actionFn()
      .then((res) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(res);
      })
      .catch((err) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      });
  });
}
