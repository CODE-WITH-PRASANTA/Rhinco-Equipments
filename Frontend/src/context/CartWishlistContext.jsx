import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { cachedFetchJson } from "../utils/apiCache";
import { stripHtmlToText } from "../utils/helpers";

const API_URL = import.meta.env.VITE_API_URL;
const CART_SYNC_URL = `${API_URL}/cart`;
const PRODUCTS_SUMMARY_URL = `${API_URL}/products?summary=true`;

// -------------------------------------------------------------
// HELPERS: Product ID, Scoped Storage & Catalog Normalization
// -------------------------------------------------------------
export const getProductId = (item) => {
  if (!item) return "";
  return String(item._id || item.id || item.productId || "");
};

const getActiveUser = () => {
  try {
    const raw = localStorage.getItem("rhinco_user");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (parsed._id || parsed.id || parsed.email)) {
      return parsed;
    }
  } catch {
    // Ignore malformed user storage cleanly
  }
  return null;
};

const getScopeKey = (user) => {
  if (!user) return "guest";
  const uid = String(user._id || user.id || "").trim();
  if (uid) return `user:${uid}`;
  const email = String(user.email || "").trim().toLowerCase();
  if (email) return `email:${email}`;
  return "guest";
};

const getStorageKey = (kind, scopeKey) => `rhinco_${kind}_items:${scopeKey}`;

