import React from "react";
import {
  Wrench,
  House,
  HardHat,
  Timer,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Settings,
  MessageCircle,
  Headset,
  ArrowRight,
} from "lucide-react";

import "./ServiceThree.css";
import ServiceImage from "../../assets/service-page-4.png";

const ServiceThree = () => {
  const features = [
    {
      icon: <House />,
      title: "Doorstep",
      subtitle: "Odisha Support",
    },
    {
      icon: <HardHat />,
      title: "Trained",
      subtitle: "Technicians",
    },
    {
      icon: <Timer />,
      title: "Fast",
      subtitle: "Response",
    },
    {
      icon: <BadgeCheck />,
      title: "Genuine",
      subtitle: "Attachments",
    },
  ];

  const services = [
    "Doorstep tractor attachments servicing",
    "Agricultural equipment in Cuttack & support",
    "Emergency breakdown & loader repair",
    "Bhubaneswar, Odisha & pan-India dispatch",
  ];

  const supportServices = [
    {
      icon: <ClipboardList />,
      title: "On-site inspection",
      subtitle: "& diagnosis",
    },
    {
      icon: <Settings />,
      title: "Routine servicing",
      subtitle: "and adjustments",
    },
    {
      icon: <Wrench />,
      title: "Attachment",
      subtitle: "troubleshooting",
    },
    {
      icon: <MessageCircle />,
      title: "Price list &",
      subtitle: "quote guidance",
    },
  ];

  return (
    <section className="ServiceThree">
      <div className="ServiceThree-container">
        {/* LEFT CONTENT */}
        <div className="ServiceThree-content">
          {/* BRAND BADGE */}
          <div className="ServiceThree-badge">
            <Wrench size={25} strokeWidth={2.8} />
            <span>RHINO · TRACTOR ATTACHMENTS &amp; ON-SITE SUPPORT</span>
          </div>

          {/* HEADING */}
          <h2 className="ServiceThree-title">
            On-Site Service <span>Support</span>
          </h2>

          <div className="ServiceThree-title-line"></div>

          {/* DESCRIPTION */}
          <p className="ServiceThree-description">
            Dependable field servicing for{" "}
            <strong>tractor attachments in Odisha</strong>,{" "}
            <strong>agricultural equipment in Cuttack</strong>, and{" "}
            <strong>tractor loader attachments near Bhubaneswar</strong>. From
            on-site repairs to the latest{" "}
            <strong>tractor attachment price list</strong>, RHINO supports
            modern farming across India.
          </p>

          {/* FEATURE CARDS */}
          <div className="ServiceThree-features">
            {features.map((feature, index) => (
              <div className="ServiceThree-feature" key={index}>
                <div className="ServiceThree-feature-icon">{feature.icon}</div>

                <h4>
                  {feature.title}
                  <span>{feature.subtitle}</span>
                </h4>
              </div>
            ))}
          </div>

          {/* SERVICE CHECKLIST */}
          <div className="ServiceThree-service-list">
            {services.map((service, index) => (
              <div className="ServiceThree-service-item" key={index}>
                <CheckCircle2 size={28} />
                <span>{service}</span>
              </div>
            ))}
          </div>

          {/* SUPPORT SERVICES */}
          <div className="ServiceThree-support-services">
            {supportServices.map((service, index) => (
              <div className="ServiceThree-support-item" key={index}>
                <div className="ServiceThree-support-icon">{service.icon}</div>

                <h4>
                  {service.title}
                  <span>{service.subtitle}</span>
                </h4>
              </div>
            ))}
          </div>

          {/* CTA BUTTONS */}
          <div className="ServiceThree-actions">
            <a href="/contact" className="ServiceThree-book-btn">
              <span>Request Price List</span>
              <ArrowRight size={18} className="ServiceThree-arrow" />
            </a>

            <a href="tel:+919583195951" className="ServiceThree-support-btn">
              <Headset size={22} />
              <span>Call +91 95831 95951</span>
            </a>
          </div>
        </div>

        {/* RIGHT IMAGE */}
        <div className="ServiceThree-visual">
          <div className="ServiceThree-image-wrapper">
            <div className="ServiceThree-image-corner"></div>

            <img
              src={ServiceImage}
              alt="RHINO on-site servicing for tractor attachments and agricultural equipment in Odisha"
              className="ServiceThree-image"
            />

            <div className="ServiceThree-image-overlay">
              <span>RHINO · CUTTACK &amp; BHUBANESWAR</span>
              <h3>Tractor Implements &amp; Attachments Support</h3>
              <p>
                Professional on-site care for agriculture and farm equipment in
                India.
              </p>
            </div>

            <div className="ServiceThree-image-tag">
              <BadgeCheck size={21} />
              <span>Professional On-Site Support</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ServiceThree;