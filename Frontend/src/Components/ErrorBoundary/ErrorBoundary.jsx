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
    console.error("[Frontend ErrorBoundary caught crash]:", error, errorInfo);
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

  handleGoHome = () => {
    this.handleRetry();
    window.location.href = "/";
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const explained = explainError(
      this.state.error,
      "Page Rendering Error"
    );
    const currentPath =
      typeof window !== "undefined" ? window.location.pathname : "/";

    return (
      <div className="RhincoEB-wrap" role="alert">
        <div className="RhincoEB-card">
          <div className="RhincoEB-badgeRow">
            <span className="RhincoEB-badge">Application Error</span>
            <span className="RhincoEB-code">{explained.code}</span>
          </div>

          <h1>Something went wrong displaying this page</h1>
          <p className="RhincoEB-subtitle">
            We caught an unexpected error on <code>{currentPath}</code> so the rest of the site stayed safe.
          </p>

          <div className="RhincoEB-grid">
            <div className="RhincoEB-box">
              <span>What happened</span>
              <strong>{explained.message}</strong>
            </div>

            <div className="RhincoEB-box RhincoEB-box--why">
              <span>Why this error appeared</span>
              <p>{explained.why}</p>
            </div>
          </div>

          <div className="RhincoEB-actions">
            <button
              type="button"
              className="RhincoEB-btn RhincoEB-btn--primary"
              onClick={this.handleRetry}
            >
              Try Again
            </button>
            <button
              type="button"
              className="RhincoEB-btn RhincoEB-btn--secondary"
              onClick={this.handleReload}
            >
              Reload Page
            </button>
            <button
              type="button"
              className="RhincoEB-btn RhincoEB-btn--ghost"
              onClick={this.handleGoHome}
            >
              Back to Home
            </button>
          </div>

          {(this.state.error?.stack || this.state.componentStack) && (
            <div className="RhincoEB-detailsWrap">
              <button
                type="button"
                className="RhincoEB-toggleDetails"
                onClick={() =>
                  this.setState((prev) => ({ showDetails: !prev.showDetails }))
                }
              >
                {this.state.showDetails
                  ? "Hide Technical Diagnostics"
                  : "Show Technical Diagnostics"}
              </button>

              {this.state.showDetails && (
                <pre className="RhincoEB-trace">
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
