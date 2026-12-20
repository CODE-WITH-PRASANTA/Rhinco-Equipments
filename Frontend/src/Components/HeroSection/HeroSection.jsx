import React, { useEffect, useState, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  PhoneCall,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import "./HeroSection.css";

import home1 from "../../assets/home-1.webp";
import home2 from "../../assets/home-2.webp";
import home3 from "../../assets/home-3.webp";
import home4 from "../../assets/home-4.webp";
import home5 from "../../assets/home-1.webp";

const heroSlides = [
  {
    image: home1,
    badge: "RHINO · TRACTOR ATTACHMENTS IN ODISHA",
    titlePrefix: "Heavy-Duty Tractor Attachments Built for",
    titleHighlight: "Modern Farming",
    description:
      "Engineered for maximum field efficiency, low diesel consumption, and relentless durability. Explore RHINO tractor attachments, hydraulic tippers, and high-performance rotavators across Cuttack & Bhubaneswar.",
    primaryBtn: { text: "Explore Machinery", link: "/machinery" },
    secondaryBtn: { text: "Call +91 95831 95951", link: "/contact" },
    bullets: [
      "Agricultural equipment in Cuttack & Odisha",
      "Heavy-duty laser-cut chassis",
      "Doorstep farm delivery pan-India",
    ],
  },
  {
    image: home2,
    badge: "TRACTOR ATTACHMENT PRICE LIST & QUOTES",
    titlePrefix: "Transparent Tractor Attachment Price List &",
    titleHighlight: "High-Yield Implements",
    description:
      "Compare tractor implements & attachments prices near Cuttack and Bhubaneswar. Precision seed drills, cultivators, and crop-care gear built to slash labor costs.",
    primaryBtn: { text: "Browse Store Products", link: "/products" },
    secondaryBtn: { text: "Request Price List", link: "/contact" },
    bullets: [
      "Updated tractor agriculture equipment price",
      "Uniform seed & fertilizer depth",
      "OEM inspected & field-proven",
    ],
  },
  {
    image: home3,
    badge: "TOP TRACTOR LOADER ATTACHMENT DEALERS IN BHUBANESWAR",
    titlePrefix: "High-Payload Tractor Loaders &",
    titleHighlight: "Heavy Hydraulic Tippers",
    description:
      "Dual-axle hydraulic trolleys, front-end loaders, and rugged earth-moving attachments serving Bhubaneswar, Cuttack, and Odisha with reliable farm-grade hydraulics.",
    primaryBtn: { text: "Explore Loaders & Tippers", link: "/machinery" },
    secondaryBtn: { text: "Get Custom Spec Quote", link: "/contact" },
    bullets: [
      "Dual heavy-duty hydraulic rams",
      "Heavy payload rated axles",
      "100% tested leak-proof system",
    ],
  },
  {
    image: home4,
    badge: "AGRICULTURE & FARM EQUIPMENT IN INDIA",
    titlePrefix: "Trusted Tractor Attachments for",
    titleHighlight: "Agriculture Across India",
    description:
      "From Madhupatna, Cuttack (753010) to farm belts nationwide, RHINO delivers genuine spare parts, transparent pricing, and fast technical support.",
    primaryBtn: { text: "Join RHINO Family", link: "/machinery" },
    secondaryBtn: { text: "Locate Service Desk", link: "/contact" },
    bullets: [
      "Authorized support in Odisha & India",
      "Doorstep delivery with guidance",
      "Direct helpline: +91 95831 95951",
    ],
  },
  {
    image: home5,
    badge: "TRACTOR ATTACHMENTS FOR AGRICULTURE",
    titlePrefix: "Precision Soil Preparation &",
    titleHighlight: "Zero-Downtime Field Care",
    description:
      "Upgrade every tractor HP with field-tested harrows, ploughs, and attachments engineered for Odisha's red, alluvial, and deltaic soils.",
    primaryBtn: { text: "View All Attachments", link: "/products" },
    secondaryBtn: { text: "Book Demo / Enquiry", link: "/contact" },
    bullets: [
      "Multi-brand tractor compatibility",
      "Genuine replacement components",
      "Fast Cuttack & Bhubaneswar dispatch",
    ],
  },
];

const SLIDE_DURATION = 5800;

const HeroSection = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState("next");
  const [isPaused, setIsPaused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [imagesPreloaded, setImagesPreloaded] = useState(false);
  const slideTimerRef = useRef(null);

  const goToSlide = useCallback((index, dir = "next") => {
    const total = heroSlides.length;
    const normalized = ((index % total) + total) % total;
    setDirection(dir);
    setCurrentSlide(normalized);
  }, []);

  const handleNext = useCallback(() => {
    goToSlide(currentSlide + 1, "next");
  }, [currentSlide, goToSlide]);

  const handlePrev = useCallback(() => {
    goToSlide(currentSlide - 1, "prev");
  }, [currentSlide, goToSlide]);

  // Preload all 5 hero images
  useEffect(() => {
    let loaded = 0;
    heroSlides.forEach((slide) => {
      const img = new Image();
      img.src = slide.image;
      const onDone = () => {
        loaded += 1;
        if (loaded >= 1) setImagesPreloaded(true);
      };
      img.onload = onDone;
      img.onerror = onDone;
    });

    const fallbackTimer = setTimeout(() => setImagesPreloaded(true), 400);
    return () => clearTimeout(fallbackTimer);
  }, []);

  // Pause autoplay when tab is hidden
  useEffect(() => {
    const onVisibilityChange = () => {
      setTabHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  // Auto-advance slides
  useEffect(() => {
    if (isPaused || tabHidden) return;

    slideTimerRef.current = setTimeout(() => {
      handleNext();
    }, SLIDE_DURATION);

    return () => {
      if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    };
  }, [currentSlide, isPaused, tabHidden, handleNext]);

  const slide = heroSlides[currentSlide];

  return (
    <section
      className={`HeroSection ${imagesPreloaded ? "is-loaded" : "is-loading"}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-label="RHINO Tractor Attachments & Agricultural Equipment Showcase"
    >
      {/* RIGHT-TO-LEFT SMOOTH HORIZONTAL TRACK */}
      <div className="HeroSection-slider">
        <div
          className="HeroSection-track"
          style={{
            transform: `translate3d(-${currentSlide * 100}%, 0, 0)`,
          }}
        >
          {heroSlides.map((s, index) => {
            const isActive = currentSlide === index;
            return (
              <div
                key={index}
                className={`HeroSection-slide ${isActive ? "active" : ""}`}
              >
                <img
                  src={s.image}
                  alt={s.titleHighlight}
                  className="HeroSection-image"
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                />
                <div className="HeroSection-overlay" />
              </div>
            );
          })}
        </div>
      </div>

      {/* AMBIENT GLOW ACCENT */}
      <div className="HeroSection-glow-sphere left" />

      {/* MAIN CONTAINER */}
      <div className="HeroSection-container">
        <div className="HeroSection-grid">
          <div
            className={`HeroSection-contentCol HeroSection-anim-${direction}`}
            key={currentSlide}
          >
            <div className="HeroSection-eyebrow">
              <span className="HeroSection-eyebrow-pulse" />
              <Sparkles size={14} className="HeroSection-eyebrow-icon" />
              <span>{slide.badge}</span>
            </div>

            <h1 className="HeroSection-title">
              {slide.titlePrefix}{" "}
              <span className="HeroSection-title-gradient">
                {slide.titleHighlight}
              </span>
            </h1>

            <p className="HeroSection-description">{slide.description}</p>

            <div className="HeroSection-bullets">
              {slide.bullets.map((b, i) => (
                <div className="HeroSection-bulletItem" key={i}>
                  <CheckCircle2 size={15} className="HeroSection-bulletIcon" />
                  <span>{b}</span>
                </div>
              ))}
            </div>

            <div className="HeroSection-actions">
              <Link to={slide.primaryBtn.link} className="HeroSection-primaryBtn">
                <span>{slide.primaryBtn.text}</span>
                <ArrowRight size={17} className="HeroSection-btnArrow" />
              </Link>

              <Link
                to={slide.secondaryBtn.link}
                className="HeroSection-secondaryBtn"
              >
                <PhoneCall size={16} />
                <span>{slide.secondaryBtn.text}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* SLIDE CONTROLS & PROGRESS DOTS */}
        <div className="HeroSection-controls">
          <div className="HeroSection-dots" role="tablist" aria-label="Slides">
            {heroSlides.map((s, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={currentSlide === idx}
                aria-label={`Slide ${idx + 1}: ${s.titleHighlight}`}
                className={`HeroSection-dot ${
                  currentSlide === idx ? "is-active" : ""
                }`}
                onClick={() =>
                  goToSlide(idx, idx > currentSlide ? "next" : "prev")
                }
              >
                <span
                  className="HeroSection-dot-fill"
                  style={{
                    animationDuration: `${SLIDE_DURATION}ms`,
                    animationPlayState:
                      isPaused || tabHidden ? "paused" : "running",
                  }}
                />
              </button>
            ))}
          </div>

          <div className="HeroSection-arrows">
            <button
              type="button"
              onClick={handlePrev}
              className="HeroSection-arrowBtn"
              aria-label="Previous slide"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="HeroSection-arrowBtn"
              aria-label="Next slide"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;