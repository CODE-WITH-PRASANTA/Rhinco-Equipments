import React, { useEffect, useState } from "react";
import {
  installGlobalErrorListeners,
  subscribeAppErrors,
} from "../../utils/errorHandler";
import "./ErrorToastHost.css";

const ErrorToastHost = () => {
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    installGlobalErrorListeners();
    const unsubscribe = subscribeAppErrors((entry) => {
      setErrors((prev) => [entry, ...prev].slice(0, 3));
    });
    return unsubscribe;
  }, []);

  if (errors.length === 0) return null;

  const dismiss = (id) => {
    setErrors((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="RhincoErrToast-stack" aria-live="assertive">
      {errors.map((err) => (
        <div key={err.id} className="RhincoErrToast-card" role="alert">
          <div className="RhincoErrToast-head">
            <span className="RhincoErrToast-title">{err.title}</span>
            <button
              type="button"
              className="RhincoErrToast-close"
              aria-label="Dismiss error notification"
              onClick={() => dismiss(err.id)}
            >
              ×
            </button>
          </div>
          <p className="RhincoErrToast-msg">
            <strong>What:</strong> {err.message}
          </p>
          <p className="RhincoErrToast-why">
            <strong>Why:</strong> {err.why}
          </p>
          {err.code === "CHUNK_LOAD_ERROR" && (
            <button
              type="button"
              className="RhincoErrToast-reload"
              onClick={() => window.location.reload()}
            >
              Reload Page
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

export default ErrorToastHost;
