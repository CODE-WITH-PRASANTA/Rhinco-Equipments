import React from "react";
import {
  Wrench,
  Settings,
  ShieldCheck,
  Clock3,
  Headset,
  CalendarDays,
  Phone,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

import "./ServiceOne.css";

import ServiceImageOne from "../../assets/service-1.png";
import ServiceImageTwo from "../../assets/service-2.png";

const ServiceOne = () => {
  const features = [
    {
      icon: <Settings />,
      title: "Skilled",
      subtitle: "Technicians",
    },
    {
      icon: <Wrench />,
      title: "Genuine",
      subtitle: "Attachments",
    },
    {
      icon: <Clock3 />,
      title: "Quick",
      subtitle: "Turnaround",
    },
    {
      icon: <ShieldCheck />,
      title: "Reliable",
      subtitle: "Farm Gear",
    },
  ];

  const services = [
    "Tractor attachments in Odisha & loader fittings",
    "Agricultural equipment in Cuttack & repairs",
    "Tractor attachment price list & quote support",
    "Tractor implements & attachments servicing",
  ];

  return (
    <section className="ServiceOne">
      <div className="ServiceOne-container">
        {/* LEFT CONTENT */}
        <div className="ServiceOne-content">
          <div className="ServiceOne-badge">
            <Wrench size={23} strokeWidth={3} />
            <span>RHINO · TRACTOR ATTACHMENTS &amp; SERVICE</span>
          </div>

          <h1 className="ServiceOne-title">
            Tractor Attachments &amp;
            <span>Farm Services</span>
          </h1>

          <p className="ServiceOne-description">
            Quality Tractor Attachments &amp; Agricultural Implements for Modern
            Farming. Explore <strong>tractor attachments in Odisha</strong>,{" "}
            <strong>agricultural equipment in Cuttack</strong>, and transparent{" "}
            <strong>tractor attachment price list</strong> options near
            Bhubaneswar and across India.
          </p>

          {/* FEATURES */}
          <div className="ServiceOne-features">
            {features.map((feature, index) => (
              <div className="ServiceOne-feature" key={index}>
                <div className="ServiceOne-feature-icon">{feature.icon}</div>

                <h4>
                  {feature.title}
                  <span>{feature.subtitle}</span>
                </h4>
              </div>
            ))}
          </div>

          {/* SERVICE LIST */}
          <div className="ServiceOne-service-list">
            {services.map((service, index) => (
              <div className="ServiceOne-service-item" key={index}>
                <CheckCircle2 size={27} />
                <span>{service}</span>
              </div>
            ))}
          </div>

          {/* BUTTONS */}
          <div className="ServiceOne-actions">
            <a href="/contact" className="ServiceOne-book-btn">
              <CalendarDays size={24} />
              <span>Request Price List &amp; Quote</span>
              <ArrowRight size={23} className="ServiceOne-arrow" />
            </a>

            <a href="tel:+919583195951" className="ServiceOne-phone-btn">
              <Phone size={22} fill="currentColor" />
              <span>+91 95831 95951</span>
            </a>
          </div>
        </div>

        {/* RIGHT IMAGES */}
        <div className="ServiceOne-visual">
          {/* TOP SUPPORT CARDS */}
          <div className="ServiceOne-support">
            <div className="ServiceOne-support-item">
              <div className="ServiceOne-support-icon">
                <Headset size={39} />
              </div>

              <div>
                <strong>24/7</strong>
                <span>Dealer &amp; Service Desk</span>
              </div>
            </div>

            <div className="ServiceOne-support-divider"></div>

            <div className="ServiceOne-support-item">
              <div className="ServiceOne-support-icon">
                <ShieldCheck size={42} />
              </div>

              <div>
                <strong>100%</strong>
                <span>Agriculture &amp; Farm Equipment</span>
              </div>
            </div>
          </div>

          {/* IMAGE GRID */}
          <div className="ServiceOne-image-grid">
            <div className="ServiceOne-image ServiceOne-image-main">
              <img
                src={ServiceImageOne}
                alt="RHINO tractor attachments and agricultural equipment in Cuttack and Odisha"
              />

              <div className="ServiceOne-image-overlay">
                <span>CUTTACK &amp; ODISHA</span>
                <h3>Tractor Implements &amp; Attachments Prices</h3>
              </div>
            </div>

            <div className="ServiceOne-image ServiceOne-image-secondary">
              <img
                src={ServiceImageTwo}
                alt="Top tractor loader attachment dealers in Bhubaneswar and farm equipment in India"
              />

              <div className="ServiceOne-image-overlay">
                <span>BHUBANESWAR &amp; INDIA</span>
                <h3>Tractor Loader &amp; Agriculture Equipment</h3>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* DECORATIVE ELEMENTS */}
      <div className="ServiceOne-decoration ServiceOne-decoration-one"></div>
      <div className="ServiceOne-decoration ServiceOne-decoration-two"></div>
    </section>
  );
};

export default ServiceOne;