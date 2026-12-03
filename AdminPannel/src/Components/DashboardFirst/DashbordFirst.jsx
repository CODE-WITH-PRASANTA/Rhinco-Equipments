import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  Tractor,
  Users,
  IndianRupee,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  Percent,
  Star,
  Plus,
  ShoppingBag,
  MessageSquare,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { DATE_RANGE_OPTIONS } from "../../Pages/Dashboard/Dashboard";
import "./DashbordFirst.css";

const formatINR = (num) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(num) || 0);

const formatDateShort = (raw) => {
  if (!raw) return "—";
  return new Date(raw).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getRangeLabel = (rangeKey) =>
  DATE_RANGE_OPTIONS.find((opt) => opt.key === rangeKey)?.label || "All Time";

const DashbordFirst = ({
  analytics,
  loading,
  syncing,
  lastSyncedAt,
  errorBanner,
  onRefresh,
  orderRange,
  setOrderRange,
  filteredOrders,
  onRetryOrders,
  enquiryRange,
  setEnquiryRange,
  filteredEnquiries,
  onRetryEnquiries,
  onInspect,
}) => {
  const navigate = useNavigate();
  const [orderPaymentTab, setOrderPaymentTab] = useState("all");
  const [enquiryStatusTab, setEnquiryStatusTab] = useState("all");

  const metrics = useMemo(
    () => [
      {
        id: "revenue",
        title: "Confirmed Revenue",
        value: formatINR(analytics.totalRevenue),
        sub: `${analytics.paidOrdersCount} paid order${
          analytics.paidOrdersCount === 1 ? "" : "s"
        }`,
        icon: IndianRupee,
        color: "green",
        route: "/product-orders",
      },
      {
        id: "products",
        title: "Catalog Products",
        value: String(analytics.productsCount),
        sub: `${analytics.bestSellerCount} Best Sellers • ${analytics.categoriesCount} Categories`,
        icon: Package,
        color: "blue",
        route: "/products",
      },
      {
        id: "machinery",
        title: "Machinery Fleet",
        value: String(analytics.machineryCount),
        sub: `${analytics.availableMachineryCount} Available in Showroom`,
        icon: Tractor,
        color: "orange",
        route: "/machinery-equipment",
      },
      {
        id: "enquiries",
        title: "Enquiries & Leads",
        value: String(analytics.leadsCount),
        sub: `${analytics.newLeadsCount} New awaiting response`,
        icon: MessageSquare,
        color: "purple",
        route: "/enquiry",
      },
      {
        id: "orders",
        title: "GST & IGST Collected",
        value: formatINR(analytics.totalTax),
        sub: `GST ${formatINR(analytics.totalGst)} • IGST ${formatINR(
          analytics.totalIgst
        )}`,
        icon: Percent,
        color: "teal",
        route: "/product-orders",
      },
      {
        id: "users",
        title: "Registered Customers",
        value: String(analytics.usersCount),
        sub: `${analytics.googleUsersCount} Google • ${Math.max(
          0,
          analytics.usersCount - analytics.googleUsersCount
        )} Email`,
        icon: Users,
        color: "indigo",
        route: "/users",
      },
      {
        id: "unpaid",
        title: "Payment Alerts",
        value: String(analytics.unpaidCount),
        sub: `${analytics.failedPaymentCount} Failed • ${analytics.pendingPaymentCount} Not Done`,
        icon: AlertTriangle,
        color: "red",
        route: "/users",
      },
      {
        id: "reviews",
        title: "Customer Reviews",
        value: String(analytics.reviewsCount),
        sub: `Avg ${analytics.avgRating || 0} ★ • ${
          analytics.pendingReviewsCount
        } Pending`,
        icon: Star,
        color: "amber",
        route: "/review",
      },
    ],
    [analytics]
  );

  // Filter rows client-side only for secondary payment/status tab within the Backend-filtered date window
  const visibleOrders = useMemo(() => {
    const list = filteredOrders?.items || [];
    if (orderPaymentTab === "paid") {
      return list.filter((o) => o.paymentStatus === "paid");
    }
    if (orderPaymentTab === "unpaid") {
      return list.filter(
        (o) => o.paymentStatus === "failed" || o.paymentStatus === "pending"
      );
    }
    return list;
  }, [filteredOrders?.items, orderPaymentTab]);

  const enquiryStats = useMemo(() => {
    const list = filteredEnquiries?.items || [];
    const counts = { total: list.length, newCount: 0, contacted: 0, resolved: 0 };
    list.forEach((item) => {
      const s = String(item.status || "New");
      if (s === "New") counts.newCount += 1;
      else if (s === "Contacted" || s === "Pending") counts.contacted += 1;
      else if (s === "Resolved" || s === "Closed") counts.resolved += 1;
    });
    return counts;
  }, [filteredEnquiries?.items]);

  const visibleEnquiries = useMemo(() => {
    const list = filteredEnquiries?.items || [];
    if (enquiryStatusTab === "new") {
      return list.filter((e) => (e.status || "New") === "New");
    }
    if (enquiryStatusTab === "contacted") {
      return list.filter(
        (e) => e.status === "Contacted" || e.status === "Pending"
      );
    }
    if (enquiryStatusTab === "resolved") {
      return list.filter(
        (e) => e.status === "Resolved" || e.status === "Closed"
      );
    }
    return list;
  }, [filteredEnquiries?.items, enquiryStatusTab]);

  return (
    <section className="Dashboard-First--wrapper">
      <div className="Dashboard-First--container">
        {/* COMMAND CENTER TOP HEADER */}
        <header className="Dashboard-First--cmdHeader">
          <div className="Dashboard-First--cmdTitleWrap">
            <span className="Dashboard-First--eyebrow">
              LIVE DATABASE TELEMETRY
            </span>
            <h1>Rhinco Operations Command Center</h1>
            <div className="Dashboard-First--syncMeta">
              <span
                className={`Dashboard-First--liveDot ${
                  syncing ? "is-syncing" : ""
                }`}
              />
              <span>
                {loading
                  ? "Loading live database metrics..."
                  : lastSyncedAt
                  ? `Auto-synced at ${lastSyncedAt.toLocaleTimeString()} • Real-time updates active`
                  : "Waiting for sync"}
              </span>
            </div>
          </div>

          <div className="Dashboard-First--cmdActions">
            <button
              type="button"
              className="Dashboard-First--actionBtn secondary"
              onClick={onRefresh}
              disabled={syncing || loading}
            >
              <RefreshCw
                size={15}
                className={syncing || loading ? "spin" : ""}
              />
              <span>{syncing ? "Syncing..." : "Refresh"}</span>
            </button>

            <button
              type="button"
              className="Dashboard-First--actionBtn secondary"
              onClick={() => navigate("/product-orders")}
            >
              <ShoppingBag size={15} />
              <span>Orders ({analytics.paidOrdersCount})</span>
            </button>

            <button
              type="button"
              className="Dashboard-First--actionBtn primary"
              onClick={() => navigate("/products/add")}
            >
              <Plus size={16} />
              <span>Add Product</span>
            </button>
          </div>
        </header>

        {errorBanner && (
          <div className="Dashboard-First--errorBanner" role="alert">
            <AlertTriangle size={16} />
            <span>{errorBanner}</span>
            <button type="button" onClick={onRefresh}>
              Retry
            </button>
          </div>
        )}

        {/* 8-CARD LIVE EXECUTIVE KPI STRIP */}
        <div className="Dashboard-First--stats">
          {metrics.map((metric) => {
            const Icon = metric.icon;

            return (
              <button
                type="button"
                key={metric.id}
                className={`Dashboard-First--stat-card stat-${metric.color}`}
                onClick={() => navigate(metric.route)}
              >
                <div className="Dashboard-First--stat-icon">
                  <Icon size={22} strokeWidth={2.1} />
                </div>

                <div className="Dashboard-First--stat-content">
                  <span className="Dashboard-First--stat-title">
                    {metric.title}
                  </span>
                  <strong className="Dashboard-First--stat-value">
                    {metric.value}
                  </strong>
                  <small className="Dashboard-First--stat-sub">
                    {metric.sub}
                  </small>
                </div>
              </button>
            );
          })}
        </div>

        {/* END-TO-END DATE-FILTERED ORDERS & MACHINERY ENQUIRIES PANELS */}
        <div className="Dashboard-First--filterGrid">
          {/* PANEL 1: PRODUCT ORDERS WITH DATE RANGE FILTER */}
          <article className="Dashboard-First--feedCard">
            <div className="Dashboard-First--feedHead">
              <div className="Dashboard-First--feedHeading">
                <div className="Dashboard-First--feedIcon green">
                  <ShoppingBag size={19} />
                </div>
                <div>
                  <h3>Product Orders</h3>
                  <p>
                    Showing <strong>{getRangeLabel(orderRange)}</strong> from
                    live database
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="Dashboard-First--feedLinkBtn"
                onClick={() => navigate("/product-orders")}
              >
                <span>All Orders</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* DATE RANGE FILTER PILLS + PAYMENT SUB-TABS */}
            <div className="Dashboard-First--filterToolbar">
              <div
                className="Dashboard-First--rangePills"
                role="group"
                aria-label="Filter orders by date"
              >
                <Calendar size={14} className="Dashboard-First--calIcon" />
                {DATE_RANGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={orderRange === opt.key ? "active" : ""}
                    onClick={() => setOrderRange(opt.key)}
                    aria-pressed={orderRange === opt.key}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="Dashboard-First--subPills">
                <button
                  type="button"
                  className={orderPaymentTab === "all" ? "active" : ""}
                  onClick={() => setOrderPaymentTab("all")}
                >
                  All ({filteredOrders.summary.totalOrders})
                </button>
                <button
                  type="button"
                  className={orderPaymentTab === "paid" ? "active" : ""}
                  onClick={() => setOrderPaymentTab("paid")}
                >
                  Paid ({filteredOrders.summary.paidOrders})
                </button>
                <button
                  type="button"
                  className={orderPaymentTab === "unpaid" ? "active" : ""}
                  onClick={() => setOrderPaymentTab("unpaid")}
                >
                  Unpaid ({filteredOrders.summary.unpaidOrders})
                </button>
              </div>
            </div>

            {/* LIVE WINDOW SUMMARY BAR */}
            <div className="Dashboard-First--miniStats">
              <div className="Dashboard-First--miniStat">
                <span>Orders</span>
                <strong>{filteredOrders.summary.totalOrders}</strong>
              </div>
              <div className="Dashboard-First--miniStat">
                <span>Revenue</span>
                <strong className="green">
                  {formatINR(filteredOrders.summary.paidRevenue)}
                </strong>
              </div>
              <div className="Dashboard-First--miniStat">
                <span>Paid</span>
                <strong className="green">
                  {filteredOrders.summary.paidOrders}
                </strong>
              </div>
              <div className="Dashboard-First--miniStat">
                <span>Failed / Pending</span>
                <strong className="crimson">
                  {filteredOrders.summary.unpaidOrders}
                </strong>
              </div>
            </div>

            {/* LIVE ORDER FEED BODY */}
            {filteredOrders.error ? (
              <div className="Dashboard-First--panelError" role="alert">
                <AlertTriangle size={15} />
                <span>{filteredOrders.error}</span>
                <button type="button" onClick={onRetryOrders}>
                  Retry
                </button>
              </div>
            ) : filteredOrders.loading ? (
              <div className="Dashboard-First--panelLoading">
                <RefreshCw size={17} className="spin" />
                <span>Loading {getRangeLabel(orderRange)} orders...</span>
              </div>
            ) : visibleOrders.length > 0 ? (
              <div className="Dashboard-First--feedList">
                {visibleOrders.slice(0, 8).map((ord) => {
                  const pStatus = ord.paymentStatus || "paid";
                  return (
                    <button
                      type="button"
                      key={ord._id || ord.orderId}
                      className="Dashboard-First--feedRow"
                      onClick={() => onInspect("orderDetail", ord)}
                    >
                      <div className="Dashboard-First--feedRowLeft">
                        <div className="Dashboard-First--feedTitleRow">
                          <strong>#{ord.orderId}</strong>
                          <span className={`Dashboard-First--pill pay-${pStatus}`}>
                            {pStatus === "paid"
                              ? "Paid"
                              : pStatus === "failed"
                              ? "Failed"
                              : "Not Done"}
                          </span>
                        </div>
                        <small>
                          {ord.user?.name || ord.deliveryAddress?.name || "Customer"}{" "}
                          • {ord.orderStatus || "Processing"} •{" "}
                          {formatDateShort(ord.createdAt)}
                        </small>
                      </div>

                      <div className="Dashboard-First--feedRowRight">
                        <strong>{formatINR(ord.totalAmount)}</strong>
                        <ChevronRight size={15} />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="Dashboard-First--panelEmpty">
                <p>
                  No matching orders found for{" "}
                  <strong>{getRangeLabel(orderRange)}</strong>.
                </p>
                {orderRange !== "all" && (
                  <button
                    type="button"
                    onClick={() => setOrderRange("all")}
                  >
                    View All Time Orders
                  </button>
                )}
              </div>
            )}
          </article>

          {/* PANEL 2: MACHINERY ENQUIRIES WITH DATE RANGE FILTER */}
          <article className="Dashboard-First--feedCard">
            <div className="Dashboard-First--feedHead">
              <div className="Dashboard-First--feedHeading">
                <div className="Dashboard-First--feedIcon amber">
                  <Tractor size={19} />
                </div>
                <div>
                  <h3>Machinery Enquiries</h3>
                  <p>
                    Showing <strong>{getRangeLabel(enquiryRange)}</strong> from
                    live database
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="Dashboard-First--feedLinkBtn"
                onClick={() => navigate("/machinery-orders")}
              >
                <span>All Enquiries</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* DATE RANGE FILTER PILLS + STATUS SUB-TABS */}
            <div className="Dashboard-First--filterToolbar">
              <div
                className="Dashboard-First--rangePills"
                role="group"
                aria-label="Filter machinery enquiries by date"
              >
                <Calendar size={14} className="Dashboard-First--calIcon" />
                {DATE_RANGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={enquiryRange === opt.key ? "active" : ""}
                    onClick={() => setEnquiryRange(opt.key)}
                    aria-pressed={enquiryRange === opt.key}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="Dashboard-First--subPills">
                <button
                  type="button"
                  className={enquiryStatusTab === "all" ? "active" : ""}
                  onClick={() => setEnquiryStatusTab("all")}
                >
                  All ({enquiryStats.total})
                </button>
                <button
                  type="button"
                  className={enquiryStatusTab === "new" ? "active" : ""}
                  onClick={() => setEnquiryStatusTab("new")}
                >
                  New ({enquiryStats.newCount})
                </button>
                <button
                  type="button"
                  className={enquiryStatusTab === "contacted" ? "active" : ""}
                  onClick={() => setEnquiryStatusTab("contacted")}
                >
                  Active ({enquiryStats.contacted})
                </button>
              </div>
            </div>

            {/* LIVE WINDOW SUMMARY BAR */}
            <div className="Dashboard-First--miniStats">
              <div className="Dashboard-First--miniStat">
                <span>Total Leads</span>
                <strong>{enquiryStats.total}</strong>
              </div>
              <div className="Dashboard-First--miniStat">
                <span>New</span>
                <strong className="amber">{enquiryStats.newCount}</strong>
              </div>
              <div className="Dashboard-First--miniStat">
                <span>Contacted</span>
                <strong className="blue">{enquiryStats.contacted}</strong>
              </div>
              <div className="Dashboard-First--miniStat">
                <span>Resolved</span>
                <strong className="green">{enquiryStats.resolved}</strong>
              </div>
            </div>

            {/* LIVE ENQUIRY FEED BODY */}
            {filteredEnquiries.error ? (
              <div className="Dashboard-First--panelError" role="alert">
                <AlertTriangle size={15} />
                <span>{filteredEnquiries.error}</span>
                <button type="button" onClick={onRetryEnquiries}>
                  Retry
                </button>
              </div>
            ) : filteredEnquiries.loading ? (
              <div className="Dashboard-First--panelLoading">
                <RefreshCw size={17} className="spin" />
                <span>
                  Loading {getRangeLabel(enquiryRange)} enquiries...
                </span>
              </div>
            ) : visibleEnquiries.length > 0 ? (
              <div className="Dashboard-First--feedList">
                {visibleEnquiries.slice(0, 8).map((lead) => {
                  const statusText = lead.status || "New";
                  const statusClass = statusText.toLowerCase();
                  return (
                    <button
                      type="button"
                      key={lead._id || `${lead.phone}-${lead.createdAt}`}
                      className="Dashboard-First--feedRow"
                      onClick={() => onInspect("enquiryDetail", lead)}
                    >
                      <div className="Dashboard-First--feedRowLeft">
                        <div className="Dashboard-First--feedTitleRow">
                          <strong>{lead.name || "Buyer"}</strong>
                          <span className={`Dashboard-First--pill status-${statusClass}`}>
                            {statusText}
                          </span>
                        </div>
                        <small>
                          {lead.machineName ||
                            lead.productOrEquipment ||
                            lead.subject ||
                            "Equipment Enquiry"}{" "}
                          • {lead.location || lead.district || lead.phone || "—"}
                        </small>
                      </div>

                      <div className="Dashboard-First--feedRowRight">
                        <span className="Dashboard-First--feedDate">
                          {formatDateShort(lead.createdAt)}
                        </span>
                        <ChevronRight size={15} />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="Dashboard-First--panelEmpty">
                <p>
                  No machinery enquiries found for{" "}
                  <strong>{getRangeLabel(enquiryRange)}</strong>.
                </p>
                {enquiryRange !== "all" && (
                  <button
                    type="button"
                    onClick={() => setEnquiryRange("all")}
                  >
                    View All Time Enquiries
                  </button>
                )}
              </div>
            )}
          </article>
        </div>
      </div>
    </section>
  );
};

export default DashbordFirst;
