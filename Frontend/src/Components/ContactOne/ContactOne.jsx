import React from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Phone,
  Mail,
  ArrowUpRight,
  Navigation,
  Building2,
  Globe2,
} from "lucide-react";

import FirstImg from "../../assets/contact-1.png";
import SecondImg from "../../assets/contact-2.png";

import "./ContactOne.css";

const contactLocations = [
  {
    id: 1,
    city: "Cuttack",
    state: "Odisha, India",
    image: FirstImg,
    imageAlt: "RHINO Agricultural Equipment in Cuttack, Odisha",
    address: "2nd Floor, Naya Chowk, Madhupatna",
    location: "Cuttack, Odisha – 753010, India",
    phone: "+91 95831 95951",
    email: "farmershelpline.in@gmail.com",
    mapUrl:
      "https://www.google.com/maps/search/?api=1&query=Naya+Chowk+Madhupatna+Cuttack+Odisha+753010",
    branch: "HEAD OFFICE · CUTTACK",
    number: "01",
    highlight: "Agricultural Equipment in Cuttack & Tractor Attachment Price List",
  },
  {
    id: 2,
    city: "Bhubaneswar",
    state: "Odisha, India",
    image: SecondImg,
    imageAlt: "Top Tractor Loader Attachment Dealers in Bhubaneswar, Odisha",
    address: "Janpath Road, Near Agriculture Office",
    location: "Serving Bhubaneswar, Cuttack & across India",
    phone: "+91 95831 95951",
    email: "farmershelpline.in@gmail.com",
    mapUrl:
      "https://www.google.com/maps/search/?api=1&query=Janpath+Road+Bhubaneswar+Odisha",
    branch: "SERVICE HUB · BHUBANESWAR",
    number: "02",
    highlight: "Top Tractor Loader Attachment Dealers in Bhubaneswar",
  },
];

const ContactOne = () => {
  return (
    <section className="contactone-section" id="locations">
      {/* BACKGROUND DECORATION */}
      <div className="contactone-bg-circle contactone-bg-circle-one"></div>
      <div className="contactone-bg-circle contactone-bg-circle-two"></div>

      <div className="contactone-container">
        {/* SECTION HEADER */}
        <div className="contactone-heading">
          <div className="contactone-subtitle">
            <span className="contactone-subtitle-line"></span>
            <Globe2 size={17} />
            <span>RHINO · TRACTOR ATTACHMENTS & IMPLEMENTS</span>
            <span className="contactone-subtitle-line"></span>
          </div>

          <h2>
            Get In Touch
            <span> With RHINO</span>
          </h2>

          <p>
            <strong>Quality Tractor Attachments &amp; Agricultural Implements for Modern Farming.</strong>{" "}
            Whether you need the latest <strong>tractor attachment price list</strong> near Cuttack
            and Bhubaneswar, heavy-duty <strong>tractor attachments in Odisha</strong>, or
            dependable <strong>agriculture and farm equipment in India</strong>, our team is ready
            to help you find the right implements at competitive prices.
          </p>
        </div>

        {/* LOCATION CARDS */}
        <div className="contactone-locations">
          {contactLocations.map((location) => (
            <article className="contactone-location" key={location.id}>
              {/* IMAGE */}
              <div className="contactone-image">
                <img
                  src={location.image}
                  alt={location.imageAlt}
                  loading="lazy"
                />

                <div className="contactone-image-overlay"></div>

                <div className="contactone-branch-label">
                  <Building2 size={15} />
                  <span>{location.branch}</span>
                </div>

                <div className="contactone-image-number">
                  {location.number}
                </div>

                <div className="contactone-image-caption">
                  <span>{location.highlight}</span>
                  <h3>{location.city}</h3>
                </div>
              </div>

              {/* DETAILS */}
              <div className="contactone-details">
                <div className="contactone-details-top">
                  <div>
                    <span className="contactone-location-tag">
                      <MapPin size={14} />
                      {location.state}
                    </span>

                    <h3>{location.city}</h3>
                  </div>

                  <a
                    href={location.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contactone-location-icon"
                    aria-label={`Open ${location.city} location on map`}
                  >
                    <ArrowUpRight size={23} />
                  </a>
                </div>

                <div className="contactone-divider"></div>

                {/* ADDRESS */}
                <div className="contactone-info">
                  <div className="contactone-info-icon">
                    <MapPin size={20} />
                  </div>

                  <div className="contactone-info-content">
                    <span>OUR ADDRESS</span>
                    <strong>{location.address}</strong>
                    <p>{location.location}</p>
                  </div>
                </div>

                {/* PHONE */}
                <div className="contactone-info">
                  <div className="contactone-info-icon">
                    <Phone size={20} />
                  </div>

                  <div className="contactone-info-content">
                    <span>CONTACT NUMBER</span>
                    <a
                      href={`tel:${location.phone.replace(/[^\d+]/g, "")}`}
                    >
                      {location.phone}
                    </a>
                  </div>
                </div>

                {/* EMAIL */}
                <div className="contactone-info">
                  <div className="contactone-info-icon">
                    <Mail size={20} />
                  </div>

                  <div className="contactone-info-content">
                    <span>EMAIL ADDRESS</span>
                    <a href={`mailto:${location.email}`}>
                      {location.email}
                    </a>
                  </div>
                </div>

                {/* MAP BUTTON */}
                <a
                  href={location.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="contactone-map-btn"
                >
                  <span>Get Directions</span>
                  <Navigation size={17} />
                </a>
              </div>
            </article>
          ))}
        </div>

        {/* BOTTOM CTA */}
        <div className="contactone-bottom">
          <div className="contactone-bottom-left">
            <div className="contactone-bottom-icon">
              <Globe2 size={25} />
            </div>

            <div>
              <h3>Looking for Tractor Implements &amp; Attachments Prices?</h3>
              <p>
                Connect with the RHINO team for quotes on tractor attachments for agriculture,
                loader attachments, and farm equipment across Cuttack, Bhubaneswar, Odisha &amp; India.
              </p>
            </div>
          </div>

          <Link to="/team" className="contactone-bottom-btn">
            Contact Our Team
            <ArrowUpRight size={19} />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default ContactOne;