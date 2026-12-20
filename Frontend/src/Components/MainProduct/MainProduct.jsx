import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ShoppingCart,
  Heart,
  Star,
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  Filter,
  Phone,
  Package,
  Plus,
  Minus,
} from "lucide-react";
import "./MainProduct.css";
import { useCart, useWishlist } from "../../context/CartWishlistContext";
import {
  resolveImageUrl,
  toProductSlug,
  calculateProductTaxPricing,
  stripHtmlToText,
} from "../../utils/helpers";
import { cachedFetchJson } from "../../utils/apiCache";

const API_URL = import.meta.env.VITE_API_URL;
const PRODUCTS_API = `${API_URL}/products`;
const PRODUCTS_LIST_API = `${PRODUCTS_API}?summary=true`;
const HELPLINE_PHONE = "+91 98765 43210";
const HELPLINE_TEL = "+919876543210";

const SORT_OPTIONS = [
  { value: "relevance", label: "Relevance" },
  { value: "priceAsc", label: "Price: Low to High" },
  { value: "priceDesc", label: "Price: High to Low" },
  { value: "discount", label: "Biggest Discount" },
  { value: "rating", label: "Customer Rating" },
];

const getProductId = (product) => product?._id || product?.id;

const formatPrice = (price) =>
  `₹ ${Number(price || 0).toLocaleString("en-IN")}`;

