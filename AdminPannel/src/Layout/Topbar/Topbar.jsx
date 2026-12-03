import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Menu,
  ChevronDown,
  Bell,
  Search,
  User,
  LogOut,
  Shield,
  X,
  Package,
  AlertTriangle,
  MessageSquare,
  Star,
} from 'lucide-react';
import './Topbar.css';
import {
  AVATAR_PLACEHOLDER,
  DASHBOARD_SYNC_EVENT,
  DASHBOARD_SYNC_STORAGE_KEY,
  resolveImageUrl,
} from '../../utils/helpers';

const API_URL = import.meta.env.VITE_API_URL;
const AUTH_KEY = 'isAdminAuthenticated';

const ADMIN_ROUTES = [
  { label: 'Dashboard Overview', path: '/' },
  { label: 'Manage Products', path: '/products' },
  { label: 'Add Product', path: '/products/add' },
  { label: 'Product Orders', path: '/product-orders' },
  { label: 'Machinery & Equipment', path: '/machinery-equipment' },
  { label: 'Add Machinery', path: '/machinery-equipment/add' },
  { label: 'Machinery Enquiries & Orders', path: '/machinery-orders' },
  { label: 'Registered Users & Payment Alerts', path: '/users' },
  { label: 'Customer Enquiries', path: '/enquiry' },
  { label: 'Review Moderation', path: '/review' },
  { label: 'Categories', path: '/category' },
  { label: 'Blog Posts', path: '/blog' },
  { label: 'Team Members', path: '/team' },
];

