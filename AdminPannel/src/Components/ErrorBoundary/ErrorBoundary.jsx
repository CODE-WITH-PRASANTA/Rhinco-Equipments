import React from "react";
import { explainError } from "../../utils/errorHandler";
import "./ErrorBoundary.css";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      componentStack: "",
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      componentStack: errorInfo?.componentStack || "",
    });
    console.error("[AdminPanel ErrorBoundary caught crash]:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({
      hasError: false,
      error: null,
      componentStack: "",
      showDetails: false,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  handleDashboard = () => {
    this.handleRetry();
    window.location.href = "/";
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const explained = explainError(this.state.error, "Admin Panel Crash");
    const currentPath =
      typeof window !== "undefined" ? window.location.pathname : "/";

    return (
      <div className="AdminEB-wrap" role="alert">
        <div className="AdminEB-card">
          <div className="AdminEB-badgeRow">
            <span className="AdminEB-badge">Admin Runtime Error</span>
            <span className="AdminEB-code">{explained.code}</span>
          </div>

          <h1>Something failed in this Admin screen</h1>
          <p className="AdminEB-subtitle">
            An unexpected error occurred on route <code>{currentPath}</code>. The diagnostic details below explain what broke and why.
          </p>

          <div className="AdminEB-grid">
            <div className="AdminEB-box">
              <span>What failed</span>
              <strong>{explained.message}</strong>
            </div>

            <div className="AdminEB-box AdminEB-box--why">
              <span>Why this error occurred</span>
              <p>{explained.why}</p>
            </div>
          </div>

          <div className="AdminEB-actions">
            <button
              type="button"
              className="AdminEB-btn AdminEB-btn--primary"
              onClick={this.handleRetry}
            >
              Retry View
            </button>
            <button
              type="button"
              className="AdminEB-btn AdminEB-btn--secondary"
              onClick={this.handleReload}
            >
              Reload Admin Panel
            </button>
            <button
              type="button"
              className="AdminEB-btn AdminEB-btn--ghost"
              onClick={this.handleDashboard}
            >
              Go to Dashboard
            </button>
          </div>

          {(this.state.error?.stack || this.state.componentStack) && (
            <div className="AdminEB-detailsWrap">
              <button
                type="button"
                className="AdminEB-toggleDetails"
                onClick={() =>
                  this.setState((prev) => ({ showDetails: !prev.showDetails }))
                }
              >
                {this.state.showDetails
                  ? "Hide Technical Stack Trace"
                  : "Show Technical Stack Trace"}
              </button>

              {this.state.showDetails && (
                <pre className="AdminEB-trace">
                  {[this.state.error?.stack, this.state.componentStack]
                    .filter(Boolean)
                    .join("\n\nComponent Stack:")}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
