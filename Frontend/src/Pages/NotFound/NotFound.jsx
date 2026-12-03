import React from "react";
import { Link, useLocation } from "react-router-dom";
import "./NotFound.css";

const NotFound = () => {
  const { pathname } = useLocation();

  return (
    <section className="Rhinco404-wrap">
      <div className="Rhinco404-card">
        <span className="Rhinco404-code">404 • PAGE NOT FOUND</span>
        <h1>We could not find that page</h1>
        <p className="Rhinco404-detail">
          <strong>What happened:</strong> No page exists at <code>{pathname}</code>.
        </p>
        <p className="Rhinco404-why">
          <strong>Why:</strong> The URL may have been mistyped, the bookmark is outdated, or the product/page has been removed.
        </p>
        <div className="Rhinco404-actions">
          <Link to="/" className="Rhinco404-btn Rhinco404-btn--primary">
            Back to Home
          </Link>
          <Link to="/products" className="Rhinco404-btn Rhinco404-btn--secondary">
            Browse Products
          </Link>
          <Link to="/machinery" className="Rhinco404-btn Rhinco404-btn--secondary">
            View Machinery
          </Link>
        </div>
      </div>
    </section>
  );
};

export default NotFound;
