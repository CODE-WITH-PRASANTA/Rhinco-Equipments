import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DashbordFirst from "../../Components/DashboardFirst/DashbordFirst";
import DashbordSecond from "../../Components/DashbordSecond/DashbordSecond";
import {
  DASHBOARD_SYNC_EVENT,
  DASHBOARD_SYNC_STORAGE_KEY,
} from "../../utils/helpers";
import { explainError } from "../../utils/errorHandler";
import "./Dashboard.css";

const API_URL = import.meta.env.VITE_API_URL;

export const DATE_RANGE_OPTIONS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "all", label: "All Time" },
];

const buildRangeQueryString = (rangeKey) => {
  const params = new URLSearchParams();
  params.set("range", rangeKey || "all");

  if (rangeKey && rangeKey !== "all") {
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);

    if (rangeKey === "7d") {
      start.setDate(start.getDate() - 6);
    } else if (rangeKey === "30d") {
      start.setDate(start.getDate() - 29);
    }

    params.set("startDate", start.toISOString());
    params.set("endDate", now.toISOString());
  }

  return params.toString();
};

const fetchPayloadSafe = async (url, signal) => {
  const res = await fetch(url, { cache: "no-store", signal });
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.success === false) {
    const err = new Error(data?.message || `Failed (${res.status}) loading ${url}`);
    err.status = res.status;
    err.reason = data?.reason || "";
    throw err;
  }
  return data || {};
};

const fetchListSafe = async (url, signal) => {
  const data = await fetchPayloadSafe(url, signal);
  return Array.isArray(data?.data) ? data.data : [];
};

const mergeDeduplicatedLeads = (machineryOrders = [], enquiries = []) => {
  const merged = [...machineryOrders];
  const seenKeys = new Set(
    machineryOrders.map(
      (m) =>
        `${m.phone || ""}_${(m.name || "").toLowerCase()}_${(
          m.machineName ||
          m.productOrEquipment ||
          ""
        ).toLowerCase()}`
    )
  );
  enquiries.forEach((enq) => {
    const key = `${enq.phone || ""}_${(enq.name || "").toLowerCase()}_${(
      enq.productOrEquipment || ""
    ).toLowerCase()}`;
    if (!seenKeys.has(key)) {
      merged.push(enq);
    }
  });
  merged.sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  return merged;
};

const summarizeOrders = (orders = [], apiSummary = null) => {
  if (apiSummary && typeof apiSummary.totalOrders === "number") {
    return {
      totalOrders: apiSummary.totalOrders,
      paidOrders: apiSummary.paidOrders || 0,
      failedOrders: apiSummary.failedOrders || 0,
      pendingOrders: apiSummary.pendingOrders || 0,
      unpaidOrders:
        (apiSummary.failedOrders || 0) + (apiSummary.pendingOrders || 0),
      paidRevenue: Number(apiSummary.paidRevenue) || 0,
      gstAmount: Number(apiSummary.gstAmount) || 0,
      igstAmount: Number(apiSummary.igstAmount) || 0,
    };
  }
  const paid = orders.filter((o) => o.paymentStatus === "paid");
  const failed = orders.filter((o) => o.paymentStatus === "failed").length;
  const pending = orders.filter((o) => o.paymentStatus === "pending").length;
  return {
    totalOrders: orders.length,
    paidOrders: paid.length,
    failedOrders: failed,
    pendingOrders: pending,
    unpaidOrders: failed + pending,
    paidRevenue: paid.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0),
    gstAmount: paid.reduce((sum, o) => sum + (Number(o.gstAmount) || 0), 0),
    igstAmount: paid.reduce((sum, o) => sum + (Number(o.igstAmount) || 0), 0),
  };
};