const MainProduct = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dropdownRef = useRef(null);

  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState("All Products");
  const [search, setSearch] = useState("");
  const [selectedBrands, setSelectedBrands] = useState([]);
  const [priceRange, setPriceRange] = useState("all");
  const [minDiscount, setMinDiscount] = useState(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minRating, setMinRating] = useState(0);
  const [sortBy, setSortBy] = useState("relevance");
  const [sortOpen, setSortOpen] = useState(false);

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const [addedItemNotice, setAddedItemNotice] = useState("");

  const [collapsedSections, setCollapsedSections] = useState({
    categories: false,
    brand: false,
    price: false,
    discount: false,
    availability: false,
    rating: false,
  });

  const { addToCart, updateCartQuantity, getCartItemQuantity } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();

  const toggleSection = (key) => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    const cat = searchParams.get("category");
    const q = searchParams.get("search");
    if (cat) setActiveCategory(cat);
    if (q) setSearch(q);
  }, [searchParams]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setSortOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSortOpen(false);
        setMobileFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const fetchProducts = async () => {
      try {
        setLoading(true);
        const data = await cachedFetchJson(PRODUCTS_LIST_API, {
          onRevalidate: (fresh) => {
            if (isMounted && fresh?.success && Array.isArray(fresh.data)) {
              setAllProducts(fresh.data);
            }
          },
        });
        if (isMounted && data?.success && Array.isArray(data.data)) {
          setAllProducts(data.data);
        }
      } catch (err) {
        console.error("Failed to fetch products:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchProducts();
    return () => {
      isMounted = false;
    };
  }, []);

  const { categoryList, brandList } = useMemo(() => {
    const catMap = {};
    const brandMap = {};

    allProducts.forEach((p) => {
      const cat = (p.category || "General").trim();
      catMap[cat] = (catMap[cat] || 0) + 1;

      const brand = (p.brand || "Rhinco").trim();
      brandMap[brand] = (brandMap[brand] || 0) + 1;
    });

    return {
      categoryList: Object.keys(catMap)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => ({ name, count: catMap[name] })),
      brandList: Object.keys(brandMap)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => ({ name, count: brandMap[name] })),
    };
  }, [allProducts]);

  const handleToggleBrand = (brandName) => {
    setSelectedBrands((prev) =>
      prev.includes(brandName)
        ? prev.filter((b) => b !== brandName)
        : [...prev, brandName]
    );
  };

  const handleResetFilters = () => {
    setActiveCategory("All Products");
    setSearch("");
    setSelectedBrands([]);
    setPriceRange("all");
    setMinDiscount(0);
    setInStockOnly(false);
    setMinRating(0);
    setSortBy("relevance");
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    activeCategory !== "All Products" ||
    selectedBrands.length > 0 ||
    priceRange !== "all" ||
    minDiscount > 0 ||
    inStockOnly ||
    minRating > 0;

  const filteredProducts = useMemo(() => {
    const list = allProducts.filter((product) => {
      const name = (product.name || product.title || "").toLowerCase();
      const desc = stripHtmlToText(product.description || "").toLowerCase();
      const cat = (product.category || "").toLowerCase();
      const brand = (product.brand || "").toLowerCase();

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        if (
          !name.includes(q) &&
          !desc.includes(q) &&
          !cat.includes(q) &&
          !brand.includes(q)
        ) {
          return false;
        }
      }

      if (
        activeCategory !== "All Products" &&
        cat !== activeCategory.toLowerCase()
      ) {
        return false;
      }

      if (selectedBrands.length > 0) {
        const itemBrand = (product.brand || "Rhinco").trim();
        if (!selectedBrands.includes(itemBrand)) return false;
      }

      const taxInfo = calculateProductTaxPricing(product);
      const price = taxInfo.finalPriceWithTax;
      if (priceRange === "under500" && price >= 500) return false;
      if (priceRange === "500to2000" && (price < 500 || price > 2000)) return false;
      if (priceRange === "2000to5000" && (price < 2000 || price > 5000)) return false;
      if (priceRange === "above5000" && price <= 5000) return false;

      const reg = Number(product.regularPrice || product.mrp || taxInfo.basePrice);
      const disc =
        reg > taxInfo.basePrice
          ? Math.round(((reg - taxInfo.basePrice) / reg) * 100)
          : 0;
      if (minDiscount > 0 && disc < minDiscount) return false;

      if (inStockOnly) {
        const inStock =
          product.stockStatus === "In Stock" ||
          product.inStock === true ||
          Number(product.stockQuantity || 1) > 0;
        if (!inStock) return false;
      }

      if (minRating > 0 && Number(product.rating || 0) < minRating) {
        return false;
      }

      return true;
    });

    if (sortBy === "priceAsc") {
      list.sort(
        (a, b) =>
          calculateProductTaxPricing(a).finalPriceWithTax -
          calculateProductTaxPricing(b).finalPriceWithTax
      );
    } else if (sortBy === "priceDesc") {
      list.sort(
        (a, b) =>
          calculateProductTaxPricing(b).finalPriceWithTax -
          calculateProductTaxPricing(a).finalPriceWithTax
      );
    } else if (sortBy === "rating") {
      list.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    } else if (sortBy === "discount") {
      list.sort((a, b) => {
        const discA =
          Number(a.regularPrice || a.price || 0) -
          Number(a.salesPrice || a.price || 0);
        const discB =
          Number(b.regularPrice || b.price || 0) -
          Number(b.salesPrice || b.price || 0);
        return discB - discA;
      });
    }

    return list;
  }, [
    allProducts,
    search,
    activeCategory,
    selectedBrands,
    priceRange,
    minDiscount,
    inStockOnly,
    minRating,
    sortBy,
  ]);

  const activeSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label || "Relevance";

  const handleAddToCart = (product, e) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
    const title = product.name || product.title || "Item";
    setAddedItemNotice(`Added "${title}" to your cart`);
    setTimeout(() => setAddedItemNotice(""), 3000);
  };

  const handleUpdateQuantity = (productId, delta, e) => {
    e.preventDefault();
    e.stopPropagation();
    updateCartQuantity(productId, delta);
  };

  const handleToggleWishlist = (product, e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
  };

  return (
    <div className="FkProducts-wrapper">
      {addedItemNotice && (
        <div className="FkProducts-toast" role="status" aria-live="polite">
          <Check size={16} />
          <span>{addedItemNotice}</span>
        </div>
      )}

      <div className="FkProducts-container FkProducts-layout">
        <div className="FkProducts-mobileControls">
          <button
            type="button"
            className="FkProducts-mobileFilterBtn"
            onClick={() => setMobileFilterOpen(true)}
          >
            <Filter size={16} />
            <span>Filters ({hasActiveFilters ? "Active" : "All"})</span>
          </button>
          <div className="FkProducts-mobileResultsCount">
            {filteredProducts.length} Products Found
          </div>
        </div>

        {mobileFilterOpen && (
          <div
            className="FkProducts-sidebarOverlay"
            onClick={() => setMobileFilterOpen(false)}
            aria-label="Close filters backdrop"
          />
        )}

        <aside
          className={`FkProducts-sidebar ${
            mobileFilterOpen ? "FkProducts-sidebar--mobileOpen" : ""
          }`}
          aria-label="Product filters"
        >
          <div className="FkProducts-sidebarCard">
            <div className="FkProducts-filterHeader">
              <div className="FkProducts-filterTitleRow">
                <SlidersHorizontal size={18} className="FkProducts-filterIcon" />
                <span className="FkProducts-filterHeading">Filters</span>
              </div>
              <div className="FkProducts-headerActions">
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="FkProducts-clearBtn"
                    onClick={handleResetFilters}
                  >
                    CLEAR ALL
                  </button>
                )}
                <button
                  type="button"
                  className="FkProducts-closeDrawerBtn"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="FkProducts-activeChips">
                {activeCategory !== "All Products" && (
                  <span className="FkProducts-chip">
                    {activeCategory}
                    <button
                      type="button"
                      onClick={() => setActiveCategory("All Products")}
                    >
                      ×
                    </button>
                  </span>
                )}
                {selectedBrands.map((b) => (
                  <span key={b} className="FkProducts-chip">
                    {b}
                    <button type="button" onClick={() => handleToggleBrand(b)}>
                      ×
                    </button>
                  </span>
                ))}
                {priceRange !== "all" && (
                  <span className="FkProducts-chip">
                    {priceRange === "under500"
                      ? "Under ₹500"
                      : priceRange === "500to2000"
                      ? "₹500 - ₹2,000"
                      : priceRange === "2000to5000"
                      ? "₹2,000 - ₹5,000"
                      : "Above ₹5,000"}
                    <button type="button" onClick={() => setPriceRange("all")}>
                      ×
                    </button>
                  </span>
                )}
                {minDiscount > 0 && (
                  <span className="FkProducts-chip">
                    {minDiscount}%+ Off
                    <button type="button" onClick={() => setMinDiscount(0)}>
                      ×
                    </button>
                  </span>
                )}
                {inStockOnly && (
                  <span className="FkProducts-chip">
                    In Stock
                    <button type="button" onClick={() => setInStockOnly(false)}>
                      ×
                    </button>
                  </span>
                )}
                {minRating > 0 && (
                  <span className="FkProducts-chip">
                    {minRating}★ & above
                    <button type="button" onClick={() => setMinRating(0)}>
                      ×
                    </button>
                  </span>
                )}
              </div>
            )}

            <div className="FkProducts-section">
              <button
                type="button"
                className="FkProducts-sectionHeader"
                onClick={() => toggleSection("categories")}
                aria-expanded={!collapsedSections.categories}
              >
                <span>CATEGORIES</span>
                {collapsedSections.categories ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronUp size={16} />
                )}
              </button>
              {!collapsedSections.categories && (
                <div className="FkProducts-catList">
                  <button
                    type="button"
                    className={`FkProducts-catItem ${
                      activeCategory === "All Products" ? "active" : ""
                    }`}
                    onClick={() => {
                      setActiveCategory("All Products");
                      setMobileFilterOpen(false);
                    }}
                  >
                    <span>All Products</span>
                    <span className="FkProducts-catCount">{allProducts.length}</span>
                  </button>
                  {categoryList.map((cat) => (
                    <button
                      type="button"
                      key={cat.name}
                      className={`FkProducts-catItem ${
                        activeCategory === cat.name ? "active" : ""
                      }`}
                      onClick={() => {
                        setActiveCategory(cat.name);
                        setMobileFilterOpen(false);
                      }}
                    >
                      <span>{cat.name}</span>
                      <span className="FkProducts-catCount">{cat.count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="FkProducts-section">
              <button
                type="button"
                className="FkProducts-sectionHeader"
                onClick={() => toggleSection("brand")}
                aria-expanded={!collapsedSections.brand}
              >
                <span>BRAND</span>
                {collapsedSections.brand ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronUp size={16} />
                )}
              </button>
              {!collapsedSections.brand && (
                <div className="FkProducts-sectionBody">
                  {brandList.length > 5 && (
                    <div className="FkProducts-filterSearchBox">
                      <Search size={14} />
                      <input
                        type="text"
                        placeholder="Search Brand"
                        value={brandSearch}
                        onChange={(e) => setBrandSearch(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="FkProducts-checkboxList">
                    {brandList
                      .filter((b) =>
                        b.name.toLowerCase().includes(brandSearch.toLowerCase())
                      )
                      .map((b) => {
                        const isChecked = selectedBrands.includes(b.name);
                        return (
                          <label key={b.name} className="FkProducts-checkboxRow">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleBrand(b.name)}
                            />
                            <span className="FkProducts-customCheck">
                              {isChecked && <Check size={12} />}
                            </span>
                            <span className="FkProducts-labelTxt">{b.name}</span>
                            <span className="FkProducts-labelCount">({b.count})</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            <div className="FkProducts-section">
              <button
                type="button"
                className="FkProducts-sectionHeader"
                onClick={() => toggleSection("price")}
                aria-expanded={!collapsedSections.price}
              >
                <span>PRICE</span>
                {collapsedSections.price ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronUp size={16} />
                )}
              </button>
              {!collapsedSections.price && (
                <div className="FkProducts-sectionBody">
                  <div className="FkProducts-checkboxList">
                    {[
                      { key: "all", label: "Any Price" },
                      { key: "under500", label: "Under ₹500" },
                      { key: "500to2000", label: "₹500 - ₹2,000" },
                      { key: "2000to5000", label: "₹2,000 - ₹5,000" },
                      { key: "above5000", label: "Above ₹5,000" },
                    ].map((pr) => (
                      <label key={pr.key} className="FkProducts-checkboxRow">
                        <input
                          type="radio"
                          name="priceFilter"
                          checked={priceRange === pr.key}
                          onChange={() => setPriceRange(pr.key)}
                        />
                        <span className="FkProducts-customRadio" />
                        <span className="FkProducts-labelTxt">{pr.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="FkProducts-section">
              <button
                type="button"
                className="FkProducts-sectionHeader"
                onClick={() => toggleSection("discount")}
                aria-expanded={!collapsedSections.discount}
              >
                <span>DISCOUNT</span>
                {collapsedSections.discount ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronUp size={16} />
                )}
              </button>
              {!collapsedSections.discount && (
                <div className="FkProducts-sectionBody">
                  <div className="FkProducts-checkboxList">
                    {[10, 20, 30].map((d) => (
                      <label key={d} className="FkProducts-checkboxRow">
                        <input
                          type="radio"
                          name="discountFilter"
                          checked={minDiscount === d}
                          onChange={() =>
                            setMinDiscount(minDiscount === d ? 0 : d)
                          }
                        />
                        <span className="FkProducts-customRadio" />
                        <span className="FkProducts-labelTxt">{d}% or more</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="FkProducts-section">
              <button
                type="button"
                className="FkProducts-sectionHeader"
                onClick={() => toggleSection("availability")}
                aria-expanded={!collapsedSections.availability}
              >
                <span>AVAILABILITY</span>
                {collapsedSections.availability ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronUp size={16} />
                )}
              </button>
              {!collapsedSections.availability && (
                <div className="FkProducts-sectionBody">
                  <label className="FkProducts-checkboxRow">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => setInStockOnly(e.target.checked)}
                    />
                    <span className="FkProducts-customCheck">
                      {inStockOnly && <Check size={12} />}
                    </span>
                    <span className="FkProducts-labelTxt">In Stock Only</span>
                  </label>
                </div>
              )}
            </div>

            <div className="FkProducts-section">
              <button
                type="button"
                className="FkProducts-sectionHeader"
                onClick={() => toggleSection("rating")}
                aria-expanded={!collapsedSections.rating}
              >
                <span>CUSTOMER RATINGS</span>
                {collapsedSections.rating ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronUp size={16} />
                )}
              </button>
              {!collapsedSections.rating && (
                <div className="FkProducts-sectionBody">
                  <div className="FkProducts-checkboxList">
                    {[4, 3].map((star) => (
                      <label key={star} className="FkProducts-checkboxRow">
                        <input
                          type="radio"
                          name="prodRatingFilter"
                          checked={minRating === star}
                          onChange={() =>
                            setMinRating(minRating === star ? 0 : star)
                          }
                        />
                        <span className="FkProducts-customRadio" />
                        <span className="FkProducts-starRow">{star}★ & above</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="FkProducts-sidebarHelpline">
              <div className="FkProducts-helplineIcon">
                <Phone size={17} />
              </div>
              <div className="FkProducts-helplineBody">
                <span className="FkProducts-helplineLabel">
                  Order & Support Helpline
                </span>
                <a href={`tel:${HELPLINE_TEL}`} className="FkProducts-helplineNumber">
                  {HELPLINE_PHONE}
                </a>
                <span className="FkProducts-helplineSub">
                  Farm Equipment & Spare Parts
                </span>
              </div>
            </div>
          </div>
        </aside>

        <main className="FkProducts-main">
          <div className="FkProducts-utilityBar">
            <div className="FkProducts-searchWrap">
              <Search size={16} className="FkProducts-searchIcon" />
              <input
                type="text"
                placeholder="Search products, spares, brands, or categories..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="FkProducts-searchInput"
              />
              {search && (
                <button
                  type="button"
                  className="FkProducts-searchClear"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="FkProducts-utilityRight">
              <span className="FkProducts-resultsCount">
                Showing <strong>{filteredProducts.length}</strong> items
              </span>

              <div className="FkProducts-sortWrap">
                <span className="FkProducts-sortLabel">Sort By:</span>
                <div className="FkProducts-dropdown" ref={dropdownRef}>
                  <button
                    type="button"
                    className="FkProducts-dropdownTrigger"
                    aria-expanded={sortOpen}
                    aria-haspopup="listbox"
                    onClick={() => setSortOpen((prev) => !prev)}
                  >
                    <span>{activeSortLabel}</span>
                    <ChevronDown size={16} />
                  </button>

                  {sortOpen && (
                    <div className="FkProducts-dropdownMenu" role="listbox">
                      {SORT_OPTIONS.map((option) => {
                        const selected = sortBy === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            className={`FkProducts-dropdownOption ${
                              selected ? "is-selected" : ""
                            }`}
                            onClick={() => {
                              setSortBy(option.value);
                              setSortOpen(false);
                            }}
                          >
                            <span>{option.label}</span>
                            {selected && <Check size={14} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="FkProducts-grid" aria-busy="true" aria-label="Loading products">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="FkProducts-skeletonCard">
                  <div className="FkProducts-skeletonImg" />
                  <div className="FkProducts-skeletonBody">
                    <div className="FkProducts-skeletonLine short" />
                    <div className="FkProducts-skeletonLine" />
                    <div className="FkProducts-skeletonLine medium" />
                    <div className="FkProducts-skeletonFooter">
                      <div className="FkProducts-skeletonPrice" />
                      <div className="FkProducts-skeletonBtn" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="FkProducts-emptyState">
              <Package size={48} strokeWidth={1.3} />
              <h3>No products match your current filters</h3>
              <p>
                Try changing your category selection, removing brand filters, or
                resetting all filters.
              </p>
              <button
                type="button"
                className="FkProducts-emptyResetBtn"
                onClick={handleResetFilters}
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="FkProducts-grid">
              {filteredProducts.map((product) => {
                const id = getProductId(product);
                const title = product.name || product.title || "Agri Equipment";
                const brand = product.brand || "Rhinco";
                const category = product.category || "Farm Gear";
                const slug = toProductSlug(product);

                const taxPricing = calculateProductTaxPricing(product);
                const salesPrice = taxPricing.finalPriceWithTax;
                const basePrice = taxPricing.basePrice;
                const regularPrice = taxPricing.mrpWithTax;
                const discount =
                  taxPricing.mrp > basePrice && taxPricing.mrp > 0
                    ? Math.round(
                        ((taxPricing.mrp - basePrice) / taxPricing.mrp) * 100
                      )
                    : Number(product.discount || 0);

                const primaryImg =
                  product.image ||
                  product.featuredImage ||
                  (Array.isArray(product.images) && product.images[0]) ||
                  "";

                const inWish = isInWishlist(id);
                const cartQty = getCartItemQuantity(id);

                const realRating = Number(product.rating || 0);
                const realReviews = Number(product.reviews || 0);
                const hasReviews = realReviews > 0 && realRating > 0;

                return (
                  <article
                    key={id}
                    className="FkProducts-card"
                    onClick={() => navigate(`/product/${slug}`)}
                  >
                    <div className="FkProducts-cardMedia">
                      <Link
                        to={`/product/${slug}`}
                        className="FkProducts-imgLink"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {primaryImg ? (
                          <img
                            src={resolveImageUrl(primaryImg)}
                            alt={title}
                            className="FkProducts-img"
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="FkProducts-imgFallback">
                            <Package size={40} strokeWidth={1.2} />
                          </div>
                        )}
                      </Link>

                      {discount > 0 && (
                        <span className="FkProducts-discountBadge">
                          {discount}% OFF
                        </span>
                      )}

                      <button
                        type="button"
                        className={`FkProducts-wishlistBtn ${inWish ? "active" : ""}`}
                        onClick={(e) => handleToggleWishlist(product, e)}
                        title={inWish ? "Remove from wishlist" : "Add to wishlist"}
                        aria-label={inWish ? "Remove from wishlist" : "Add to wishlist"}
                      >
                        <Heart
                          size={16}
                          fill={inWish ? "#ef4444" : "none"}
                          color={inWish ? "#ef4444" : "#64748b"}
                        />
                      </button>
                    </div>

                    <div className="FkProducts-cardBody">
                      <div className="FkProducts-metaRow">
                        <span className="FkProducts-brandPill">{brand}</span>
                        <span className="FkProducts-categoryPill">{category}</span>
                      </div>

                      <h3 className="FkProducts-cardTitle">
                        <Link
                          to={`/product/${slug}`}
                          title={title}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {title}
                        </Link>
                      </h3>

                      <div className="FkProducts-ratingRow">
                        <div className="FkProducts-stars">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              size={12}
                              fill={
                                hasReviews && s <= Math.round(realRating)
                                  ? "#d49a2a"
                                  : "#e2e8f0"
                              }
                              color={
                                hasReviews && s <= Math.round(realRating)
                                  ? "#d49a2a"
                                  : "#cbd5e1"
                              }
                            />
                          ))}
                        </div>
                        <span className="FkProducts-ratingNum">
                          {hasReviews ? realRating.toFixed(1) : "0.0"}
                        </span>
                        <span className="FkProducts-reviewCount">
                          ({realReviews})
                        </span>
                      </div>

                      <div className="FkProducts-cardFooter">
                        <div className="FkProducts-priceArea">
                          <div className="FkProducts-prices">
                            <span className="FkProducts-currentPrice">
                              {formatPrice(salesPrice)}
                            </span>
                            {discount > 0 && regularPrice > salesPrice && (
                              <del className="FkProducts-oldPrice">
                                {formatPrice(regularPrice)}
                              </del>
                            )}
                          </div>
                          <span className="FkProducts-taxTag">
                            {taxPricing.hasTax
                              ? `Final • ${taxPricing.taxMention}`
                              : "Final Price"}
                          </span>
                          {taxPricing.hasTax && (
                            <div className="FkProducts-taxBreakdownRow">
                              <span>Base {formatPrice(basePrice)}</span>
                              {taxPricing.gstRate > 0 && (
                                <span>
                                  + GST {taxPricing.gstRate}% (
                                  {formatPrice(taxPricing.gstAmount)})
                                </span>
                              )}
                              {taxPricing.igstRate > 0 && (
                                <span>
                                  + IGST {taxPricing.igstRate}% (
                                  {formatPrice(taxPricing.igstAmount)})
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {cartQty > 0 ? (
                          <div
                            className="FkProducts-qtyControl"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            <button
                              type="button"
                              className="FkProducts-qtyBtn"
                              onClick={(e) => handleUpdateQuantity(id, -1, e)}
                              aria-label="Decrease quantity"
                            >
                              <Minus size={13} strokeWidth={2.5} />
                            </button>
                            <span className="FkProducts-qtyCount">{cartQty}</span>
                            <button
                              type="button"
                              className="FkProducts-qtyBtn"
                              onClick={(e) => handleUpdateQuantity(id, 1, e)}
                              aria-label="Increase quantity"
                            >
                              <Plus size={13} strokeWidth={2.5} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="FkProducts-addBtn"
                            onClick={(e) => handleAddToCart(product, e)}
                          >
                            <ShoppingCart size={15} />
                            <span>Add</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default MainProduct;