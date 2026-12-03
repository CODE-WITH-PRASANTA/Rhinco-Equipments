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
    <div className="AdminErrToast-stack" aria-live="assertive">
      {errors.map((err) => (
        <div key={err.id} className="AdminErrToast-card" role="alert">
          <div className="AdminErrToast-head">
            <span className="AdminErrToast-title">{err.title}</span>
            <button
              type="button"
              className="AdminErrToast-close"
              aria-label="Dismiss error notification"
              onClick={() => dismiss(err.id)}
            >
              ×
            </button>
          </div>
          <p className="AdminErrToast-msg">
            <strong>What:</strong> {err.message}
          </p>
          <p className="AdminErrToast-why">
            <strong>Why:</strong> {err.why}
          </p>
          {err.code === "CHUNK_LOAD_ERROR" && (
            <button
              type="button"
              className="AdminErrToast-reload"
              onClick={() => window.location.reload()}
            >
              Reload Admin Panel
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

export default ErrorToastHost;
