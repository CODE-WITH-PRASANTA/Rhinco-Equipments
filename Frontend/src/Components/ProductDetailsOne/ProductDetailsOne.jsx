import React, { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Zap,
  Heart,
  Star,
  Layers,
  FileText,
  MessageSquare,
  Sparkles,
  ChevronRight,
  PackageCheck,
  Tag,
  ShieldCheck,
  Award,
  MapPin,
  Percent,
} from "lucide-react";
import "./ProductDetailsOne.css";
import drillImage from "../../assets/machine.jpg";
import { useCart, useWishlist } from "../../context/CartWishlistContext";
import { resolveImageUrl, toProductSlug, calculateProductTaxPricing } from "../../utils/helpers";

const API_URL = import.meta.env.VITE_API_URL;
import { cachedFetchJson, invalidateApiCache } from "../../utils/apiCache";

const PRODUCTS_API = `${API_URL}/products`;
const REVIEWS_API = `${API_URL}/reviews`;

const ProductDetailsOne = () => {
  const { name: paramName } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const idParam = searchParams.get("id");
  const queryName = searchParams.get("name");

  // Automatically normalize URL slug to remove % and %20 and replace with clean hyphens
  useEffect(() => {
    if (paramName) {
      const cleanSlug = toProductSlug(paramName);
      if (cleanSlug && paramName !== cleanSlug) {
        navigate(`/product/${cleanSlug}`, { replace: true });
      }
    }
  }, [paramName, navigate]);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState("");
  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [justAdded, setJustAdded] = useState(false);
  const addedTimerRef = useRef(null);
  const [activeTab, setActiveTab] = useState("overview");

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    rating: 5,
    title: "",
    comment: "",
  });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSuccessMessage, setReviewSuccessMessage] = useState("");

  // Fetch real product from database (single-item fast path with cached list fallback)
  useEffect(() => {
    let isMounted = true;
    const fetchProduct = async () => {
      setLoading(true);
      try {
        const lookupTarget = (idParam || paramName || queryName || "").trim();
        let found = null;

        if (lookupTarget) {
          try {
            const singleRes = await cachedFetchJson(
              `${PRODUCTS_API}/${encodeURIComponent(lookupTarget)}`
            );
            if (singleRes?.success && singleRes.data) {
              found = singleRes.data;
            }
          } catch (_) {
            // Fall back to cached product list search below
          }
        }

        if (!found) {
          const result = await cachedFetchJson(PRODUCTS_API);
          if (result?.success && Array.isArray(result.data)) {
            const rawTarget = paramName || queryName || "";
            const targetSlug = toProductSlug(rawTarget);
            let targetDecoded = "";
            try {
              targetDecoded = decodeURIComponent(rawTarget).trim().toLowerCase();
            } catch (e) {
              targetDecoded = rawTarget.trim().toLowerCase();
            }

            found =
              result.data.find((item) => {
                const pId = String(item._id || item.id || "");
                const title = String(item.title || item.name || "");
                const itemSlug = toProductSlug(title);

                if (idParam && pId === idParam) return true;
                if (targetSlug && itemSlug === targetSlug) return true;
                if (targetDecoded) {
                  const lowerTitle = title.toLowerCase();
                  if (lowerTitle === targetDecoded) return true;
                  if (lowerTitle.includes(targetDecoded) || targetDecoded.includes(lowerTitle)) return true;
                }
                return false;
              }) || result.data[0] || null;
          }
        }

        if (isMounted && found) {
          setProduct(found);
          const primary =
            found.image ||
            (Array.isArray(found.images) && found.images[0]) ||
            drillImage;
          setActiveImage(primary);
        }
      } catch (err) {
        console.error("Could not fetch product details:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchProduct();
    return () => {
      isMounted = false;
    };
  }, [paramName, idParam, queryName]);

  // Fetch approved customer reviews for this product
  useEffect(() => {
    if (!product) return;
    const pName = product.title || product.name || "";
    const pId = product._id || product.id || "";
    if (!pName && !pId) return;

    const fetchReviews = async () => {
      setReviewsLoading(true);
      try {
        const queryParams = new URLSearchParams({
          status: "Approved",
          productOrItem: pName,
        });
        if (pId) queryParams.set("productId", pId);

        const res = await fetch(`${REVIEWS_API}?${queryParams.toString()}`);
        const result = await res.json();
        if (res.ok && result.success && Array.isArray(result.data)) {
          setReviews(result.data);
        } else {
          setReviews([]);
        }
      } catch (err) {
        console.error("Could not fetch reviews:", err);
        setReviews([]);
      } finally {
        setReviewsLoading(false);
      }
    };

    fetchReviews();
  }, [product]);

  // Handle Review submission
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewForm.customerName.trim() || !reviewForm.comment.trim()) {
      alert("Please provide your name and review feedback.");
      return;
    }

    setReviewSubmitting(true);
    try {
      const pName = product?.title || product?.name || "Product";
      const payload = {
        customerName: reviewForm.customerName.trim(),
        customerEmail: reviewForm.customerEmail.trim(),
        customerPhone: reviewForm.customerPhone.trim(),
        productOrItem: pName,
        productId: String(product?._id || product?.id || ""),
        itemType: "Product",
        rating: Number(reviewForm.rating) || 5,
        title: reviewForm.title.trim(),
        comment: reviewForm.comment.trim(),
        status: "Approved",
        verifiedPurchase: true,
      };

      const res = await fetch(REVIEWS_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setReviewSuccessMessage("Thank you! Your verified review has been published.");
        setShowReviewModal(false);
        setReviewForm({
          customerName: "",
          customerEmail: "",
          customerPhone: "",
          rating: 5,
          title: "",
          comment: "",
        });
        if (data.data) {
          setReviews((prev) => [data.data, ...prev]);
        }
        invalidateApiCache("/products");
      } else {
        alert(data.message || "Failed to submit review. Please try again.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error: Could not submit review.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const increaseQuantity = () => setQuantity((prev) => Math.min(prev + 1, 99));
  const decreaseQuantity = () => setQuantity((prev) => Math.max(prev - 1, 1));

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    };
  }, []);

  const handleAddToCart = () => {
    if (!product) return;
    addToCart(product, quantity);
    setJustAdded(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setJustAdded(false), 5000);
  };

  const handleBuyNow = () => {
    if (!product) return;
    addToCart(product, quantity);
    navigate("/cart");
  };

  const formatPrice = (price) =>
    Number(price || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    });

  if (loading) {
    return (
      <section className="ProductDetailsOne-loading-wrap">
        <div className="ProductDetailsOne-spinner" />
        <p>Loading premium product details...</p>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="ProductDetailsOne-empty-wrap">
        <h2>Product Not Found</h2>
        <p>The agricultural equipment you are looking for is currently unavailable or has been moved.</p>
        <Link to="/products" className="ProductDetailsOne-back-btn">
          Explore All Products
        </Link>
      </section>
    );
  }

  const productName = product.title || product.name || "Agricultural Equipment";
  const brandName = product.companyName || product.brand || "Rhinco Verified";
  const categoryName = product.category || "General Equipment";
  const taxPricing = calculateProductTaxPricing(product);
  const basePrice = taxPricing.basePrice;
  const salesPrice = taxPricing.finalPriceWithTax;
  const regularPrice = taxPricing.mrpWithTax;
  const discountPct =
    taxPricing.mrp > basePrice && taxPricing.mrp > 0
      ? Math.round(((taxPricing.mrp - basePrice) / taxPricing.mrp) * 100)
      : product.discount || 0;

  const imagesList =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [product.image || drillImage];

  const productId = product._id || product.id || "";
  const inWishlist = isInWishlist(productId);

  const realReviewsCount = reviews.length;
  const realAvgRating =
    realReviewsCount > 0
      ? (
          reviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) /
          realReviewsCount
        ).toFixed(1)
      : null;

  return (
    <section className="ProductDetailsOne">
      <div className="ProductDetailsOne-wrapper">
        {/* BREADCRUMB */}
        <nav className="ProductDetailsOne-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <ChevronRight size={14} className="crumb-sep" />
          <Link to="/products">Store Products</Link>
          <ChevronRight size={14} className="crumb-sep" />
          <Link to={`/products?category=${encodeURIComponent(categoryName)}`}>{categoryName}</Link>
          <ChevronRight size={14} className="crumb-sep" />
          <span className="crumb-current">{productName}</span>
        </nav>

        {/* HERO TWO-COLUMN SHOWCASE */}
        <div className="ProductDetailsOne-hero">
          {/* LEFT: GALLERY */}
          <div className="ProductDetailsOne-galleryCard">
            <div className="ProductDetailsOne-mainViewport">
              {(product.badge || product.bestSeller) && (
                <span className="ProductDetailsOne-floatingBadge">
                  <Sparkles size={13} />
                  {product.badge || "Best Seller"}
                </span>
              )}

              <button
                type="button"
                className={`ProductDetailsOne-wishlistFloating ${inWishlist ? "active" : ""}`}
                onClick={() => toggleWishlist(product)}
                aria-label="Add to wishlist"
              >
                <Heart size={18} fill={inWishlist ? "#dc2626" : "none"} color={inWishlist ? "#dc2626" : "#475569"} />
              </button>

              <img
                src={resolveImageUrl(activeImage, drillImage)}
                alt={productName}
                className="ProductDetailsOne-heroImg"
                loading="eager"
              />
            </div>

            {/* THUMBNAILS STRIP */}
            {imagesList.length > 1 && (
              <div className="ProductDetailsOne-thumbnailsStrip">
                {imagesList.map((img, idx) => {
                  const src = typeof img === "string" ? img : img.preview || img.url;
                  const isActive = activeImage === src;
                  return (
                    <button
                      type="button"
                      key={idx}
                      className={`ProductDetailsOne-thumbBtn ${isActive ? "active" : ""}`}
                      onClick={() => setActiveImage(src)}
                      aria-label={`View image ${idx + 1}`}
                    >
                      <img src={resolveImageUrl(src, drillImage)} alt={`Thumbnail ${idx + 1}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: PRODUCT INFO & PURCHASE */}
          <div className="ProductDetailsOne-infoCard">
            <div className="ProductDetailsOne-metaHeader">
              <span className="ProductDetailsOne-brandPill">{brandName}</span>
              <span className="ProductDetailsOne-categoryPill">{categoryName}</span>
            </div>

            <h1 className="ProductDetailsOne-mainTitle">{productName}</h1>

            {/* RATINGS ROW */}
            <div className="ProductDetailsOne-ratingRow">
              <div className="ProductDetailsOne-stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={16}
                    fill={
                      realAvgRating && star <= Math.round(Number(realAvgRating))
                        ? "#f59e0b"
                        : "#e2e8f0"
                    }
                    color={
                      realAvgRating && star <= Math.round(Number(realAvgRating))
                        ? "#f59e0b"
                        : "#cbd5e1"
                    }
                  />
                ))}
              </div>
              <span className="ProductDetailsOne-ratingScore">
                {realAvgRating ? `${realAvgRating} / 5.0` : "No ratings yet"}
              </span>
              <span className="ProductDetailsOne-ratingDot">•</span>
              <span className="ProductDetailsOne-ratingCountText">
                {realReviewsCount > 0
                  ? `${realReviewsCount} Verified ${realReviewsCount === 1 ? "Review" : "Reviews"}`
                  : "0 Reviews"}
              </span>
            </div>

            {/* PRICE & AVAILABILITY CARD */}
            <div className="ProductDetailsOne-priceCard">
              <div className="ProductDetailsOne-priceMainRow">
                <div className="ProductDetailsOne-priceCol">
                  <div className="ProductDetailsOne-priceNumbers">
                    <span className="ProductDetailsOne-currentPrice">{formatPrice(salesPrice)}</span>
                    {discountPct > 0 && regularPrice > salesPrice && (
                      <del className="ProductDetailsOne-oldPrice">{formatPrice(regularPrice)}</del>
                    )}
                    {discountPct > 0 && (
                      <span className="ProductDetailsOne-discountBadge">{discountPct}% OFF</span>
                    )}
                  </div>
                  <span className="ProductDetailsOne-taxIncludedNote">
                    {taxPricing.hasTax
                      ? `Final Price • ${taxPricing.taxMention}`
                      : "Final Selling Price"}
                  </span>
                </div>

                <div
                  className={`ProductDetailsOne-stockBadge ${
                    product.stockQuantity === 0 ? "out" : ""
                  }`}
                >
                  <span className="stock-dot" />
                  <span>
                    {product.stockQuantity === 0
                      ? "Out of Stock"
                      : "In Stock • Ready for Dispatch"}
                  </span>
                </div>
              </div>

              {taxPricing.hasTax && (
                <div className="ProductDetailsOne-taxBreakdownBar">
                  <span>Base Price: <strong>{formatPrice(basePrice)}</strong></span>
                  {taxPricing.gstRate > 0 && (
                    <span>+ GST ({taxPricing.gstRate}%): <strong>+{formatPrice(taxPricing.gstAmount)}</strong></span>
                  )}
                  {taxPricing.igstRate > 0 && (
                    <span>+ IGST ({taxPricing.igstRate}%): <strong>+{formatPrice(taxPricing.igstAmount)}</strong></span>
                  )}
                  <span className="ProductDetailsOne-taxBreakdownTotal">
                    Final ({taxPricing.taxMention}): <strong>{formatPrice(salesPrice)}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* PRODUCT SPECIFICATIONS SHOWCASE (ABOVE ACTION CONTROLS) */}
            <div className="ProductDetailsOne-specPanel">
              <div className="ProductDetailsOne-specPanelHeader">
                <div className="ProductDetailsOne-specPanelTitle">
                  <FileText size={15} />
                  <span>Key Specifications</span>
                </div>
                <span className="ProductDetailsOne-specPanelBadge">OEM Verified</span>
              </div>
              <div className="ProductDetailsOne-specPanelList">
                {product.code && (
                  <div className="ProductDetailsOne-specItem">
                    <span className="spec-item-icon"><Tag size={14} /></span>
                    <div className="spec-item-text">
                      <span className="spec-item-label">Model / SKU</span>
                      <strong className="spec-item-val">{product.code}</strong>
                    </div>
                  </div>
                )}
                <div className="ProductDetailsOne-specItem">
                  <span className="spec-item-icon"><Award size={14} /></span>
                  <div className="spec-item-text">
                    <span className="spec-item-label">Brand / Manufacturer</span>
                    <strong className="spec-item-val">{brandName}</strong>
                  </div>
                </div>
                <div className="ProductDetailsOne-specItem">
                  <span className="spec-item-icon"><Layers size={14} /></span>
                  <div className="spec-item-text">
                    <span className="spec-item-label">Category</span>
                    <strong className="spec-item-val">{categoryName}</strong>
                  </div>
                </div>
                <div className="ProductDetailsOne-specItem">
                  <span className="spec-item-icon"><PackageCheck size={14} /></span>
                  <div className="spec-item-text">
                    <span className="spec-item-label">Availability</span>
                    <strong className="spec-item-val">
                      {product.stockQuantity !== undefined
                        ? `${product.stockQuantity} Units In Stock`
                        : "Ready for Dispatch"}
                    </strong>
                  </div>
                </div>
                <div className="ProductDetailsOne-specItem">
                  <span className="spec-item-icon"><ShieldCheck size={14} /></span>
                  <div className="spec-item-text">
                    <span className="spec-item-label">Warranty</span>
                    <strong className="spec-item-val">1 Year Manufacturer Warranty</strong>
                  </div>
                </div>
                <div className="ProductDetailsOne-specItem">
                  <span className="spec-item-icon"><MapPin size={14} /></span>
                  <div className="spec-item-text">
                    <span className="spec-item-label">Country of Origin</span>
                    <strong className="spec-item-val">India</strong>
                  </div>
                </div>
                {(Number(product.gst) > 0 || Number(product.igst) > 0) && (
                  <div className="ProductDetailsOne-specItem">
                    <span className="spec-item-icon"><Percent size={14} /></span>
                    <div className="spec-item-text">
                      <span className="spec-item-label">Tax (GST / IGST)</span>
                      <strong className="spec-item-val">
                        {[
                          Number(product.gst) > 0 ? `GST ${product.gst}%` : null,
                          Number(product.igst) > 0 ? `IGST ${product.igst}%` : null,
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ACTION CONTROLS */}
            <div className="ProductDetailsOne-actionControls">
              <div className="ProductDetailsOne-stepper">
                <button
                  type="button"
                  onClick={decreaseQuantity}
                  disabled={quantity <= 1}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="ProductDetailsOne-stepperValue">{quantity}</span>
                <button
                  type="button"
                  onClick={increaseQuantity}
                  disabled={quantity >= 99}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className={`ProductDetailsOne-addToCartBtn ${justAdded ? "added" : ""}`}
                onClick={handleAddToCart}
              >
                <ShoppingCart size={19} />
                <span>{justAdded ? "✓ Added to Cart!" : "Add to Cart"}</span>
              </button>

              <button
                type="button"
                className="ProductDetailsOne-buyNowBtn"
                onClick={handleBuyNow}
              >
                <Zap size={19} />
                <span>Buy Now</span>
              </button>
            </div>

            {/* TEMPORARY CART FEEDBACK (AUTO-HIDES AFTER 5s) */}
            {justAdded && (
              <div className="ProductDetailsOne-toastAlert">
                <span>
                  ✓ Added {quantity} unit(s) of "{productName}" to your cart.
                </span>
                <button
                  type="button"
                  className="ProductDetailsOne-viewCartBtn"
                  onClick={() => navigate("/cart")}
                >
                  View Cart & Checkout →
                </button>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM TABBED SECTION */}
        <div className="ProductDetailsOne-tabsCard">
          <div className="ProductDetailsOne-tabsHeader">
            <button
              type="button"
              className={`ProductDetailsOne-tabBtn ${activeTab === "overview" ? "active" : ""}`}
              onClick={() => setActiveTab("overview")}
            >
              <Layers size={18} />
              <span>Overview & Description</span>
            </button>
            <button
              type="button"
              className={`ProductDetailsOne-tabBtn ${activeTab === "reviews" ? "active" : ""}`}
              onClick={() => setActiveTab("reviews")}
            >
              <MessageSquare size={18} />
              <span>Customer Reviews ({reviews.length})</span>
            </button>
          </div>

          <div className="ProductDetailsOne-tabBody">
            {/* OVERVIEW TAB */}
            {activeTab === "overview" && (
              <div className="ProductDetailsOne-tabContent">
                <h3 className="ProductDetailsOne-tabHeading">Product Overview</h3>
                {product.description ? (
                  <div
                    className="ProductDetailsOne-richText"
                    dangerouslySetInnerHTML={{ __html: product.description }}
                  />
                ) : (
                  <p className="ProductDetailsOne-defaultDesc">
                    No additional description provided for this product.
                  </p>
                )}
              </div>
            )}

            {/* REVIEWS TAB */}
            {activeTab === "reviews" && (
              <div className="ProductDetailsOne-tabContent">
                <div className="ProductReviews-header">
                  <div>
                    <h3 className="ProductDetailsOne-tabHeading">Customer Reviews & Field Ratings</h3>
                    <p className="ProductReviews-subtitle">
                      Feedback from farmers and operators using {productName}.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="ProductReviews-writeBtn"
                    onClick={() => {
                      setReviewSuccessMessage("");
                      setShowReviewModal(true);
                    }}
                  >
                    ★ Write a Review
                  </button>
                </div>

                {reviewSuccessMessage && (
                  <div className="ProductReviews-successNotice">
                    <span>✓ {reviewSuccessMessage}</span>
                  </div>
                )}

                {reviewsLoading ? (
                  <div className="ProductReviews-loading">Loading reviews...</div>
                ) : reviews.length === 0 ? (
                  <div className="ProductReviews-empty">
                    <div className="ProductReviews-emptyStars">★★★★★</div>
                    <h4>No reviews published yet</h4>
                    <p>Be the first farmer to share your experience with this product!</p>
                    <button
                      type="button"
                      className="ProductReviews-writeBtn"
                      onClick={() => {
                        setReviewSuccessMessage("");
                        setShowReviewModal(true);
                      }}
                    >
                      Write First Review
                    </button>
                  </div>
                ) : (
                  <div className="ProductReviews-grid">
                    {reviews.map((rev) => (
                      <div key={rev._id || rev.id} className="ProductReviews-card">
                        <div className="ProductReviews-cardHeader">
                          <div className="ProductReviews-avatar">
                            {(rev.customerName || "F").slice(0, 1).toUpperCase()}
                          </div>
                          <div className="ProductReviews-customerInfo">
                            <h4>{rev.customerName}</h4>
                            <div className="ProductReviews-starsRow">
                              {"★".repeat(Math.round(rev.rating || 5))}
                              {"☆".repeat(5 - Math.round(rev.rating || 5))}
                              <span className="ProductReviews-ratingScore">{rev.rating || 5}.0</span>
                            </div>
                          </div>
                          {rev.verifiedPurchase && (
                            <span className="ProductReviews-verifiedBadge">✓ Verified Purchase</span>
                          )}
                        </div>
                        {rev.title && <h5 className="ProductReviews-reviewTitle">{rev.title}</h5>}
                        <p className="ProductReviews-comment">{rev.comment}</p>
                        <div className="ProductReviews-date">
                          {new Date(rev.createdAt || Date.now()).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* WRITE REVIEW MODAL */}
      {showReviewModal && (
        <div className="ProductReviews-modalOverlay" onClick={() => setShowReviewModal(false)}>
          <div className="ProductReviews-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ProductReviews-modalHeader">
              <h3>Write a Product Review</h3>
              <button
                type="button"
                className="ProductReviews-closeBtn"
                onClick={() => setShowReviewModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="ProductReviews-form">
              <div className="form-group">
                <label>Your Rating *</label>
                <div className="star-rating-select">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      type="button"
                      key={val}
                      className={val <= reviewForm.rating ? "star active" : "star"}
                      onClick={() => setReviewForm({ ...reviewForm, rating: val })}
                    >
                      ★
                    </button>
                  ))}
                  <span className="star-label">{reviewForm.rating} of 5 Stars</span>
                </div>
              </div>

              <div className="form-group">
                <label>Your Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Patel"
                  value={reviewForm.customerName}
                  onChange={(e) => setReviewForm({ ...reviewForm, customerName: e.target.value })}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Mobile Number (for verification)</label>
                  <input
                    type="tel"
                    placeholder="e.g. 9876543210"
                    value={reviewForm.customerPhone}
                    onChange={(e) => setReviewForm({ ...reviewForm, customerPhone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. ramesh@gmail.com"
                    value={reviewForm.customerEmail}
                    onChange={(e) => setReviewForm({ ...reviewForm, customerEmail: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Review Headline</label>
                <input
                  type="text"
                  placeholder="e.g. High build quality, very satisfied!"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Your Review & Experience *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Describe your farming experience, performance, durability..."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                />
              </div>

              <button type="submit" disabled={reviewSubmitting} className="ProductReviews-submitBtn">
                {reviewSubmitting ? "Submitting Review..." : "Submit Verified Review"}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

export default ProductDetailsOne;