const readScopedItems = (kind, scopeKey) => {
  try {
    const raw = localStorage.getItem(getStorageKey(kind, scopeKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeScopedItems = (kind, scopeKey, items) => {
  try {
    localStorage.setItem(getStorageKey(kind, scopeKey), JSON.stringify(items));
  } catch {
    // Ignore quota / private browsing errors cleanly
  }
};

const removeScopedItems = (kind, scopeKey) => {
  try {
    localStorage.removeItem(getStorageKey(kind, scopeKey));
  } catch {
    // Ignore cleanly
  }
};

const buildCartItemFromProduct = (product, quantity = 1) => {
  const pId = getProductId(product);
  const effectivePrice = Number(product.basePrice ?? product.finalPrice ?? product.price ?? 0);
  const originalPrice = Number(
    product.oldPrice ?? product.regularPrice ?? product.mrp ?? product.price ?? effectivePrice
  );
  const primaryImage =
    product.image ||
    (Array.isArray(product.images) && product.images[0]) ||
    product.featuredImage?.data ||
    product.featuredImage ||
    "";
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));

  return {
    productId: pId,
    id: pId,
    _id: pId,
    name: product.name || product.title || product.modelName || "Product",
    price: effectivePrice,
    originalPrice,
    image: primaryImage,
    category: product.category || "General",
    description: stripHtmlToText(product.description || ""),
    stockQuantity: product.stockQuantity ?? 10,
    gst: Number(product.gst || 0),
    igst: Number(product.igst || 0),
    quantity: qty,
  };
};

const buildWishlistItemFromProduct = (product) => {
  const pId = getProductId(product);
  const effectivePrice = Number(product.basePrice ?? product.finalPrice ?? product.price ?? 0);
  const originalPrice = Number(
    product.oldPrice ?? product.regularPrice ?? product.mrp ?? product.price ?? effectivePrice
  );
  const primaryImage =
    product.image ||
    (Array.isArray(product.images) && product.images[0]) ||
    product.featuredImage?.data ||
    product.featuredImage ||
    "";

  return {
    productId: pId,
    id: pId,
    _id: pId,
    name: product.name || product.title || product.modelName || "Product",
    price: effectivePrice,
    oldPrice: originalPrice,
    image: primaryImage,
    category: product.category || "General",
    description: stripHtmlToText(product.description || ""),
    stockQuantity: product.stockQuantity ?? 10,
    inStock: product.stockQuantity === undefined || Number(product.stockQuantity) > 0,
    gst: Number(product.gst || 0),
    igst: Number(product.igst || 0),
  };
};

const buildUserQueryParams = (user) => {
  const params = new URLSearchParams();
  const uid = String(user?._id || user?.id || "").trim();
  const email = String(user?.email || "").trim().toLowerCase();
  if (uid) params.set("userId", uid);
  if (email) params.set("email", email);
  return params.toString();
};

const applyLiveCatalogToItems = (items = [], catalogList = [], isWishlist = false) => {
  if (!Array.isArray(items) || items.length === 0 || !Array.isArray(catalogList) || catalogList.length === 0) {
    return items;
  }
  const byId = new Map(catalogList.map((p) => [getProductId(p), p]));
  return items.map((item) => {
    const live = byId.get(getProductId(item));
    if (!live) return item;
    const base = Number(live.basePrice ?? live.finalPrice ?? live.price ?? item.price ?? 0);
    const regular = Math.max(base, Number(live.regularPrice ?? live.oldPrice ?? live.price ?? base));
    const stock = Math.max(0, Number(live.stockQuantity ?? item.stockQuantity ?? 0));
    const image =
      live.image ||
      (Array.isArray(live.images) && live.images[0]) ||
      item.image;

    if (isWishlist) {
      return {
        ...item,
        name: live.title || live.name || item.name,
        price: base,
        oldPrice: regular,
        image,
        category: live.category || item.category,
        stockQuantity: stock,
        inStock: stock > 0,
        gst: Number(live.gst ?? item.gst ?? 0),
        igst: Number(live.igst ?? item.igst ?? 0),
      };
    }

    return {
      ...item,
      name: live.title || live.name || item.name,
      price: base,
      originalPrice: regular,
      image,
      category: live.category || item.category,
      stockQuantity: stock,
      gst: Number(live.gst ?? item.gst ?? 0),
      igst: Number(live.igst ?? item.igst ?? 0),
    };
  });
};

// -------------------------------------------------------------
// CONTEXTS
// -------------------------------------------------------------
const CartContext = createContext(null);
const WishlistContext = createContext(null);

// -------------------------------------------------------------
// CART PROVIDER (Scoped Local Persistence + MongoDB Account Sync)
// -------------------------------------------------------------
export const CartProvider = ({ children }) => {
  const initialUser = getActiveUser();
  const initialScope = getScopeKey(initialUser);

  const [cartItems, setCartItems] = useState(() =>
    readScopedItems("cart", initialScope)
  );

  const userRef = useRef(initialUser);
  const scopeRef = useRef(initialScope);
  const mutatedRef = useRef(false);
  const syncSeqRef = useRef(0);

  const pushCartToServer = useCallback(async (items, user, seq) => {
    if (!user || !API_URL) return;
    const scope = getScopeKey(user);
    try {
      const res = await fetch(CART_SYNC_URL, {
        method: "PUT",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user._id || user.id || "",
          email: user.email || "",
          cartItems: items,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data?.cartItems)) {
        try {
          localStorage.removeItem(`rhinco_cart_dirty:${scope}`);
        } catch {}
        if (seq === syncSeqRef.current) {
          writeScopedItems("cart", scope, json.data.cartItems);
          setCartItems(json.data.cartItems);
        }
      }
    } catch {
      // Retain local persistence & dirty flag cleanly when offline or interrupted
    }
  }, []);

  const commitCartUpdate = useCallback(
    (updaterFn) => {
      mutatedRef.current = true;
      const seq = ++syncSeqRef.current;
      const activeUser = userRef.current;
      const activeScope = scopeRef.current;

      setCartItems((prevItems) => {
        const updated = updaterFn(prevItems);
        writeScopedItems("cart", activeScope, updated);
        if (activeUser) {
          try {
            localStorage.setItem(`rhinco_cart_dirty:${activeScope}`, String(Date.now()));
          } catch {}
        }
        try {
          window.dispatchEvent(
            new CustomEvent("rhinco_cart_updated", { detail: updated })
          );
        } catch {
          // Ignore cleanly
        }
        if (activeUser) {
          pushCartToServer(updated, activeUser, seq);
        }
        return updated;
      });
    },
    [pushCartToServer]
  );

  // Hydrate live pricing/stock & server-saved items on mount
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const hydrateOnMount = async () => {
      const user = userRef.current;
      const scope = scopeRef.current;

      if (user && API_URL) {
        try {
          const isDirty = Boolean(localStorage.getItem(`rhinco_cart_dirty:${scope}`));
          const localItems = readScopedItems("cart", scope);
          if (isDirty) {
            await pushCartToServer(localItems, user, ++syncSeqRef.current);
            return;
          }

          const qs = buildUserQueryParams(user);
          const res = await fetch(`${CART_SYNC_URL}?${qs}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          const json = await res.json().catch(() => null);
          if (active && res.ok && json?.success && Array.isArray(json.data?.cartItems)) {
            if (!mutatedRef.current) {
              const serverItems = json.data.cartItems;
              // If user saved items locally while offline and server was empty, push them up
              if (serverItems.length === 0 && localItems.length > 0) {
                pushCartToServer(localItems, user, ++syncSeqRef.current);
              } else {
                writeScopedItems("cart", scope, serverItems);
                setCartItems(serverItems);
              }
            }
            return;
          }
        } catch {
          // Fallback cleanly to live catalog refresh for local items
        }
      }

      // Guest or server fallback: revalidate local cart items against live catalog prices/tax/stock
      if (API_URL) {
        try {
          const catalogData = await cachedFetchJson(PRODUCTS_SUMMARY_URL);
          const list = Array.isArray(catalogData?.data) ? catalogData.data : [];
          if (active && list.length > 0) {
            setCartItems((prev) => {
              const refreshed = applyLiveCatalogToItems(prev, list, false);
              writeScopedItems("cart", scope, refreshed);
              return refreshed;
            });
          }
        } catch {
          // Keep existing local cart intact if network unavailable
        }
      }
    };

    hydrateOnMount();
    return () => {
      active = false;
      controller.abort();
    };
  }, [pushCartToServer]);

  // Handle Sign In (merge guest cart cleanly) / Sign Out (isolate user scope) & multi-tab storage sync
  useEffect(() => {
    const handleAuthChange = async (e) => {
      const nextUser = e?.detail !== undefined ? e.detail : getActiveUser();
      const validUser =
        nextUser && (nextUser._id || nextUser.id || nextUser.email) ? nextUser : null;
      const nextScope = getScopeKey(validUser);
      const prevScope = scopeRef.current;

      if (prevScope === nextScope) return;

      const guestCart = prevScope === "guest" ? readScopedItems("cart", "guest") : [];

      userRef.current = validUser;
      scopeRef.current = nextScope;
      mutatedRef.current = false;
      const seq = ++syncSeqRef.current;

      if (!validUser) {
        // Signed out: switch cleanly to guest scope
        setCartItems(readScopedItems("cart", "guest"));
        return;
      }

      // Logged in: show scoped local cache immediately while merging/fetching from MongoDB
      const cachedUserItems = readScopedItems("cart", nextScope);
      if (guestCart.length > 0) {
        const mergedMap = new Map(cachedUserItems.map((i) => [getProductId(i), { ...i }]));
        guestCart.forEach((g) => {
          const gid = getProductId(g);
          if (!mergedMap.has(gid)) mergedMap.set(gid, { ...g });
        });
        setCartItems([...mergedMap.values()]);
      } else {
        setCartItems(cachedUserItems);
      }

      if (!API_URL) return;
      try {
        if (guestCart.length > 0) {
          const res = await fetch(CART_SYNC_URL, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userId: validUser._id || validUser.id || "",
              email: validUser.email || "",
              mergeGuestCart: guestCart,
            }),
          });
          const json = await res.json().catch(() => null);
          if (res.ok && json?.success && Array.isArray(json.data?.cartItems)) {
            removeScopedItems("cart", "guest");
            if (seq === syncSeqRef.current) {
              writeScopedItems("cart", nextScope, json.data.cartItems);
              setCartItems(json.data.cartItems);
            }
          }
        } else {
          const qs = buildUserQueryParams(validUser);
          const res = await fetch(`${CART_SYNC_URL}?${qs}`, { cache: "no-store" });
          const json = await res.json().catch(() => null);
          if (
            res.ok &&
            json?.success &&
            Array.isArray(json.data?.cartItems) &&
            seq === syncSeqRef.current
          ) {
            writeScopedItems("cart", nextScope, json.data.cartItems);
            setCartItems(json.data.cartItems);
          }
        }
      } catch {
        // Keep local merged items safely
      }
    };

    const handleStorage = (e) => {
      const currentKey = getStorageKey("cart", scopeRef.current);
      if (e.key === currentKey) {
        setCartItems(readScopedItems("cart", scopeRef.current));
      } else if (e.key === "rhinco_user") {
        handleAuthChange({ detail: getActiveUser() });
      }
    };

    window.addEventListener("rhinco_auth_updated", handleAuthChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("rhinco_auth_updated", handleAuthChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  // Check if an item is already in cart
  const isInCart = useCallback(
    (productId) => {
      const pId = String(productId || "");
      if (!pId) return false;
      return cartItems.some((item) => getProductId(item) === pId);
    },
    [cartItems]
  );

  // Get quantity of a specific item in cart
  const getCartItemQuantity = useCallback(
    (productId) => {
      const pId = String(productId || "");
      if (!pId) return 0;
      const found = cartItems.find((item) => getProductId(item) === pId);
      return found ? Number(found.quantity) || 1 : 0;
    },
    [cartItems]
  );

  // Add product to cart
  const addToCart = useCallback(
    (product, quantity = 1) => {
      if (!product) return;
      const pId = getProductId(product);
      if (!pId) return;

      const qtyToAdd = Math.max(1, Math.floor(Number(quantity) || 1));

      commitCartUpdate((prevItems) => {
        const existingIndex = prevItems.findIndex((item) => getProductId(item) === pId);
        if (existingIndex > -1) {
          return prevItems.map((item, idx) =>
            idx === existingIndex
              ? { ...item, quantity: (Number(item.quantity) || 1) + qtyToAdd }
              : item
          );
        }
        return [...prevItems, buildCartItemFromProduct(product, qtyToAdd)];
      });
    },
    [commitCartUpdate]
  );

  // Update item quantity by delta (+1, -1, etc.)
  const updateCartQuantity = useCallback(
    (productId, delta) => {
      const pId = String(productId || "");
      if (!pId) return;

      commitCartUpdate((prevItems) => {
        const existing = prevItems.find((item) => getProductId(item) === pId);
        if (!existing) return prevItems;

        const newQty = (Number(existing.quantity) || 1) + Number(delta);
        if (newQty <= 0) {
          return prevItems.filter((item) => getProductId(item) !== pId);
        }
        return prevItems.map((item) =>
          getProductId(item) === pId ? { ...item, quantity: newQty } : item
        );
      });
    },
    [commitCartUpdate]
  );

  // Directly set item quantity
  const setCartQuantity = useCallback(
    (productId, newQty) => {
      const pId = String(productId || "");
      if (!pId) return;

      const qty = Math.floor(Number(newQty) || 0);
      commitCartUpdate((prevItems) => {
        if (qty <= 0) {
          return prevItems.filter((item) => getProductId(item) !== pId);
        }
        return prevItems.map((item) =>
          getProductId(item) === pId ? { ...item, quantity: qty } : item
        );
      });
    },
    [commitCartUpdate]
  );

  // Remove single item from cart
  const removeFromCart = useCallback(
    (productId) => {
      const pId = String(productId || "");
      if (!pId) return;

      commitCartUpdate((prevItems) =>
        prevItems.filter((item) => getProductId(item) !== pId)
      );
    },
    [commitCartUpdate]
  );

  // Remove multiple items from cart
  const removeMultipleFromCart = useCallback(
    (productIds) => {
      if (!Array.isArray(productIds) || productIds.length === 0) return;
      const idSet = new Set(productIds.map((id) => String(id)));

      commitCartUpdate((prevItems) =>
        prevItems.filter((item) => !idSet.has(String(getProductId(item))))
      );
    },
    [commitCartUpdate]
  );

  // Clear entire cart
  const clearCart = useCallback(() => {
    commitCartUpdate(() => []);
  }, [commitCartUpdate]);

  // Total quantity count across all items in cart
  const cartCount = useMemo(() => {
    return cartItems.reduce((acc, item) => acc + (Number(item.quantity) || 1), 0);
  }, [cartItems]);

  // Total cart monetary value
  const cartTotal = useMemo(() => {
    return cartItems.reduce(
      (acc, item) => acc + (Number(item.price) || 0) * (Number(item.quantity) || 1),
      0
    );
  }, [cartItems]);

  const value = useMemo(
    () => ({
      cartItems,
      cartCount,
      cartTotal,
      addToCart,
      updateCartQuantity,
      setCartQuantity,
      removeFromCart,
      removeMultipleFromCart,
      clearCart,
      isInCart,
      getCartItemQuantity,
      setCartItems: (next) =>
        commitCartUpdate((prev) =>
          typeof next === "function" ? next(prev) : Array.isArray(next) ? next : prev
        ),
    }),
    [
      cartItems,
      cartCount,
      cartTotal,
      addToCart,
      updateCartQuantity,
      setCartQuantity,
      removeFromCart,
      removeMultipleFromCart,
      clearCart,
      isInCart,
      getCartItemQuantity,
      commitCartUpdate,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

// -------------------------------------------------------------
// WISHLIST PROVIDER (Scoped Local Persistence + MongoDB Account Sync)
// -------------------------------------------------------------
export const WishlistProvider = ({ children }) => {
  const initialUser = getActiveUser();
  const initialScope = getScopeKey(initialUser);

  const [wishlistItems, setWishlistItems] = useState(() =>
    readScopedItems("wishlist", initialScope)
  );

  const userRef = useRef(initialUser);
  const scopeRef = useRef(initialScope);
  const mutatedRef = useRef(false);
  const syncSeqRef = useRef(0);

  const pushWishlistToServer = useCallback(async (items, user, seq) => {
    if (!user || !API_URL) return;
    const scope = getScopeKey(user);
    try {
      const res = await fetch(CART_SYNC_URL, {
        method: "PUT",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user._id || user.id || "",
          email: user.email || "",
          wishlistItems: items,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data?.wishlistItems)) {
        try {
          localStorage.removeItem(`rhinco_wishlist_dirty:${scope}`);
        } catch {}
        if (seq === syncSeqRef.current) {
          writeScopedItems("wishlist", scope, json.data.wishlistItems);
          setWishlistItems(json.data.wishlistItems);
        }
      }
    } catch {
      // Keep local wishlist & dirty flag intact on network failures
    }
  }, []);

  const commitWishlistUpdate = useCallback(
    (updaterFn) => {
      mutatedRef.current = true;
      const seq = ++syncSeqRef.current;
      const activeUser = userRef.current;
      const activeScope = scopeRef.current;

      setWishlistItems((prevItems) => {
        const updated = updaterFn(prevItems);
        writeScopedItems("wishlist", activeScope, updated);
        if (activeUser) {
          try {
            localStorage.setItem(`rhinco_wishlist_dirty:${activeScope}`, String(Date.now()));
          } catch {}
        }
        try {
          window.dispatchEvent(
            new CustomEvent("rhinco_wishlist_updated", { detail: updated })
          );
        } catch {
          // Ignore cleanly
        }
        if (activeUser) {
          pushWishlistToServer(updated, activeUser, seq);
        }
        return updated;
      });
    },
    [pushWishlistToServer]
  );

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const hydrateOnMount = async () => {
      const user = userRef.current;
      const scope = scopeRef.current;

      if (user && API_URL) {
        try {
          const isDirty = Boolean(localStorage.getItem(`rhinco_wishlist_dirty:${scope}`));
          const localItems = readScopedItems("wishlist", scope);
          if (isDirty) {
            await pushWishlistToServer(localItems, user, ++syncSeqRef.current);
            return;
          }

          const qs = buildUserQueryParams(user);
          const res = await fetch(`${CART_SYNC_URL}?${qs}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          const json = await res.json().catch(() => null);
          if (active && res.ok && json?.success && Array.isArray(json.data?.wishlistItems)) {
            if (!mutatedRef.current) {
              const serverItems = json.data.wishlistItems;
              if (serverItems.length === 0 && localItems.length > 0) {
                pushWishlistToServer(localItems, user, ++syncSeqRef.current);
              } else {
                writeScopedItems("wishlist", scope, serverItems);
                setWishlistItems(serverItems);
              }
            }
            return;
          }
        } catch {
          // Fallback cleanly
        }
      }

      if (API_URL) {
        try {
          const catalogData = await cachedFetchJson(PRODUCTS_SUMMARY_URL);
          const list = Array.isArray(catalogData?.data) ? catalogData.data : [];
          if (active && list.length > 0) {
            setWishlistItems((prev) => {
              const refreshed = applyLiveCatalogToItems(prev, list, true);
              writeScopedItems("wishlist", scope, refreshed);
              return refreshed;
            });
          }
        } catch {
          // Keep local wishlist intact
        }
      }
    };

    hydrateOnMount();
    return () => {
      active = false;
      controller.abort();
    };
  }, [pushWishlistToServer]);

  useEffect(() => {
    const handleAuthChange = async (e) => {
      const nextUser = e?.detail !== undefined ? e.detail : getActiveUser();
      const validUser =
        nextUser && (nextUser._id || nextUser.id || nextUser.email) ? nextUser : null;
      const nextScope = getScopeKey(validUser);
      const prevScope = scopeRef.current;

      if (prevScope === nextScope) return;

      const guestWishlist = prevScope === "guest" ? readScopedItems("wishlist", "guest") : [];

      userRef.current = validUser;
      scopeRef.current = nextScope;
      mutatedRef.current = false;
      const seq = ++syncSeqRef.current;

      if (!validUser) {
        setWishlistItems(readScopedItems("wishlist", "guest"));
        return;
      }

      const cachedUserItems = readScopedItems("wishlist", nextScope);
      if (guestWishlist.length > 0) {
        const mergedMap = new Map(cachedUserItems.map((i) => [getProductId(i), { ...i }]));
        guestWishlist.forEach((g) => {
          const gid = getProductId(g);
          if (!mergedMap.has(gid)) mergedMap.set(gid, { ...g });
        });
        setWishlistItems([...mergedMap.values()]);
      } else {
        setWishlistItems(cachedUserItems);
      }

      if (!API_URL) return;
      try {
        if (guestWishlist.length > 0) {
          const res = await fetch(CART_SYNC_URL, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userId: validUser._id || validUser.id || "",
              email: validUser.email || "",
              mergeGuestWishlist: guestWishlist,
            }),
          });
          const json = await res.json().catch(() => null);
          if (res.ok && json?.success && Array.isArray(json.data?.wishlistItems)) {
            removeScopedItems("wishlist", "guest");
            if (seq === syncSeqRef.current) {
              writeScopedItems("wishlist", nextScope, json.data.wishlistItems);
              setWishlistItems(json.data.wishlistItems);
            }
          }
        } else {
          const qs = buildUserQueryParams(validUser);
          const res = await fetch(`${CART_SYNC_URL}?${qs}`, { cache: "no-store" });
          const json = await res.json().catch(() => null);
          if (
            res.ok &&
            json?.success &&
            Array.isArray(json.data?.wishlistItems) &&
            seq === syncSeqRef.current
          ) {
            writeScopedItems("wishlist", nextScope, json.data.wishlistItems);
            setWishlistItems(json.data.wishlistItems);
          }
        }
      } catch {
        // Keep local merged items safely
      }
    };

    const handleStorage = (e) => {
      const currentKey = getStorageKey("wishlist", scopeRef.current);
      if (e.key === currentKey) {
        setWishlistItems(readScopedItems("wishlist", scopeRef.current));
      } else if (e.key === "rhinco_user") {
        handleAuthChange({ detail: getActiveUser() });
      }
    };

    window.addEventListener("rhinco_auth_updated", handleAuthChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("rhinco_auth_updated", handleAuthChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  // Check if an item is in wishlist
  const isInWishlist = useCallback(
    (productId) => {
      const pId = String(productId || "");
      if (!pId) return false;
      return wishlistItems.some((item) => getProductId(item) === pId);
    },
    [wishlistItems]
  );

  // Add product to wishlist
  const addToWishlist = useCallback(
    (product) => {
      if (!product) return;
      const pId = getProductId(product);
      if (!pId) return;

      commitWishlistUpdate((prevItems) => {
        if (prevItems.some((item) => getProductId(item) === pId)) {
          return prevItems;
        }
        return [...prevItems, buildWishlistItemFromProduct(product)];
      });
    },
    [commitWishlistUpdate]
  );

  // Remove product from wishlist
  const removeFromWishlist = useCallback(
    (productId) => {
      const pId = String(productId || "");
      if (!pId) return;

      commitWishlistUpdate((prevItems) =>
        prevItems.filter((item) => getProductId(item) !== pId)
      );
    },
    [commitWishlistUpdate]
  );

  // Toggle product in wishlist (adds if not present, removes if present)
  const toggleWishlist = useCallback(
    (product) => {
      if (!product) return false;
      const pId = getProductId(product);
      if (!pId) return false;

      let isAdded = false;
      commitWishlistUpdate((prevItems) => {
        const exists = prevItems.some((item) => getProductId(item) === pId);
        if (exists) {
          isAdded = false;
          return prevItems.filter((item) => getProductId(item) !== pId);
        }
        isAdded = true;
        return [...prevItems, buildWishlistItemFromProduct(product)];
      });

      return isAdded;
    },
    [commitWishlistUpdate]
  );

  // Clear wishlist
  const clearWishlist = useCallback(() => {
    commitWishlistUpdate(() => []);
  }, [commitWishlistUpdate]);

  // Total wishlist count
  const wishlistCount = useMemo(() => {
    return wishlistItems.length;
  }, [wishlistItems]);

  const value = useMemo(
    () => ({
      wishlistItems,
      wishlistCount,
      addToWishlist,
      removeFromWishlist,
      toggleWishlist,
      isInWishlist,
      clearWishlist,
      setWishlistItems: (next) =>
        commitWishlistUpdate((prev) =>
          typeof next === "function" ? next(prev) : Array.isArray(next) ? next : prev
        ),
    }),
    [
      wishlistItems,
      wishlistCount,
      addToWishlist,
      removeFromWishlist,
      toggleWishlist,
      isInWishlist,
      clearWishlist,
      commitWishlistUpdate,
    ]
  );

  return (
    <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
  );
};

// -------------------------------------------------------------
// COMBINED PROVIDER (CartWishlistProvider)
// -------------------------------------------------------------
export const CartWishlistProvider = ({ children }) => {
  return (
    <CartProvider>
      <WishlistProvider>{children}</WishlistProvider>
    </CartProvider>
  );
};

// -------------------------------------------------------------
// CUSTOM HOOKS
// -------------------------------------------------------------
const defaultCartContext = {
  cartItems: [],
  cartCount: 0,
  cartTotal: 0,
  addToCart: () => {},
  updateCartQuantity: () => {},
  setCartQuantity: () => {},
  removeFromCart: () => {},
  removeMultipleFromCart: () => {},
  clearCart: () => {},
  isInCart: () => false,
  getCartItemQuantity: () => 0,
  setCartItems: () => {},
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    console.warn("useCart was used outside of <CartProvider>. Empty cart context returned.");
    return defaultCartContext;
  }
  return context;
};

const defaultWishlistContext = {
  wishlistItems: [],
  wishlistCount: 0,
  addToWishlist: () => {},
  removeFromWishlist: () => {},
  toggleWishlist: () => false,
  isInWishlist: () => false,
  clearWishlist: () => {},
  setWishlistItems: () => {},
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) {
    console.warn("useWishlist was used outside of <WishlistProvider>. Empty wishlist context returned.");
    return defaultWishlistContext;
  }
  return context;
};

export default CartWishlistProvider;
