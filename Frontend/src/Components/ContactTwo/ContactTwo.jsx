import React, { useState } from "react";
import {
  UserRound,
  Mail,
  BookOpen,
  MessageSquare,
  Send,
  Leaf,
  CheckCircle2,
  AlertCircle,
  Headset,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";

import Farmer from "../../assets/farmer.png";
import "./ContactTwo.css";

const API_URL = import.meta.env.VITE_API_URL;
const ENQUIRIES_API = `${API_URL}/enquiries`;

const ContactTwo = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setSuccess(false);
    setErrorMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage("");

    try {
      const res = await fetch(ENQUIRIES_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: "Not Provided",
          subject: formData.subject || "RHINO Tractor Attachment Enquiry",
          message: formData.message,
          enquiryType: "General Contact",
          productOrEquipment: "RHINO Tractor Attachments & Implements",
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccess(true);
        setFormData({
          name: "",
          email: "",
          subject: "",
          message: "",
        });
      } else {
        setErrorMessage(
          data.message || "Failed to submit enquiry. Please try again."
        );
      }
    } catch (err) {
      console.error("Enquiry submission failed:", err);
      setErrorMessage("Network error: Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="ContactTwo-section" id="send-message">
      <div className="ContactTwo-container">
        {/* LEFT VISUAL CARD (MATCHES RIGHT COLUMN HEIGHT) */}
        <div className="ContactTwo-visual">
          <div className="ContactTwo-image">
            <img
              src={Farmer}
              alt="RHINO tractor attachments and agricultural equipment support in Odisha"
              loading="lazy"
            />
            <div className="ContactTwo-image-overlay"></div>
          </div>

          <div className="ContactTwo-image-decoration" aria-hidden="true">
            <Leaf size={26} />
          </div>

          <a
            href="tel:+919583195951"
            className="ContactTwo-floating-card"
          >
            <div className="ContactTwo-floating-icon">
              <Headset size={21} />
            </div>

            <div>
              <strong>RHINO Support Desk</strong>
              <span>+91 95831 95951 · Odisha &amp; India</span>
            </div>

            <ArrowUpRight className="ContactTwo-floating-arrow" size={18} />
          </a>

          <div className="ContactTwo-image-caption">
            <div className="ContactTwo-caption-icon">
              <ShieldCheck size={20} />
            </div>

            <div>
              <strong>Modern Farming Implements</strong>
              <span>Cuttack · Bhubaneswar · Pan-India</span>
            </div>
          </div>
        </div>

        {/* RIGHT CONTACT CONTENT */}
        <div className="ContactTwo-content">
          <div className="ContactTwo-header-block">
            <div className="ContactTwo-label">
              <span className="ContactTwo-label-line"></span>
              <Leaf size={16} />
              <span>RHINO · GET IN TOUCH</span>
            </div>

            <div className="ContactTwo-heading">
              <h2>
                Request Tractor Attachment
                <span> Prices &amp; Quotes.</span>
              </h2>

              <p className="ContactTwo-description">
                Quality Tractor Attachments &amp; Agricultural Implements for Modern
                Farming. Ask RHINO for the latest{" "}
                <strong>tractor attachment price list</strong> in Cuttack and
                Bhubaneswar, loader attachment dealers, or farm equipment
                availability across Odisha and India.
              </p>
            </div>
          </div>

          <form className="ContactTwo-form" onSubmit={handleSubmit}>
            <div className="ContactTwo-form-heading">
              <div>
                <h3>Send Us A Message</h3>
                <p>
                  2nd Floor, Naya Chowk, Madhupatna, Cuttack, Odisha – 753010
                </p>
              </div>

              <div className="ContactTwo-form-icon">
                <MessageSquare size={22} />
              </div>
            </div>

            {success && (
              <div className="ContactTwo-success" role="status">
                <CheckCircle2 size={21} />
                <span>
                  Your enquiry has been submitted to RHINO! Our team in Cuttack
                  &amp; Bhubaneswar will contact you shortly.
                </span>
              </div>
            )}

            {errorMessage && (
              <div className="ContactTwo-error" role="alert">
                <AlertCircle size={20} />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="ContactTwo-fields">
              <div className="ContactTwo-input-group">
                <label htmlFor="contacttwo-name">
                  Your Name <span>*</span>
                </label>

                <div className="ContactTwo-input-wrapper">
                  <UserRound size={19} />

                  <input
                    id="contacttwo-name"
                    type="text"
                    name="name"
                    placeholder="Enter your full name"
                    value={formData.name}
                    onChange={handleChange}
                    autoComplete="name"
                    required
                  />
                </div>
              </div>

              <div className="ContactTwo-input-group">
                <label htmlFor="contacttwo-email">
                  Email Address <span>*</span>
                </label>

                <div className="ContactTwo-input-wrapper">
                  <Mail size={19} />

                  <input
                    id="contacttwo-email"
                    type="email"
                    name="email"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="ContactTwo-input-group">
              <label htmlFor="contacttwo-subject">Subject</label>

              <div className="ContactTwo-input-wrapper">
                <BookOpen size={19} />

                <input
                  id="contacttwo-subject"
                  type="text"
                  name="subject"
                  placeholder="e.g., Tractor Loader Price List, Rotavator Enquiry"
                  value={formData.subject}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="ContactTwo-input-group">
              <label htmlFor="contacttwo-message">
                Your Message <span>*</span>
              </label>

              <div className="ContactTwo-textarea-wrapper">
                <MessageSquare size={19} />

                <textarea
                  id="contacttwo-message"
                  name="message"
                  placeholder="Share your tractor HP, required attachments, or delivery city..."
                  value={formData.message}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="ContactTwo-submit"
              disabled={loading}
            >
              <span>{loading ? "Sending..." : "Send Your Message"}</span>
              <Send size={19} />
            </button>

            <div className="ContactTwo-form-footer">
              <ShieldCheck size={16} />
              <span>
                Your information is safe with RHINO · Direct support at +91
                95831 95951.
              </span>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};

export default ContactTwo;