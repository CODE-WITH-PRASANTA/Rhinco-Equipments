/**
 * Centralized Admin Panel Error Normalizer & Global Diagnostic Bus
 * Shows WHAT failed and WHY across API requests, uploads, and React runtime errors.
 */

const listeners = new Set();
let globalsInstalled = false;
let lastEmittedKey = "";
let lastEmittedAt = 0;

export const explainError = (err, fallbackTitle = "Admin action failed") => {
  if (!err) {
    return {
      title: fallbackTitle,
      message: "An unknown error occurred.",
      why: "No error details were returned.",
      code: "UNKNOWN_ERROR",
      status: null,
    };
  }

  if (
    err.name === "TypeError" &&
    /failed to fetch|networkerror|load failed|network request failed/i.test(
      err.message || ""
    )
  ) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    return {
      title: offline ? "Network offline" : "Backend server unreachable",
      message: offline
        ? "No active internet connection detected."
        : "Could not reach the backend API server.",
      why: offline
        ? "Reconnect to the internet and try again."
        : "Ensure the Backend server is running on its configured port and CORS is allowed.",
      code: offline ? "OFFLINE" : "NETWORK_UNREACHABLE",
      status: 0,
    };
  }

  if (err.name === "AbortError") {
    return {
      title: "Request timed out",
      message: "The server request was cancelled or timed out.",
      why: "Large media uploads or a slow database query exceeded the wait time.",
      code: "REQUEST_TIMEOUT",
      status: 408,
    };
  }

  if (
    err.name === "ChunkLoadError" ||
    /loading chunk|failed to fetch dynamically imported module/i.test(
      err.message || ""
    )
  ) {
    return {
      title: "Admin view failed to load",
      message: "A required script bundle failed to load.",
      why: "The dev server restarted or a new build was deployed. Refresh the browser tab.",
      code: "CHUNK_LOAD_ERROR",
      status: null,
    };
  }

  const status = err.status || err.statusCode || null;
  const serverReason = err.reason || err.detailsReason || "";
  const rawMessage = (typeof err === "string" ? err : err.message) || fallbackTitle;

  let why = serverReason;
  if (!why) {
    if (status === 400 || status === 422) {
      why = "One or more required fields or formats failed server validation.";
    } else if (status === 401 || status === 403) {
      why = "Admin authentication expired or access is denied. Sign in again.";
    } else if (status === 404) {
      why = "The selected record or API endpoint no longer exists.";
    } else if (status === 409) {
      why = "A conflicting record with the same code, slug, or email already exists.";
    } else if (status === 413) {
      why = "The uploaded image, document, or JSON payload exceeds the allowed size limit.";
    } else if (status >= 500) {
      why = "The backend or MongoDB encountered an unexpected error. Check server logs.";
    } else if (/undefined|null|cannot read properties|is not a function/i.test(rawMessage)) {
      why = "An Admin component encountered unexpected or missing record fields while rendering.";
    } else {
      why = "Verify the form values and backend connection, then try again.";
    }
  }

  return {
    title: status ? `${fallbackTitle} (HTTP ${status})` : fallbackTitle,
    message: rawMessage,
    why,
    code: err.code || (status ? `HTTP_${status}` : "ADMIN_ERROR"),
    status,
  };
};

export const formatErrorNotice = (err, fallbackTitle = "Operation failed") => {
  const { message, why } = explainError(err, fallbackTitle);
  return why && !message.includes(why) ? `${message} — Why: ${why}` : message;
};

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

export const reportAppError = (err, source = "Admin Runtime Error") => {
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
    if (!event?.error && event?.message === "Script error.") return;
    const err = event?.error || new Error(event?.message || "Unexpected admin runtime error");
    reportAppError(err, "Admin Runtime Error");
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event?.reason;
    if (!reason || reason?.name === "AbortError") return;
    reportAppError(
      reason instanceof Error ? reason : new Error(String(reason)),
      "Admin Async Error"
    );
  });
};