const Topbar = ({ toggleSidebar }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const navigate = useNavigate();

  const [currentProfile, setCurrentProfile] = useState({
    name: '',
    email: '',
    role: '',
    avatar: '',
  });
  const [notifications, setNotifications] = useState([]);

  const dropdownRef = useRef(null);
  const searchRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  const loadTopbarData = useCallback(async () => {
    try {
      const [credRes, profileRes, ordersRes, enqRes, usersRes, revRes] = await Promise.allSettled([
        fetch(`${API_URL}/auth/admin-credentials`, { cache: 'no-store' }),
        fetch(`${API_URL}/profiles`, { cache: 'no-store' }),
        fetch(`${API_URL}/orders?limit=60`, { cache: 'no-store' }),
        fetch(`${API_URL}/enquiries`, { cache: 'no-store' }),
        fetch(`${API_URL}/auth/users`, { cache: 'no-store' }),
        fetch(`${API_URL}/reviews`, { cache: 'no-store' }),
      ]);

      // Resolve admin identity strictly from backend responses
      let adminMeta = { name: 'Administrator', email: '', role: 'Admin', avatar: '' };
      if (credRes.status === 'fulfilled' && credRes.value.ok) {
        const cj = await credRes.value.json().catch(() => null);
        if (cj?.success && cj.data) {
          adminMeta = {
            name: cj.data.username || adminMeta.name,
            email: cj.data.email || '',
            role: cj.data.role || 'Admin',
            avatar: '',
          };
        }
      }
      if (profileRes.status === 'fulfilled' && profileRes.value.ok) {
        const pj = await profileRes.value.json().catch(() => null);
        if (pj?.success && Array.isArray(pj.data) && pj.data[0]) {
          adminMeta = {
            name: pj.data[0].name || adminMeta.name,
            email: pj.data[0].email || adminMeta.email,
            role: pj.data[0].travelerType || adminMeta.role,
            avatar: pj.data[0].avatar || '',
          };
        }
      }
      setCurrentProfile(adminMeta);

      // Build real actionable notifications from live collections
      const liveNotes = [];

      if (ordersRes.status === 'fulfilled' && ordersRes.value.ok) {
        const oj = await ordersRes.value.json().catch(() => null);
        const list = Array.isArray(oj?.data) ? oj.data : [];
        const pendingDispatch = list.filter(
          (o) => o.paymentStatus === 'paid' && ['Processing', 'Confirmed', 'Order Placed'].includes(o.orderStatus)
        );
        if (pendingDispatch.length > 0) {
          liveNotes.push({
            id: 'dispatch',
            type: 'order',
            title: `${pendingDispatch.length} paid order(s) awaiting dispatch`,
            meta: `Latest: #${pendingDispatch[0].orderId}`,
            path: '/product-orders',
          });
        }
      }

      if (usersRes.status === 'fulfilled' && usersRes.value.ok) {
        const uj = await usersRes.value.json().catch(() => null);
        const users = Array.isArray(uj?.data) ? uj.data : [];
        const unpaidTotal = users.reduce(
          (sum, u) => sum + (Array.isArray(u.unpaidOrders) ? u.unpaidOrders.length : 0),
          0
        );
        if (unpaidTotal > 0) {
          liveNotes.push({
            id: 'unpaid',
            type: 'payment',
            title: `${unpaidTotal} failed or incomplete checkout payment(s)`,
            meta: 'Review customer payment details & follow up',
            path: '/users',
          });
        }
      }

      if (enqRes.status === 'fulfilled' && enqRes.value.ok) {
        const ej = await enqRes.value.json().catch(() => null);
        const enqs = Array.isArray(ej?.data) ? ej.data : [];
        const newEnqs = enqs.filter((e) => (e.status || 'New') === 'New');
        if (newEnqs.length > 0) {
          liveNotes.push({
            id: 'enquiries',
            type: 'enquiry',
            title: `${newEnqs.length} new customer enquiry/enquiries`,
            meta: newEnqs[0].productOrEquipment || newEnqs[0].name,
            path: '/enquiry',
          });
        }
      }

      if (revRes.status === 'fulfilled' && revRes.value.ok) {
        const rj = await revRes.value.json().catch(() => null);
        const revs = Array.isArray(rj?.data) ? rj.data : [];
        const pendingRevs = revs.filter((r) => r.status === 'Pending');
        if (pendingRevs.length > 0) {
          liveNotes.push({
            id: 'reviews',
            type: 'review',
            title: `${pendingRevs.length} customer review(s) pending moderation`,
            meta: pendingRevs[0].productOrItem || 'Storefront Review',
            path: '/review',
          });
        }
      }

      setNotifications(liveNotes);
    } catch (err) {
      console.warn('Topbar live sync error:', err);
    }
  }, []);

  useEffect(() => {
    loadTopbarData();

    const handleSync = () => loadTopbarData();
    const handleStorage = (e) => {
      if (e.key === DASHBOARD_SYNC_STORAGE_KEY) loadTopbarData();
    };
    const handleProfileUpdate = (e) => {
      if (e.detail) {
        setCurrentProfile((prev) => ({
          ...prev,
          name: e.detail.name || prev.name,
          email: e.detail.email || prev.email,
          role: e.detail.travelerType || prev.role,
          avatar: e.detail.avatar || prev.avatar,
        }));
      }
    };

    window.addEventListener(DASHBOARD_SYNC_EVENT, handleSync);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('profileUpdated', handleProfileUpdate);
    const interval = setInterval(loadTopbarData, 20000);

    return () => {
      window.removeEventListener(DASHBOARD_SYNC_EVENT, handleSync);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      clearInterval(interval);
    };
  }, [loadTopbarData]);

  const closeAllMenus = () => {
    setDropdownOpen(false);
    setNotificationsOpen(false);
    setSearchFocused(false);
  };

  const handleLogout = () => {
    closeAllMenus();
    sessionStorage.removeItem(AUTH_KEY);
    localStorage.removeItem(AUTH_KEY);
    navigate('/login', { replace: true });
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
        setNotificationsOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === '/') {
        event.preventDefault();
        const input = searchRef.current?.querySelector('input');
        input?.focus();
      }
      if (event.key === 'Escape') {
        closeAllMenus();
        setMobileSearchOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen && mobileSearchInputRef.current) {
      mobileSearchInputRef.current.focus();
    }
  }, [mobileSearchOpen]);

  const openMenu = (setter) => {
    setDropdownOpen(false);
    setNotificationsOpen(false);
    setter(true);
  };

  const matchingRoutes = searchTerm.trim()
    ? ADMIN_ROUTES.filter((r) =>
        r.label.toLowerCase().includes(searchTerm.trim().toLowerCase())
      )
    : [];

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter' && matchingRoutes.length > 0) {
      navigate(matchingRoutes[0].path);
      setSearchTerm('');
      setSearchFocused(false);
      setMobileSearchOpen(false);
    }
  };

  const renderNoteIcon = (type) => {
    if (type === 'payment') return <AlertTriangle size={14} color="#dc2626" />;
    if (type === 'order') return <Package size={14} color="#27834a" />;
    if (type === 'review') return <Star size={14} color="#d97706" />;
    return <MessageSquare size={14} color="#2563eb" />;
  };

  return (
    <>
      <header className="Topbar">
        <div className={`Topbar-inner ${mobileSearchOpen ? 'is-hidden' : ''}`}>
          <div className="Topbar-left">
            <button
              className="Topbar-toggle-btn"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
            >
              <Menu size={20} />
            </button>

            <div className="Topbar-search-box" ref={searchRef} style={{ position: 'relative' }}>
              <Search size={16} className="Topbar-search-icon" />
              <input
                type="text"
                placeholder="Jump to page (e.g. products, orders, users)..."
                className="Topbar-search-input"
                aria-label="Quick navigation search"
                value={searchTerm}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={handleSearchKeyDown}
              />
              <kbd className="Topbar-search-shortcut">Ctrl /</kbd>

              {searchFocused && matchingRoutes.length > 0 && (
                <div
                  className="Topbar-dropdown"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    right: 0,
                    zIndex: 1200,
                    padding: '6px',
                  }}
                >
                  {matchingRoutes.slice(0, 6).map((route) => (
                    <button
                      key={route.path}
                      type="button"
                      className="Topbar-dropdown-item"
                      style={{
                        width: '100%',
                        border: 0,
                        background: 'transparent',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        navigate(route.path);
                        setSearchTerm('');
                        setSearchFocused(false);
                      }}
                    >
                      <span>{route.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="Topbar-right" ref={dropdownRef}>
            <button
              className="Topbar-action-btn Topbar-mobile-search-btn"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Open search"
            >
              <Search size={18} />
            </button>

            {/* Live Actionable Notifications */}
            <div className="Topbar-action-wrapper">
              <button
                className={`Topbar-action-btn ${notificationsOpen ? 'active' : ''}`}
                onClick={() =>
                  notificationsOpen ? closeAllMenus() : openMenu(setNotificationsOpen)
                }
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell size={18} />
                {notifications.length > 0 && (
                  <span className="Topbar-badge">{notifications.length}</span>
                )}
              </button>

              {notificationsOpen && (
                <div className="Topbar-dropdown Topbar-notifications-dropdown">
                  <div className="Topbar-dropdown-header">
                    <span className="Topbar-dropdown-title">Live Alerts</span>
                    <span className="Topbar-dropdown-badge">
                      {notifications.length} Active
                    </span>
                  </div>
                  <div className="Topbar-notification-list">
                    {notifications.length > 0 ? (
                      notifications.map((note) => (
                        <button
                          key={note.id}
                          type="button"
                          className="Topbar-notification-item"
                          style={{
                            width: '100%',
                            border: 0,
                            background: 'transparent',
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                          onClick={() => {
                            closeAllMenus();
                            navigate(note.path);
                          }}
                        >
                          <div style={{ marginTop: 2 }}>{renderNoteIcon(note.type)}</div>
                          <div>
                            <p className="Topbar-notification-text">{note.title}</p>
                            <span className="Topbar-notification-time">{note.meta}</span>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div style={{ padding: '14px', fontSize: '12.5px', color: '#64748b' }}>
                        No pending orders, payment alerts, or new enquiries.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Menu */}
            <div
              className={`Topbar-user ${dropdownOpen ? 'active' : ''}`}
              onClick={() => (dropdownOpen ? closeAllMenus() : openMenu(setDropdownOpen))}
              role="button"
              tabIndex={0}
              aria-haspopup="true"
              aria-expanded={dropdownOpen}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  dropdownOpen ? closeAllMenus() : openMenu(setDropdownOpen);
                }
              }}
            >
              <div className="Topbar-avatar-wrapper">
                <img
                  src={resolveImageUrl(currentProfile.avatar, AVATAR_PLACEHOLDER)}
                  alt={`${currentProfile.name || 'Admin'} avatar`}
                  className="Topbar-avatar"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = AVATAR_PLACEHOLDER;
                  }}
                />
                <span className="Topbar-status-indicator" />
              </div>

              <div className="Topbar-user-info">
                <span className="Topbar-username">{currentProfile.name || 'Admin'}</span>
                <span className="Topbar-role">{currentProfile.role || 'Admin'}</span>
              </div>

              <ChevronDown size={15} className={`Topbar-chevron ${dropdownOpen ? 'open' : ''}`} />

              {dropdownOpen && (
                <div
                  className="Topbar-dropdown Topbar-user-dropdown"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="Topbar-user-card">
                    <p className="Topbar-card-name">{currentProfile.name || 'Admin'}</p>
                    {currentProfile.email && (
                      <p className="Topbar-card-email">{currentProfile.email}</p>
                    )}
                  </div>

                  <div className="Topbar-dropdown-divider" />

                  <Link
                    to="/"
                    className="Topbar-dropdown-item"
                    onClick={closeAllMenus}
                  >
                    <User size={16} /> Command Dashboard
                  </Link>

                  <Link
                    to="/users"
                    className="Topbar-dropdown-item"
                    onClick={closeAllMenus}
                  >
                    <Shield size={16} /> Customer Accounts
                  </Link>

                  <div className="Topbar-dropdown-divider" />

                  <button
                    type="button"
                    className="Topbar-dropdown-item logout"
                    onClick={handleLogout}
                    style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
                  >
                    <LogOut size={16} /> Log Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile search overlay */}
        {mobileSearchOpen && (
          <div className="Topbar-mobile-search-overlay">
            <Search size={16} className="Topbar-search-icon" />
            <input
              ref={mobileSearchInputRef}
              type="text"
              placeholder="Jump to page..."
              className="Topbar-mobile-search-input"
              aria-label="Search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
            <button
              className="Topbar-mobile-search-close"
              onClick={() => {
                setMobileSearchOpen(false);
                setSearchTerm('');
              }}
              aria-label="Close search"
            >
              <X size={18} />
            </button>
          </div>
        )}
      </header>

      <div className="Topbar-spacer" aria-hidden="true" />
    </>
  );
};

export default Topbar;