const Dashboard = () => {
  const [rawData, setRawData] = useState({
    products: [],
    machinery: [],
    orders: [],
    machineryOrders: [],
    enquiries: [],
    users: [],
    reviews: [],
    categories: [],
    blogs: [],
  });

  // Independent end-to-end date range filters for Orders & Machinery Enquiries
  const [orderRange, setOrderRange] = useState("today");
  const [enquiryRange, setEnquiryRange] = useState("today");

  const [filteredOrders, setFilteredOrders] = useState({
    items: [],
    summary: summarizeOrders([]),
    loading: true,
    error: "",
  });
  const [filteredEnquiries, setFilteredEnquiries] = useState({
    items: [],
    loading: true,
    error: "",
  });

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [errorBanner, setErrorBanner] = useState("");

  const [inspectModal, setInspectModal] = useState({ type: null, item: null });

  const orderSeqRef = useRef(0);
  const enquirySeqRef = useRef(0);
  const orderAbortRef = useRef(null);
  const enquiryAbortRef = useRef(null);

  const loadFilteredOrders = useCallback(
    async (rangeKey = orderRange, { silent = false } = {}) => {
      const seq = ++orderSeqRef.current;
      if (orderAbortRef.current) orderAbortRef.current.abort();
      const controller = new AbortController();
      orderAbortRef.current = controller;

      if (!silent) {
        setFilteredOrders((prev) => ({ ...prev, loading: true, error: "" }));
      }

      try {
        const qs = buildRangeQueryString(rangeKey);
        const payload = await fetchPayloadSafe(
          `${API_URL}/orders?limit=200&${qs}`,
          controller.signal
        );
        if (seq !== orderSeqRef.current) return;
        const list = Array.isArray(payload.data) ? payload.data : [];
        setFilteredOrders({
          items: list,
          summary: summarizeOrders(list, payload.summary),
          loading: false,
          error: "",
        });
      } catch (err) {
        if (err.name === "AbortError" || seq !== orderSeqRef.current) return;
        const info = explainError(err, "Failed to filter orders");
        setFilteredOrders((prev) => ({
          ...prev,
          loading: false,
          error: `${info.title}: ${info.message}`,
        }));
      }
    },
    [orderRange]
  );

  const loadFilteredEnquiries = useCallback(
    async (rangeKey = enquiryRange, { silent = false } = {}) => {
      const seq = ++enquirySeqRef.current;
      if (enquiryAbortRef.current) enquiryAbortRef.current.abort();
      const controller = new AbortController();
      enquiryAbortRef.current = controller;

      if (!silent) {
        setFilteredEnquiries((prev) => ({ ...prev, loading: true, error: "" }));
      }

      try {
        const qs = buildRangeQueryString(rangeKey);
        const [machRes, enqRes] = await Promise.allSettled([
          fetchListSafe(`${API_URL}/machinery-orders?${qs}`, controller.signal),
          fetchListSafe(`${API_URL}/enquiries?${qs}`, controller.signal),
        ]);
        if (seq !== enquirySeqRef.current) return;

        if (machRes.status === "rejected" && enqRes.status === "rejected") {
          const err = machRes.reason;
          if (err?.name === "AbortError") return;
          const info = explainError(err, "Failed to filter machinery enquiries");
          setFilteredEnquiries((prev) => ({
            ...prev,
            loading: false,
            error: `${info.title}: ${info.message}`,
          }));
          return;
        }

        const machList = machRes.status === "fulfilled" ? machRes.value : [];
        const enqList = enqRes.status === "fulfilled" ? enqRes.value : [];
        const merged = mergeDeduplicatedLeads(machList, enqList);

        setFilteredEnquiries({
          items: merged,
          loading: false,
          error: "",
        });
      } catch (err) {
        if (err.name === "AbortError" || seq !== enquirySeqRef.current) return;
        const info = explainError(err, "Failed to filter machinery enquiries");
        setFilteredEnquiries((prev) => ({
          ...prev,
          loading: false,
          error: `${info.title}: ${info.message}`,
        }));
      }
    },
    [enquiryRange]
  );

  const loadAllDashboardData = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) {
        setSyncing(true);
      } else {
        setLoading(true);
      }

      const endpoints = [
        { key: "products", url: `${API_URL}/products` },
        { key: "machinery", url: `${API_URL}/machinery` },
        { key: "orders", url: `${API_URL}/orders?limit=200` },
        { key: "machineryOrders", url: `${API_URL}/machinery-orders` },
        { key: "enquiries", url: `${API_URL}/enquiries` },
        { key: "users", url: `${API_URL}/auth/users` },
        { key: "reviews", url: `${API_URL}/reviews` },
        { key: "categories", url: `${API_URL}/categories` },
        { key: "blogs", url: `${API_URL}/blogs` },
      ];

      const settled = await Promise.allSettled(
        endpoints.map((ep) => fetchListSafe(ep.url))
      );

      const nextState = {};
      const errors = [];

      settled.forEach((result, idx) => {
        const ep = endpoints[idx];
        if (result.status === "fulfilled") {
          nextState[ep.key] = result.value;
        } else {
          errors.push({ key: ep.key, err: result.reason });
        }
      });

      setRawData((prev) => ({
        ...prev,
        ...nextState,
      }));

      if (errors.length === endpoints.length) {
        const first = explainError(errors[0].err, "Dashboard failed to load");
        setErrorBanner(`${first.title}: ${first.message}`);
      } else if (errors.length > 0) {
        setErrorBanner(
          `Partial sync: failed loading ${errors.map((e) => e.key).join(", ")}.`
        );
      } else {
        setErrorBanner("");
      }

      setLastSyncedAt(new Date());
      setLoading(false);
      setSyncing(false);
    },
    []
  );

  // Initial load & live filtered queries
  useEffect(() => {
    loadAllDashboardData();
    return () => {
      if (orderAbortRef.current) orderAbortRef.current.abort();
      if (enquiryAbortRef.current) enquiryAbortRef.current.abort();
    };
  }, [loadAllDashboardData]);

  useEffect(() => {
    loadFilteredOrders(orderRange);
  }, [orderRange, loadFilteredOrders]);

  useEffect(() => {
    loadFilteredEnquiries(enquiryRange);
  }, [enquiryRange, loadFilteredEnquiries]);

  // Real-time listeners for cross-page / cross-tab updates + polling
  useEffect(() => {
    const refreshAllSilent = () => {
      loadAllDashboardData({ silent: true });
      loadFilteredOrders(orderRange, { silent: true });
      loadFilteredEnquiries(enquiryRange, { silent: true });
    };

    const onStorage = (e) => {
      if (e.key === DASHBOARD_SYNC_STORAGE_KEY) {
        refreshAllSilent();
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshAllSilent();
      }
    };

    window.addEventListener(DASHBOARD_SYNC_EVENT, refreshAllSilent);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refreshAllSilent);
    document.addEventListener("visibilitychange", onVisibility);

    const pollId = window.setInterval(refreshAllSilent, 15000);

    return () => {
      window.removeEventListener(DASHBOARD_SYNC_EVENT, refreshAllSilent);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refreshAllSilent);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(pollId);
    };
  }, [
    loadAllDashboardData,
    loadFilteredOrders,
    loadFilteredEnquiries,
    orderRange,
    enquiryRange,
  ]);

  const handleFullRefresh = () => {
    loadAllDashboardData({ silent: true });
    loadFilteredOrders(orderRange, { silent: false });
    loadFilteredEnquiries(enquiryRange, { silent: false });
  };

  // Aggregate store KPIs, catalog spotlight, and enquiry channels strictly from live DB data
  const analytics = useMemo(() => {
    const {
      products,
      machinery,
      orders,
      machineryOrders,
      enquiries,
      users,
      reviews,
      categories,
      blogs,
    } = rawData;

    const paidOrders = orders.filter((o) => o.paymentStatus === "paid");
    const unpaidOrders = orders.filter(
      (o) => o.paymentStatus === "failed" || o.paymentStatus === "pending"
    );

    const totalRevenue = paidOrders.reduce(
      (sum, o) => sum + (Number(o.totalAmount) || 0),
      0
    );
    const totalGst = paidOrders.reduce(
      (sum, o) => sum + (Number(o.gstAmount) || 0),
      0
    );
    const totalIgst = paidOrders.reduce(
      (sum, o) => sum + (Number(o.igstAmount) || 0),
      0
    );
    const totalTax = totalGst + totalIgst;

    const bestSellerCount = products.filter((p) => Boolean(p.bestSeller)).length;

    const mergedLeads = mergeDeduplicatedLeads(machineryOrders, enquiries);
    const newLeadsCount = mergedLeads.filter(
      (l) => (l.status || "New") === "New"
    ).length;

    const approvedReviews = reviews.filter((r) => r.status === "Approved");
    const pendingReviewsCount = reviews.filter(
      (r) => r.status === "Pending"
    ).length;
    const avgRating =
      approvedReviews.length > 0
        ? Number(
            (
              approvedReviews.reduce(
                (sum, r) => sum + (Number(r.rating) || 0),
                0
              ) / approvedReviews.length
            ).toFixed(1)
          )
        : 0;

    const failedPaymentCount = unpaidOrders.filter(
      (o) => o.paymentStatus === "failed"
    ).length;
    const pendingPaymentCount = unpaidOrders.filter(
      (o) => o.paymentStatus === "pending"
    ).length;

    const channelColors = ["#22a447", "#2563eb", "#d97706", "#7c3aed", "#0891b2"];
    const channelMap = new Map();
    mergedLeads.forEach((lead) => {
      const label =
        lead.intent ||
        lead.enquiryType ||
        (lead.machineName ? "Machinery Enquiry" : "Website Enquiry");
      channelMap.set(label, (channelMap.get(label) || 0) + 1);
    });
    const channelBreakdown = [...channelMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count], idx) => ({
        name,
        count,
        value:
          mergedLeads.length > 0
            ? Math.round((count / mergedLeads.length) * 100)
            : 0,
        color: channelColors[idx % channelColors.length],
      }));

    const topProducts = [...products]
      .sort((a, b) => {
        const bsDiff = (b.bestSeller ? 1 : 0) - (a.bestSeller ? 1 : 0);
        if (bsDiff !== 0) return bsDiff;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      })
      .slice(0, 8);

    return {
      totalRevenue,
      totalGst,
      totalIgst,
      totalTax,
      paidOrdersCount: paidOrders.length,
      productsCount: products.length,
      bestSellerCount,
      machineryCount: machinery.length,
      availableMachineryCount: machinery.filter(
        (m) => (m.status || "Available") === "Available"
      ).length,
      leadsCount: mergedLeads.length,
      newLeadsCount,
      usersCount: users.length,
      googleUsersCount: users.filter((u) => u.authProvider === "google").length,
      unpaidCount: unpaidOrders.length,
      failedPaymentCount,
      pendingPaymentCount,
      reviewsCount: reviews.length,
      pendingReviewsCount,
      avgRating,
      categoriesCount: categories.length,
      blogsCount: blogs.length,
      channelBreakdown,
      topProducts,
    };
  }, [rawData]);

  return (
    <div className="AdminDashboard-root">
      <DashbordFirst
        analytics={analytics}
        loading={loading}
        syncing={syncing}
        lastSyncedAt={lastSyncedAt}
        errorBanner={errorBanner}
        onRefresh={handleFullRefresh}
        orderRange={orderRange}
        setOrderRange={setOrderRange}
        filteredOrders={filteredOrders}
        onRetryOrders={() => loadFilteredOrders(orderRange)}
        enquiryRange={enquiryRange}
        setEnquiryRange={setEnquiryRange}
        filteredEnquiries={filteredEnquiries}
        onRetryEnquiries={() => loadFilteredEnquiries(enquiryRange)}
        onInspect={(type, item) => setInspectModal({ type, item })}
      />
      <DashbordSecond
        analytics={analytics}
        loading={loading}
        inspectModal={inspectModal}
        onInspect={(type, item) => setInspectModal({ type, item })}
        onCloseModal={() => setInspectModal({ type: null, item: null })}
      />
    </div>
  );
};

export default Dashboard;
