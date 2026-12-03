/**
 * Centralized Frontend Error Normalizer & Global Error Bus
 * Translates HTTP, Network, JSON, and JS Runtime errors into clear:
 * - WHAT error occurred (`title` / `message`)
 * - WHY it happened (`why` / explanation)
 */

const listeners = new Set();
let globalsInstalled = false;
let lastEmittedKey = "";
let lastEmittedAt = 0;

export const explainError = (err, fallbackTitle = "Something went wrong") => {
  if (!err) {
    return {
      title: fallbackTitle,
      message: "An unknown error occurred.",
      why: "No technical error details were returned.",
      code: "UNKNOWN_ERROR",
      status: null,
    };
  }

  // Network offline or backend server unreachable (TypeError: Failed to fetch / NetworkError)
  if (
    err.name === "TypeError" &&
    /failed to fetch|networkerror|load failed|network request failed/i.test(
      err.message || ""
    )
  ) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    return {
      title: offline ? "You are offline" : "Unable to reach server",
      message: offline
        ? "No active internet connection detected."
        : "Failed to connect to the backend API server.",
      why: offline
        ? "Check your Wi-Fi or mobile network connection and try again."
        : "The backend server may be offline or blocked by CORS/firewall settings.",
      code: offline ? "OFFLINE" : "NETWORK_UNREACHABLE",
      status: 0,
    };
  }

  // Request timeout / AbortController cancellation
  if (err.name === "AbortError") {
    return {
      title: "Request timed out",
      message: "The operation took too long and was cancelled.",
      why: "The server did not respond in time. Check connection stability and retry.",
      code: "REQUEST_TIMEOUT",
      status: 408,
    };
  }

  // Dynamic Vite chunk/module load failure after deployment
  if (
    err.name === "ChunkLoadError" ||
    /loading chunk|failed to fetch dynamically imported module/i.test(
      err.message || ""
    )
  ) {
    return {
      title: "Page module failed to load",
      message: "A required application file could not be downloaded.",
      why: "A newer version of the app may have been deployed or your connection dropped mid-load. Reloading the page usually resolves this.",
      code: "CHUNK_LOAD_ERROR",
      status: null,
    };
  }

  const status = err.status || err.statusCode || null;
  const serverReason = err.reason || err.detailsReason || "";
  const rawMessage =
    (typeof err === "string" ? err : err.message) || fallbackTitle;

  let why = serverReason;
  if (!why) {
    if (status === 400 || status === 422) {
      why = "One or more submitted fields were invalid or missing required values.";
    } else if (status === 401) {
      why = "Your login session is missing or expired. Please sign in again.";
    } else if (status === 403) {
      why = "You do not have permission to perform this action.";
    } else if (status === 404) {
      why = "The requested item or API route does not exist or may have been deleted.";
    } else if (status === 409) {
      why = "A conflicting record with the same unique identifier already exists.";
    } else if (status === 413) {
      why = "The uploaded image, document, or payload exceeds the maximum allowed size.";
    } else if (status >= 500) {
      why = "The backend encountered an unexpected server or database error.";
    } else if (/undefined|null|cannot read properties|is not a function/i.test(rawMessage)) {
      why = "A component received incomplete or unexpected data while rendering.";
    } else {
      why = "Verify your input or network connection and try again.";
    }
  }

  return {
    title: status ? `${fallbackTitle} (HTTP ${status})` : fallbackTitle,
    message: rawMessage,
    why,
    code: err.code || (status ? `HTTP_${status}` : "APP_ERROR"),
    status,
  };
};

/**
 * Parses a fetch Response into JSON, throwing a richly annotated Error with
 * `{ status, code, reason, details }` when the response fails.
 */
export const parseApiResponse = async (res, fallbackMessage = "Request failed") => {
  const contentType = res.headers?.get?.("content-type") || "";
  let data = null;

  if (contentType.includes("application/json")) {
    data = await res.json().catch(() => null);
  } else {
    const text = await res.text().catch(() => "");
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text ? { message: text.slice(0, 200) } : null;
    }
  }

  if (!res.ok || data?.success === false) {
    const err = new Error(
      data?.message || `${fallbackMessage} (HTTP ${res.status})`
    );
    err.status = res.status;
    err.code = data?.code || `HTTP_${res.status}`;
    err.reason = data?.reason || "";
    err.details = data?.details || null;
    throw err;
  }

  return data;
};

export const subscribeAppErrors = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const reportAppError = (err, source = "Application Error") => {
  const explained = explainError(err, source);
  const key = `${explained.code}:${explained.message}`;
  const now = Date.now();
  if (key === lastEmittedKey && now - lastEmittedAt < 2500) {
    return explained;
  }
  lastEmittedKey = key;
  lastEmittedAt = now;

  const entry = {
    id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
    ...explained,
    source,
    timestamp: new Date().toLocaleTimeString(),
  };

  listeners.forEach((fn) => {
    try {
      fn(entry);
    } catch {
      // Ignore listener failure
    }
  });

  return explained;
};

export const installGlobalErrorListeners = () => {
  if (globalsInstalled || typeof window === "undefined") return;
  globalsInstalled = true;

  window.addEventListener("error", (event) => {
    // Ignore third-party script CORS noise ("Script error.")
    if (!event?.error && event?.message === "Script error.") return;
    const err = event?.error || new Error(event?.message || "Unexpected runtime error");
    reportAppError(err, "Runtime Error");
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event?.reason;
    if (!reason || reason?.name === "AbortError") return;
    reportAppError(
      reason instanceof Error ? reason : new Error(String(reason)),
      "Async Request Error"
    );
  });
};
