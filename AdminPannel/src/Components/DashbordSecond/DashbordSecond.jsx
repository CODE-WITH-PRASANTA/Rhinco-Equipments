import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  ArrowRight,
  X,
  Search,
  Phone,
  Mail,
  MapPin,
  CalendarDays,
  Tag,
  Tractor,
  Eye,
  AlertTriangle,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { NO_IMAGE_PLACEHOLDER, resolveImageUrl } from "../../utils/helpers";
import "./DashbordSecond.css";

const formatPrice = (price) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(price) || 0);

const formatDate = (raw) => {
  if (!raw) return "—";
  return new Date(raw).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const SourceTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const item = payload[0].payload;
    return (
      <div className="Dashboard-Second--tooltip">
        <span
          className="Dashboard-Second--tooltip-dot"
          style={{ background: item.color }}
        />
        <span>{item.name}</span>
        <strong>
          {item.count} ({item.value}%)
        </strong>
      </div>
    );
  }
  return null;
};

const DashbordSecond = ({
  analytics,
  loading,
  inspectModal,
  onInspect,
  onCloseModal,
}) => {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const modalType = inspectModal?.type || null;
  const selectedItem = inspectModal?.item || null;

  useEffect(() => {
    if (!modalType) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        onCloseModal();
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [modalType, onCloseModal]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = analytics.topProducts || [];
    if (!q) return list;
    return list.filter(
      (p) =>
        (p.title || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.companyName || "").toLowerCase().includes(q)
    );
  }, [analytics.topProducts, search]);

  const getProductThumb = (product) => {
    const first = Array.isArray(product?.images) && product.images[0];
    return resolveImageUrl(first || product?.image, NO_IMAGE_PLACEHOLDER);
  };

  return (
    <section className="Dashboard-Second--wrapper">
      <div className="Dashboard-Second--container">
        <div className="Dashboard-Second--grid">
          {/* COLUMN 1: TOP CATALOG PRODUCTS */}
          <article className="Dashboard-Second--card">
            <div className="Dashboard-Second--cardHeader">
              <div className="Dashboard-Second--heading">
                <div className="Dashboard-Second--heading-icon green">
                  <Package size={19} />
                </div>
                <div>
                  <h3>Catalog Spotlight</h3>
                  <p>Live Best Sellers &amp; latest inventory</p>
                </div>
              </div>

              <button
                type="button"
                className="Dashboard-Second--viewAllBtn"
                onClick={() => navigate("/products")}
              >
                <span>All Products</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="Dashboard-Second--searchBox">
              <Search size={14} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search spotlight products..."
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {loading && filteredProducts.length === 0 ? (
              <div className="Dashboard-Second--emptyNote">
                Loading catalog...
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="Dashboard-Second--productList">
                {filteredProducts.slice(0, 6).map((product) => {
                  const qty = Number(product.stockQuantity || 0);
                  const stockClass =
                    qty <= 0 ? "out" : qty <= 5 ? "low" : "ok";
                  return (
                    <button
                      type="button"
                      key={product._id || product.id}
                      className="Dashboard-Second--productRow"
                      onClick={() => onInspect("productDetail", product)}
                    >
                      <img
                        src={getProductThumb(product)}
                        alt={product.title}
                        className="Dashboard-Second--productImg"
                        onError={(e) => {
                          e.currentTarget.src = NO_IMAGE_PLACEHOLDER;
                        }}
                      />
                      <div className="Dashboard-Second--productInfo">
                        <div className="Dashboard-Second--productTitleLine">
                          <strong>{product.title}</strong>
                          {product.bestSeller && (
                            <span className="Dashboard-Second--bestBadge">
                              Best Seller
                            </span>
                          )}
                        </div>
                        <small>
                          {product.category || "General"}
                          {Number(product.gst || 0) > 0
                            ? ` • GST ${product.gst}%`
                            : ""}
                          {Number(product.igst || 0) > 0
                            ? ` • IGST ${product.igst}%`
                            : ""}
                        </small>
                      </div>
                      <div className="Dashboard-Second--productRight">
                        <strong>
                          {formatPrice(product.finalPrice ?? product.price)}
                        </strong>
                        <span
                          className={`Dashboard-Second--stockChip ${stockClass}`}
                        >
                          {qty <= 0 ? "Out" : `${qty} left`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="Dashboard-Second--emptyNote">
                No matching products in catalog.
              </div>
            )}
          </article>

          {/* COLUMN 2: ENQUIRY CHANNELS BREAKDOWN */}
          <article className="Dashboard-Second--card">
            <div className="Dashboard-Second--cardHeader">
              <div className="Dashboard-Second--heading">
                <div className="Dashboard-Second--heading-icon blue">
                  <Tractor size={19} />
                </div>
                <div>
                  <h3>Lead &amp; Enquiry Channels</h3>
                  <p>Distribution from live submissions</p>
                </div>
              </div>

              <button
                type="button"
                className="Dashboard-Second--viewAllBtn"
                onClick={() => navigate("/enquiry")}
              >
                <span>Open Inbox</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {analytics.channelBreakdown &&
            analytics.channelBreakdown.length > 0 ? (
              <div className="Dashboard-Second--sourceContent">
                <div className="Dashboard-Second--donutWrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.channelBreakdown}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={56}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {analytics.channelBreakdown.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<SourceTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="Dashboard-Second--donutCenter">
                    <strong>{analytics.leadsCount}</strong>
                    <span>Total Leads</span>
                  </div>
                </div>

                <div className="Dashboard-Second--legend">
                  {analytics.channelBreakdown.map((src) => (
                    <div key={src.name} className="Dashboard-Second--legendRow">
                      <div className="Dashboard-Second--legendTop">
                        <span
                          className="Dashboard-Second--legendDot"
                          style={{ background: src.color }}
                        />
                        <span className="Dashboard-Second--legendName">
                          {src.name}
                        </span>
                        <strong>
                          {src.count} ({src.value}%)
                        </strong>
                      </div>
                      <div className="Dashboard-Second--legendBarTrack">
                        <div
                          className="Dashboard-Second--legendBarFill"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(4, Number(src.value) || 0)
                            )}%`,
                            background: src.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="Dashboard-Second--emptyNote">
                No enquiry submissions in MongoDB yet.
              </div>
            )}
          </article>
        </div>
      </div>

      {/* UNIFIED PRODUCT / ENQUIRY / ORDER QUICK DETAIL MODAL */}
      {modalType && selectedItem && (
        <div
          className="Dashboard-Second--modalOverlay"
          onClick={onCloseModal}
        >
          <div
            className="Dashboard-Second--modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="Dashboard-Second--modalHead">
              <h3>
                {modalType === "productDetail"
                  ? selectedItem.title
                  : modalType === "orderDetail"
                  ? `Order #${selectedItem.orderId}`
                  : `Lead: ${selectedItem.name}`}
              </h3>
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {modalType === "productDetail" && (
              <div className="Dashboard-Second--modalBody">
                <img
                  src={getProductThumb(selectedItem)}
                  alt={selectedItem.title}
                  className="Dashboard-Second--modalImg"
                  onError={(e) => {
                    e.currentTarget.src = NO_IMAGE_PLACEHOLDER;
                  }}
                />
                <div className="Dashboard-Second--modalMetaGrid">
                  <div>
                    <Tag size={14} />{" "}
                    <span>{selectedItem.category || "General"}</span>
                  </div>
                  <div>
                    <strong>
                      {formatPrice(
                        selectedItem.finalPrice ?? selectedItem.price
                      )}
                    </strong>
                  </div>
                  <div>
                    <span>Stock: {selectedItem.stockQuantity ?? 0} Units</span>
                  </div>
                  <div>
                    <span>
                      GST {selectedItem.gst || 0}% / IGST{" "}
                      {selectedItem.igst || 0}%
                    </span>
                  </div>
                </div>
                <div className="Dashboard-Second--modalActions">
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      const pId = selectedItem._id || selectedItem.id;
                      onCloseModal();
                      navigate(`/products/add?edit=${pId}`, {
                        state: { editProduct: selectedItem },
                      });
                    }}
                  >
                    <Eye size={14} /> Edit Product
                  </button>
                  <button type="button" onClick={onCloseModal}>
                    Close
                  </button>
                </div>
              </div>
            )}

            {modalType === "enquiryDetail" && (
              <div className="Dashboard-Second--modalBody">
                <div className="Dashboard-Second--modalMetaGrid">
                  <div>
                    <Phone size={14} />{" "}
                    <span>{selectedItem.phone || "—"}</span>
                  </div>
                  <div>
                    <Mail size={14} />{" "}
                    <span>{selectedItem.email || "—"}</span>
                  </div>
                  <div>
                    <MapPin size={14} />{" "}
                    <span>
                      {selectedItem.location || selectedItem.district || "—"}
                    </span>
                  </div>
                  <div>
                    <CalendarDays size={14} />{" "}
                    <span>{formatDate(selectedItem.createdAt)}</span>
                  </div>
                </div>
                <p className="Dashboard-Second--modalDesc">
                  <strong>Machine / Subject:</strong>{" "}
                  {selectedItem.machineName ||
                    selectedItem.productOrEquipment ||
                    selectedItem.subject ||
                    "—"}
                </p>
                <p className="Dashboard-Second--modalDesc">
                  <strong>Requirement:</strong>{" "}
                  {selectedItem.message || "—"}
                </p>
                <div className="Dashboard-Second--modalActions">
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      onCloseModal();
                      navigate(
                        selectedItem.machineName
                          ? "/machinery-orders"
                          : "/enquiry"
                      );
                    }}
                  >
                    Open Management View
                  </button>
                  <button type="button" onClick={onCloseModal}>
                    Close
                  </button>
                </div>
              </div>
            )}

            {modalType === "orderDetail" && (
              <div className="Dashboard-Second--modalBody">
                <div className="Dashboard-Second--modalMetaGrid">
                  <div>
                    <strong>Customer:</strong>{" "}
                    <span>
                      {selectedItem.user?.name ||
                        selectedItem.deliveryAddress?.name ||
                        "—"}
                    </span>
                  </div>
                  <div>
                    <strong>Phone:</strong>{" "}
                    <span>
                      {selectedItem.user?.phone ||
                        selectedItem.deliveryAddress?.phone ||
                        "—"}
                    </span>
                  </div>
                  <div>
                    <strong>Payment:</strong>{" "}
                    <span>{selectedItem.paymentStatus || "paid"}</span>
                  </div>
                  <div>
                    <strong>Total:</strong>{" "}
                    <span>{formatPrice(selectedItem.totalAmount)}</span>
                  </div>
                  <div>
                    <span>GST: {formatPrice(selectedItem.gstAmount)}</span>
                  </div>
                  <div>
                    <span>IGST: {formatPrice(selectedItem.igstAmount)}</span>
                  </div>
                </div>
                {selectedItem.paymentFailureReason && (
                  <div className="Dashboard-Second--modalWarn">
                    <AlertTriangle size={15} />
                    <span>{selectedItem.paymentFailureReason}</span>
                  </div>
                )}
                <div className="Dashboard-Second--modalActions">
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      const target =
                        selectedItem.paymentStatus === "paid"
                          ? "/product-orders"
                          : "/users";
                      onCloseModal();
                      navigate(target);
                    }}
                  >
                    {selectedItem.paymentStatus === "paid"
                      ? "Manage Order"
                      : "Follow Up in Users"}
                  </button>
                  <button type="button" onClick={onCloseModal}>
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default DashbordSecond;
