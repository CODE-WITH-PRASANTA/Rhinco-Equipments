import React, { useState } from "react";
import {
  Plus,
  Minus,
  ArrowUpRight,
  MessageCircle,
  Leaf,
  Send,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import "./FandQ.css";

const API_URL = import.meta.env.VITE_API_URL;
const ENQUIRIES_API = `${API_URL}/enquiries`;

const faqData = [
  {
    question: "Where can I find the latest tractor attachment price list in Odisha?",
    answer:
      "RHINO provides updated tractor attachment price list guidance and quotes for farmers, contractors, and dealers across Cuttack, Bhubaneswar, and Odisha. Call +91 95831 95951 or submit the form for model-wise pricing.",
  },
  {
    question: "Do you supply agricultural equipment in Cuttack and Bhubaneswar?",
    answer:
      "Yes. Our head office is at 2nd Floor, Naya Chowk, Madhupatna, Cuttack, Odisha – 753010, and we serve Cuttack, Bhubaneswar, and surrounding districts with tractor attachments, implements, and pan-India dispatch.",
  },
  {
    question: "Are you among the tractor loader attachment dealers near Bhubaneswar?",
    answer:
      "Yes. We support buyers looking for tractor attachments for agriculture and loader fittings near Bhubaneswar and Odisha, helping match compatible implements to your tractor HP and field requirements.",
  },
  {
    question: "How do tractor agriculture equipment prices vary by implement?",
    answer:
      "Tractor agriculture equipment prices depend on steel gauge, hydraulic specs, tractor HP compatibility, and delivery location. Share your tractor brand and required attachment to receive an accurate estimate.",
  },
  {
    question: "How can I request tractor implements & attachments prices for bulk or farm use?",
    answer:
      "Use the Ask Your Questions form on this page with your name, email, subject, and implement details. Our RHINO team reviews both single-farm orders and dealer enquiries.",
  },
  {
    question: "What makes RHINO reliable for agriculture and farm equipment in India?",
    answer:
      "Quality Tractor Attachments & Agricultural Implements for Modern Farming—backed by durable fabrication, practical technical guidance, genuine spare support, and responsive service across Odisha and India.",
  },
  {
    question: "How quickly will your team respond to a FAQ or price enquiry?",
    answer:
      "Our support desk responds promptly during business hours. For urgent tractor attachment or breakdown assistance, call +91 95831 95951 directly.",
  },
];

const FandQ = () => {
  const [activeIndex, setActiveIndex] = useState(0);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    question: "",
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleToggle = (index) => {
    setActiveIndex((previousIndex) =>
      previousIndex === index ? null : index
    );
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));

    setSubmitted(false);
    setErrorMessage("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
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
          subject: formData.subject || "RHINO FAQ & Price Enquiry",
          message: formData.question,
          enquiryType: "FAQ Enquiry",
          productOrEquipment: "RHINO Tractor Attachments & Implements",
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSubmitted(true);
        setFormData({
          name: "",
          email: "",
          subject: "",
          question: "",
        });
      } else {
        setErrorMessage(
          data.message || "Failed to submit your question. Please try again."
        );
      }
    } catch (err) {
      console.error("FAQ enquiry submission failed:", err);
      setErrorMessage("Network error: Could not reach the server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="faq-contact-section" id="faq">
      <div className="faq-contact-container">
        {/* SECTION HEADER */}
        <div className="faq-section-heading">
          <div className="faq-heading-tag">
            <Leaf size={17} />
            <span>RHINO · HELP &amp; SUPPORT</span>
          </div>

          <h2>
            Tractor Attachments FAQ &amp;
            <span> Price Guide.</span>
          </h2>

          <p>
            Quality Tractor Attachments &amp; Agricultural Implements for Modern
            Farming. Find answers on <strong>tractor attachments in Odisha</strong>,{" "}
            <strong>agricultural equipment in Cuttack</strong>,{" "}
            <strong>tractor attachment price list</strong> near Bhubaneswar, and{" "}
            <strong>agriculture and farm equipment in India</strong>.
          </p>
        </div>

        {/* MAIN CONTENT */}
        <div className="faq-main-grid">
          {/* LEFT FAQ */}
          <div className="faq-left">
            <div className="faq-list">
              {faqData.map((item, index) => {
                const isOpen = activeIndex === index;

                return (
                  <div
                    className={`faq-item ${
                      isOpen ? "faq-item-active" : ""
                    }`}
                    key={index}
                  >
                    <button
                      type="button"
                      className="faq-question"
                      onClick={() => handleToggle(index)}
                      aria-expanded={isOpen}
                    >
                      <span className="faq-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>

                      <span className="faq-question-text">
                        {item.question}
                      </span>

                      <span className="faq-icon">
                        {isOpen ? <Minus size={19} /> : <Plus size={19} />}
                      </span>
                    </button>

                    <div
                      className={`faq-answer-wrapper ${
                        isOpen ? "faq-answer-open" : ""
                      }`}
                    >
                      <div className="faq-answer">{item.answer}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* FAQ BOTTOM NOTE */}
            <a href="tel:+919583195951" className="faq-bottom-note">
              <div className="faq-note-icon">
                <MessageCircle size={22} />
              </div>

              <div className="faq-note-content">
                <h4>Need an immediate tractor attachment price list?</h4>
                <p>
                  Call RHINO at +91 95831 95951 · Madhupatna, Cuttack &amp;
                  Bhubaneswar support.
                </p>
              </div>

              <ArrowUpRight className="faq-note-arrow" size={24} />
            </a>
          </div>

          {/* RIGHT CONTACT FORM */}
          <div className="faq-right">
            <div className="faq-form-header">
              <div className="faq-form-icon">
                <MessageCircle size={24} />
              </div>

              <span className="faq-form-label">RHINO · LET&apos;S TALK</span>

              <h3>
                Ask Your
                <span> Questions</span>
              </h3>

              <p>
                Request tractor implements &amp; attachments prices, loader
                compatibility details, or delivery support across Odisha and
                India.
              </p>
            </div>

            {submitted && (
              <div className="faq-success-message" role="status">
                <CheckCircle2 size={20} />
                <span>
                  Your enquiry has been submitted to RHINO! Our team will reply
                  shortly.
                </span>
              </div>
            )}

            {errorMessage && (
              <div className="faq-error-message" role="alert">
                <AlertCircle size={20} />
                <span>{errorMessage}</span>
              </div>
            )}

            <form className="faq-contact-form" onSubmit={handleSubmit}>
              <div className="faq-form-row">
                <div className="faq-input-group">
                  <label htmlFor="faq-name">Your Name</label>

                  <input
                    id="faq-name"
                    type="text"
                    name="name"
                    placeholder="Enter your name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="faq-input-group">
                  <label htmlFor="faq-email">Email Address</label>

                  <input
                    id="faq-email"
                    type="email"
                    name="email"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="faq-input-group">
                <label htmlFor="faq-subject">Subject</label>

                <input
                  id="faq-subject"
                  type="text"
                  name="subject"
                  placeholder="e.g., Tractor Attachment Price List in Odisha"
                  value={formData.subject}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="faq-input-group">
                <label htmlFor="faq-question">Your Question</label>

                <textarea
                  id="faq-question"
                  name="question"
                  placeholder="Share your tractor model, implement needed, or city..."
                  value={formData.question}
                  onChange={handleChange}
                  required
                />
              </div>

              <button
                type="submit"
                className="faq-submit-btn"
                disabled={loading}
              >
                <span>{loading ? "Sending..." : "Send Your Message"}</span>
                <Send size={18} />
              </button>

              <div className="faq-form-footer">
                <Leaf size={15} />
                <span>
                  RHINO · 2nd Floor, Naya Chowk, Madhupatna, Cuttack – 753010.
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FandQ;