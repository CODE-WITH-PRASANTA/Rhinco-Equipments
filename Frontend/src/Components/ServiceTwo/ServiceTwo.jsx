import React from "react";
import {
  Settings,
  Award,
  ShieldCheck,
  Layers,
  Truck,
  CheckCircle2,
  ArrowRight,
  Phone,
} from "lucide-react";

import "./ServiceTwo.css";
import ServiceImage from "../../assets/service-3.png";

const ServiceTwo = () => {
  const features = [
    {
      icon: <Award />,
      title: "100%",
      subtitle: "Genuine Parts",
    },
    {
      icon: <ShieldCheck />,
      title: "Heavy-Duty",
      subtitle: "Attachments",
    },
    {
      icon: <Layers />,
      title: "Wide Range",
      subtitle: "Implements",
    },
    {
      icon: <Truck />,
      title: "Odisha &",
      subtitle: "Pan-India",
    },
  ];

  const services = [
    "Tractor attachments in Odisha & spare parts",
    "Agricultural equipment in Cuttack & filters",
    "Tractor attachment price list & loader kits",
    "Tractor agriculture equipment price enquiry",
  ];

  return (
    <section className="ServiceTwo">
      <div className="ServiceTwo-container">
        {/* LEFT IMAGE SECTION */}
        <div className="ServiceTwo-visual">
          <div className="ServiceTwo-image-wrapper">
            <div className="ServiceTwo-image-corner"></div>

            <img
              src={ServiceImage}
              alt="RHINO tractor attachments, genuine spare parts, and farm equipment in Odisha"
              className="ServiceTwo-image"
            />

            <div className="ServiceTwo-image-overlay">
              <span>RHINO GENUINE PARTS</span>
              <h3>Tractor Implements &amp; Attachments Prices</h3>
            </div>

            <div className="ServiceTwo-image-tag">
              <ShieldCheck size={19} />
              <span>100% Genuine Products</span>
            </div>
          </div>
        </div>

        {/* RIGHT CONTENT SECTION */}
        <div className="ServiceTwo-content">
          {/* BADGE */}
          <div className="ServiceTwo-badge">
            <Settings size={24} strokeWidth={3} />
            <span>RHINO · AGRICULTURE &amp; FARM EQUIPMENT</span>
          </div>

          {/* TITLE */}
          <h2 className="ServiceTwo-title">
            Tractor Attachments &amp; <span>Spare Parts</span>
          </h2>

          {/* DESCRIPTION */}
          <p className="ServiceTwo-description">
            Original <strong>tractor attachments for agriculture</strong>,{" "}
            <strong>agricultural equipment in Cuttack</strong>, and replacement
            parts to maximize uptime. Check our latest{" "}
            <strong>tractor attachment price list</strong> near Bhubaneswar,
            Odisha, and across India.
          </p>

          {/* FEATURE CARDS */}
          <div className="ServiceTwo-features">
            {features.map((feature, index) => (
              <div className="ServiceTwo-feature" key={index}>
                <div className="ServiceTwo-feature-icon">
                  {feature.icon}
                </div>

                <h4>
                  {feature.title}
                  <span>{feature.subtitle}</span>
                </h4>
              </div>
            ))}
          </div>

          {/* SERVICE LIST */}
          <div className="ServiceTwo-service-list">
            {services.map((service, index) => (
              <div className="ServiceTwo-service-item" key={index}>
                <CheckCircle2 size={28} />
                <span>{service}</span>
              </div>
            ))}
          </div>

          {/* CTA BUTTONS */}
          <div className="ServiceTwo-actions">
            <a href="/contact" className="ServiceTwo-enquiry-btn">
              <span>Get Attachment Price List</span>
              <ArrowRight size={22} className="ServiceTwo-arrow" />
            </a>

            <a href="tel:+919583195951" className="ServiceTwo-phone-btn">
              <Phone size={23} fill="currentColor" />
              <span>+91 95831 95951</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ServiceTwo;