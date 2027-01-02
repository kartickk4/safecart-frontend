import { useState, useEffect, Suspense, startTransition } from 'react';
import { lazyWithRetry } from './utils/lazyWithRetry';

// ⚡ PERFORMANCE: Heavy views lazy-loaded on demand with auto-retry on fresh deployments (<350KB initial bundle)
const AuthView = lazyWithRetry(() => import('./views/AuthView'));
const DashboardView = lazyWithRetry(() => import('./views/DashboardView'));
const ShipmentsListView = lazyWithRetry(() => import('./views/ShipmentsListView'));
const CreateShipmentView = lazyWithRetry(() => import('./views/CreateShipmentView'));
const TrackingView = lazyWithRetry(() => import('./views/TrackingView'));
const DeliveryConfirmView = lazyWithRetry(() => import('./views/DeliveryConfirmView'));
const NotificationsView = lazyWithRetry(() => import('./views/NotificationsView'));
const ProfileView = lazyWithRetry(() => import('./views/ProfileView'));
const SupportView = lazyWithRetry(() => import('./views/SupportView'));
const LegalComplianceView = lazyWithRetry(() => import('./views/LegalComplianceView'));
const ReturnOrdersView = lazyWithRetry(() => import('./views/ReturnOrdersView'));
const PublicTrackingView = lazyWithRetry(() => import('./views/PublicTrackingView'));
const AIAgentView = lazyWithRetry(() => import('./views/AIAgentView'));
const PhotoReviewResponseView = lazyWithRetry(() => import('./views/PhotoReviewResponseView'));
const ConfirmPasswordChangeView = lazyWithRetry(() => import('./views/ConfirmPasswordChangeView'));
const ReferralView = lazyWithRetry(() => import('./views/ReferralView'));
const OffersView = lazyWithRetry(() => import('./views/OffersView'));
const ChannelsView = lazyWithRetry(() => import('./views/ChannelsView'));
const PublicQrConfirmView = lazyWithRetry(() => import('./views/PublicQrConfirmView'));
const AdminView = lazyWithRetry(() => import('./views/AdminView'));
const ROISavingsCalculatorView = lazyWithRetry(() => import('./views/ROISavingsCalculatorView'));
const RateCalculatorWidget = lazyWithRetry(() => import('./components/RateCalculatorWidget'));

import Sidebar from './components/Sidebar';
import Header from './components/Header';
const ShipmentDetailsModal = lazyWithRetry(() => import('./components/ShipmentDetailsModal'));

// Modals code-split on demand with auto-retry
const CreateShipmentModal = lazyWithRetry(() => import('./components/CreateShipmentModal'));
const WalletModal = lazyWithRetry(() => import('./components/WalletModal'));
const RoleSelectionModal = lazyWithRetry(() => import('./components/RoleSelectionModal'));
const WelcomeAnimationModal = lazyWithRetry(() => import('./components/WelcomeAnimationModal'));

// Sleek minimal fallback loading spinner
const ViewLoadingFallback = () => (
  <div className="flex-1 flex flex-col items-center justify-center p-12 min-h-[350px] animate-fade-in select-none">
    <div className="w-9 h-9 border-[3px] border-blue-100 border-t-[#1E56E3] rounded-full animate-spin shadow-xs" />
    <span className="text-xs font-bold text-slate-500 tracking-wide mt-3">Loading SecureKaro...</span>
  </div>
);
const AgentWidget = lazyWithRetry(() => import('./components/AgentWidget'));
import ChatwootWidget from './components/ChatwootWidget';
import SplashScreen from './components/SplashScreen';
import AdBanner from './components/AdBanner';
import BottomNav from './components/BottomNav';
import { TopProgressBar, FullScreenLoader, PullToRefresh } from './components/Loaders';
import { profileAPI, authAPI, notificationAPI, clearApiCache, rewardAPI, walletAPI, shipmentAPI } from './services/api';
import { CheckCircle2, Truck, ShoppingBag, Crown, Home, PackageSearch, ArrowLeft, ShieldAlert } from 'lucide-react';

import { TAB_ROUTES, TAB_TITLES, TAB_DESCRIPTIONS, getTabFromLocation } from './utils/routes';

const DEFAULT_META_TITLE = 'SecureKaro – Courier Aggregator in India | Compare Shipping Rates';
const DEFAULT_META_DESC = 'Send parcels and manage business shipments with SecureKaro. Compare available courier rates, book deliveries, generate shipping labels and track parcels across India.';

const INDEXABLE_PUBLIC_TABS = new Set([
  'track', 'delivery-confirm', 'support', 'legal', 'contact',
  'terms', 'privacy', 'shipping', 'refunds', 'services',
  'rate-calculator', 'roi-calculator'
]);

const PRIVATE_NOINDEX_TABS = new Set([
  'login', 'register', 'dashboard', 'shipments-list', 'create-shipment',
  'ai-agent', 'wallet', 'refer', 'offers', 'channels', 'notifications', 'profile',
  'return-orders', 'return-tracking', 'admin', 'not-found'
]);

const isUnverifiedGoogleSignupUser = (u) => {
  if (!u || typeof u !== 'object') return false;
  if (u.requiresPhoneVerification === true) return true;
  if (u.googleId && (!u.phone || u.isPhoneVerified !== true)) return true;
  return false;
};

function syncSeoMeta(tab) {
  if (typeof document === 'undefined') return;
  const rawPath = typeof window !== 'undefined'
    ? (window.location.pathname.replace(/\/+$/, '') || '/')
    : '/';
  const isHomePath = rawPath === '/';

  // Never let a logged-out redirect/fallback to 'login' overwrite the homepage canonical or metadata
  const isActualAuthPath = ['/login', '/signin', '/sign-in', '/auth', '/signup', '/register', '/create-account'].includes(rawPath);
  const effectiveRoute = isHomePath
    ? '/'
    : tab === 'not-found'
      ? rawPath
      : (tab === 'login' && !isActualAuthPath)
        ? rawPath
        : (TAB_ROUTES[tab] || rawPath);

  const canonicalUrl = `https://securekaro.in${effectiveRoute === '/' ? '/' : effectiveRoute}`;
  const title = isHomePath ? DEFAULT_META_TITLE : (TAB_TITLES[tab] || DEFAULT_META_TITLE);
  const description = isHomePath ? DEFAULT_META_DESC : (TAB_DESCRIPTIONS[tab] || DEFAULT_META_DESC);

  document.title = title;

  const setMeta = (selector, attr, key, content) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

  const robotsContent = isHomePath || INDEXABLE_PUBLIC_TABS.has(tab)
    ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    : (PRIVATE_NOINDEX_TABS.has(tab) ? 'noindex, nofollow' : 'index, follow');
  setMeta('meta[name="robots"]', 'name', 'robots', robotsContent);

  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', canonicalUrl);
}

function NotFoundScreen({ onGoHome, onTrackParcel, isAuthenticated = false }) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200/90 shadow-sm p-8 sm:p-10 text-center">
        <div className="w-16 h-16 rounded-2xl bg-blue-50 text-[#1E56E3] border border-blue-100 flex items-center justify-center mx-auto mb-5 shadow-xs">
          <ShieldAlert className="w-8 h-8" aria-hidden="true" />
        </div>
        <p className="text-xs font-black uppercase tracking-widest text-[#1E56E3] mb-2">
          Error 404
        </p>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-3">
          Page Not Found
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed mb-8">
          The page or shipment route you are looking for doesn&apos;t exist or may have been moved.
          You can return to {isAuthenticated ? 'your dashboard' : 'the home page'} or track a parcel directly.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-sm font-bold shadow-md shadow-blue-500/20 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>{isAuthenticated ? 'Go to Dashboard' : 'Go Home'}</span>
          </button>
          <button
            type="button"
            onClick={onTrackParcel}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <PackageSearch className="w-4 h-4" aria-hidden="true" />
            <span>Track Parcel</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => window.history.back()}
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1E56E3] transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Go back to previous page</span>
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem('securekaro_user');
      const parsed = cached ? JSON.parse(cached) : null;
      if (parsed && isUnverifiedGoogleSignupUser(parsed)) {
        localStorage.removeItem('securekaro_user');
        localStorage.removeItem('securekaro_token');
        return null;
      }
      const isBuyerHost = typeof window !== 'undefined' && /^buyer\./i.test(window.location.hostname || '');
      const isRootOpen = typeof window !== 'undefined' && (window.location.pathname === '' || window.location.pathname === '/');
      if (isRootOpen) {
        localStorage.setItem('securekaro_active_role', isBuyerHost ? 'Receiver' : 'Supplier');
      }
      const savedRole = isRootOpen ? (isBuyerHost ? 'Receiver' : 'Supplier') : localStorage.getItem('securekaro_active_role');
      if (parsed && savedRole && (savedRole === 'Supplier' || savedRole === 'Receiver')) {
        parsed.activeRole = savedRole;
        parsed.role = savedRole;
      }
      return parsed;
    } catch (_e) {
      return null;
    }
  });

  // If user profile is already cached in localStorage, start with loading = false so UI renders instantly!
  const [loading, setLoading] = useState(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('securekaro_token') : null;
    const cached = typeof window !== 'undefined' ? localStorage.getItem('securekaro_user') : null;
    return Boolean(token && !cached);
  });
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname;
    // Don't show splash for direct utility deep-links (public photo review, public qr confirmation, direct pay)
    if (
      path.startsWith('/photo-review') ||
      path.startsWith('/qr-confirm') ||
      path.startsWith('/pay/') ||
      path.startsWith('/terms') ||
      path.startsWith('/privacy') ||
      path.startsWith('/refund') ||
      path.startsWith('/shipping') ||
      path.startsWith('/contact') ||
      path.startsWith('/legal') ||
      path.startsWith('/pricing') ||
      path.startsWith('/support') ||
      path.startsWith('/track')
    ) {
      return false;
    }
    // Check if splash was already shown during this browser session
    // Splash screen always greets the user on first session open:
    // - Before Login page if logged out
    // - Before Dashboard if logged in
    try {
      const seen = sessionStorage.getItem('securekaro_splash_seen');
      return !seen;
    } catch (_) {
      return true;
    }
  });
  const [slowServerWarning, setSlowServerWarning] = useState(false);
  const [serverVerifiedAdmin, setServerVerifiedAdmin] = useState(false);
  const [adminCheckDone, setAdminCheckDone] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutStep, setSignOutStep] = useState('');
  const [currentTab, _setCurrentTab] = useState(() => getTabFromLocation());
  const [roleNotification, setRoleNotification] = useState(null);
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => {
      setSlowServerWarning(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    const startTimer = setTimeout(() => setIsNavigating(true), 0);
    const endTimer = setTimeout(() => setIsNavigating(false), 450);
    return () => {
      clearTimeout(startTimer);
      clearTimeout(endTimer);
    };
  }, [currentTab]);

  const handlePullRefresh = async () => {
    try {
      await refreshCounts();
      if (user) {
        await prefetchWalletInBackground(user, { immediate: true });
      }
      window.dispatchEvent(new CustomEvent('refresh-view-data'));
    } catch (_) { }
  };

  // Central navigation dispatcher that updates React state, URL path in history, and page title
  const setCurrentTab = (nextTab, options = {}) => {
    const targetTab = typeof nextTab === 'function' ? nextTab(currentTab) : nextTab;
    if (!targetTab) return;

    startTransition(() => {
      _setCurrentTab(targetTab);
    });

    if (typeof window !== 'undefined') {
      if (targetTab !== 'not-found') {
        try {
          localStorage.setItem('securekaro_last_tab', targetTab);
        } catch (_) { }
      }

      if (targetTab !== 'not-found') {
        const targetRoute = TAB_ROUTES[targetTab] || `/${targetTab}`;
        const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';

        if (options.replace) {
          window.history.replaceState({ tab: targetTab }, '', targetRoute);
        } else if (currentPath !== targetRoute) {
          window.history.pushState({ tab: targetTab }, '', targetRoute);
        }
      }

      syncSeoMeta(targetTab);
    }
  };

  // Keep document title, meta description, OG tags, and canonical link synced on tab change
  useEffect(() => {
    syncSeoMeta(currentTab);
  }, [currentTab]);

  // Synchronize initial document.title, history URL, and handle browser Back/Forward (popstate)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if token exists and determine clean initial tab
    const token = localStorage.getItem('securekaro_token');
    const isPublic = [
      'login', 'register', 'support', 'roi-calculator', 'rate-calculator', 'track', 'delivery-confirm',
      'legal', 'contact', 'terms', 'privacy', 'shipping', 'refunds', 'services', 'not-found'
    ].includes(currentTab);

    let activeTab = currentTab;
    if (!token && !isPublic) {
      activeTab = 'login';
      setTimeout(() => _setCurrentTab('login'), 0);
    }

    // Ensure the browser address bar immediately reflects the full clean route on initial load (e.g. /dashboard),
    // but never overwrite an unknown URL (404) or rewrite the public homepage (/) to /login for logged-out visitors/crawlers
    const isSpecialActionUrl = new URLSearchParams(window.location.search).get('action') === 'confirm-password-change';
    if (activeTab !== 'not-found' && !isSpecialActionUrl) {
      const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
      const targetRoute = TAB_ROUTES[activeTab] || `/${activeTab}`;
      const shouldPreserveHomepageUrl = currentPath === '/' && activeTab === 'login';
      if (!shouldPreserveHomepageUrl && (currentPath === '/' || currentPath !== targetRoute)) {
        window.history.replaceState({ tab: activeTab }, '', targetRoute);
      }
    }

    // Set initial SEO metadata based on initial route
    syncSeoMeta(activeTab);

    const handlePopState = () => {
      const tab = getTabFromLocation();
      startTransition(() => {
        _setCurrentTab(tab);
      });
      syncSeoMeta(tab);
    };

    const handleNavigateTab = (e) => {
      if (e.detail) {
        setCurrentTab(e.detail);
      }
    };

    const handleWalletUpdated = (e) => {
      if (e.detail?.walletBalance !== undefined) {
        setUser(prev => prev ? { ...prev, walletBalance: Number(e.detail.walletBalance) } : prev);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('navigate-tab', handleNavigateTab);
    window.addEventListener('securekaro_wallet_updated', handleWalletUpdated);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('navigate-tab', handleNavigateTab);
      window.removeEventListener('securekaro_wallet_updated', handleWalletUpdated);
    };
  }, []);

  // Modals & Drawers
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [repeatShipmentData, setRepeatShipmentData] = useState(null);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [isPublicTrackingActive, setIsPublicTrackingActive] = useState(false);
  const [isNewUser, setIsNewUser] = useState(false);
  const [notifCount, setNotifCount] = useState(0);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('securekaro_sidebar_collapsed') === 'true';
  });

  const handleToggleSidebar = () => {
    const next = !isSidebarCollapsed;
    setIsSidebarCollapsed(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('securekaro_sidebar_collapsed', String(next));
    }
  };


  const isBuyerPortal = typeof window !== 'undefined' && (
    window.location.hostname.toLowerCase() === 'buyer.securekaro.in' ||
    (import.meta.env.DEV && new URLSearchParams(window.location.search).get('portal') === 'buyer')
  );
  const [showBuyerAuth, setShowBuyerAuth] = useState(false);

  // Strictly separate portals:
  // - securekaro.in      -> Seller Portal ONLY (isSupplier = true)
  // - buyer.securekaro.in -> Buyer Portal ONLY  (isSupplier = false)
  const isSupplier = !isBuyerPortal;

  const refreshCounts = async () => {
    if (!localStorage.getItem('securekaro_token')) return;
    try {
      const notifRes = await notificationAPI.getUnreadCount();
      if (notifRes?.data?.count !== undefined) {
        setNotifCount(notifRes.data.count);
      }
    } catch (e) {
      console.warn('Failed to fetch counts:', e);
    }
  };

  const userId = user?._id || user?.id || null;
  const userActiveRole = user?.activeRole || user?.role || null;

  useEffect(() => {
    if (userId) {
      // Defer unread-count badge fetch slightly so it does not compete with critical auth/shipments on mount
      const timer = setTimeout(() => {
        refreshCounts();
      }, 350);
      return () => clearTimeout(timer);
    } else {
      const timer = setTimeout(() => setNotifCount(0), 0);
      return () => clearTimeout(timer);
    }
  }, [userId, userActiveRole, currentTab]);

  useEffect(() => {
    if (!user || isSupplier) return;
    if (currentTab === 'return-orders') {
      setCurrentTab('return-tracking');
    } else if (currentTab === 'dashboard' || currentTab === 'create-shipment' || currentTab === 'ai-agent' || currentTab === 'wallet' || currentTab === 'refer' || currentTab === 'offers' || currentTab === 'channels') {
      setCurrentTab('shipments-list');
    }
  }, [user, currentTab, isSupplier]);

  // Automatically prefetch wallet balance in background on load / login without saturating slow mobile connections
  const prefetchWalletInBackground = async (activeUser, { immediate = false } = {}) => {
    if (!localStorage.getItem('securekaro_token')) return;

    const runPrefetch = async () => {
      if (!localStorage.getItem('securekaro_token')) return;
      try {
        const isSupp = (activeUser?.role === 'Supplier' || activeUser?.activeRole === 'Supplier');
        // Phase 1: Critical wallet balance first
        const walletRes = await walletAPI.getBalance().catch(() => null);

        let updatedBalances = {};
        if (walletRes?.data) {
          const wData = walletRes.data;
          if (isSupp) {
            if (wData.sellerWallet?.balance !== undefined) updatedBalances.walletBalance = wData.sellerWallet.balance;
            else if (wData.walletBalance !== undefined) updatedBalances.walletBalance = wData.walletBalance;
            if (wData.totalWalletBalance !== undefined) updatedBalances.totalWalletBalance = wData.totalWalletBalance;
            if (wData.withdrawableBalance !== undefined) updatedBalances.withdrawableBalance = wData.withdrawableBalance;
            if (wData.securityReserve !== undefined) updatedBalances.securityReserve = wData.securityReserve;
            if (wData.activeShipmentsCount !== undefined) updatedBalances.activeShipmentsCount = wData.activeShipmentsCount;
            if (wData.cashbackBalance !== undefined) updatedBalances.cashbackBalance = wData.cashbackBalance;
            const dailyCashback = wData.sellerWallet?.dailyCashback || wData.dailyCashback;
            if (dailyCashback) updatedBalances.dailyCashback = dailyCashback;
          } else {
            // Buyer: strictly use buyerWallet numbers (walletBalance + cashbackBalance)
            const buyerBal = wData.buyerWallet?.withdrawableBalance !== undefined
              ? Number(wData.buyerWallet.withdrawableBalance)
              : parseFloat(((Number(wData.walletBalance) || 0) + (Number(wData.cashbackBalance) || 0)).toFixed(2));
            updatedBalances.walletBalance = wData.buyerWallet?.walletBalance !== undefined
              ? Number(wData.buyerWallet.walletBalance)
              : (Number(wData.walletBalance) || 0);
            updatedBalances.totalWalletBalance = buyerBal;
            updatedBalances.withdrawableBalance = buyerBal;
            updatedBalances.securityReserve = 0;
            updatedBalances.activeShipmentsCount = 0;
            updatedBalances.cashbackBalance = wData.buyerWallet?.cashbackBalance !== undefined
              ? Number(wData.buyerWallet.cashbackBalance)
              : (Number(wData.cashbackBalance) || 0);
          }
        }

        // Phase 2: Defer non-critical background prefetches (reward wallet, wallet transactions, gateway fee status)
        // Skip duplicating dashboard shipments/gateway fetches when DashboardView is already active
        const isOnDashboard = localStorage.getItem('securekaro_last_tab') === 'dashboard';
        const [rewardRes, , shipRes, quotaRes] = await Promise.allSettled([
          rewardAPI.getRewardWallet(),
          walletAPI.getTransactions({ limit: 50 }),
          isOnDashboard ? Promise.resolve(null) : shipmentAPI.getShipments({ role: isSupp ? 'Supplier' : 'Receiver', view: 'dashboard' }),
          (isSupp && !isOnDashboard) ? shipmentAPI.getGatewayFeeStatus() : Promise.resolve(null)
        ]);

        if (shipRes.status === 'fulfilled' && Array.isArray(shipRes.value?.data)) {
          try {
            const roleKey = isSupp ? 'Supplier' : 'Receiver';
            localStorage.setItem('securekaro_dashboard_shipments_' + roleKey, JSON.stringify(shipRes.value.data));
          } catch (_) { }
        }

        if (quotaRes.status === 'fulfilled' && quotaRes.value?.data) {
          try {
            localStorage.setItem('securekaro_dashboard_gateway', JSON.stringify(quotaRes.value.data));
          } catch (_) { }
        }

        if (rewardRes.status === 'fulfilled' && rewardRes.value?.data) {
          const rData = rewardRes.value.data;
          if (rData.pendingConfirmationBalance !== undefined) {
            updatedBalances.pendingConfirmationBalance = rData.pendingConfirmationBalance;
          }
          if (isSupp && updatedBalances.totalWalletBalance === undefined && rData.totalWalletBalance !== undefined) {
            updatedBalances.totalWalletBalance = rData.totalWalletBalance;
          }
        }

        if (Object.keys(updatedBalances).length > 0) {
          setUser(prev => {
            if (!prev) return prev;
            const merged = { ...prev, ...updatedBalances };
            try {
              localStorage.setItem('securekaro_user', JSON.stringify(merged));
            } catch (_) { }
            return merged;
          });
        }
      } catch (err) {
        console.warn('Background wallet prefetch notice:', err);
      }
    };

    if (immediate) {
      return runPrefetch();
    }

    // Defer background prefetches until after critical auth/shipments load
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => {
        setTimeout(runPrefetch, 800);
      }, { timeout: 2000 });
    } else {
      setTimeout(runPrefetch, 1200);
    }
  };

  const clearAgentSessionData = () => { try { localStorage.removeItem('sk_agent_session'); sessionStorage.removeItem('sk_agent_session'); sessionStorage.removeItem('sk_agent_messages_cache'); } catch (_) { } };
  const checkAuth = async () => {
    const token = localStorage.getItem('securekaro_token');
    if (!token) {
      clearAgentSessionData();
      setLoading(false);
      setUser(null);
      localStorage.removeItem('securekaro_user');
      return;
    }

    try {
      // 8-second timeout guard to prevent freezing if Render backend is sleeping
      const [meRes, res] = await Promise.race([
        Promise.all([
          authAPI.getMe().catch((e) => {
            if (e?.response?.status === 401 || e?.response?.status === 403) throw e;
            return null;
          }),
          profileAPI.getProfile()
        ]),
        new Promise((_, reject) => setTimeout(() => reject(new Error('AUTH_TIMEOUT')), 8000))
      ]);

      const meUser = meRes?.data?.user || meRes?.data;
      const loadedUser = res.data;
      if (isUnverifiedGoogleSignupUser(meUser) || isUnverifiedGoogleSignupUser(loadedUser)) {
        try { await authAPI.logout(); } catch (_) { }
        clearAgentSessionData();
        localStorage.removeItem('securekaro_token');
        localStorage.removeItem('securekaro_user');
        clearApiCache();
        setServerVerifiedAdmin(false);
        setUser(null);
        setCurrentTab('login', { replace: true });
        return;
      }

      const isAdminFromServer = Boolean(
        loadedUser?.role === 'Admin' ||
        loadedUser?.role === 'super_admin' ||
        loadedUser?.isAdmin === true ||
        loadedUser?.adminRole
      );
      const savedRole = localStorage.getItem('securekaro_active_role');
      if (savedRole && (savedRole === 'Supplier' || savedRole === 'Receiver')) {
        loadedUser.activeRole = savedRole;
      }
      setUser(loadedUser);
      setServerVerifiedAdmin(isAdminFromServer);
      localStorage.setItem('securekaro_user', JSON.stringify(loadedUser));
      prefetchWalletInBackground(loadedUser);
    } catch (err) {
      console.warn('Backend profile API check notice:', err.message);
      setServerVerifiedAdmin(false);
      // Only clear credentials if explicitly rejected as 401/403 Unauthorized
      if (err.response?.status === 401 || err.response?.status === 403) {
        if (err.response?.data?.requiresPhoneVerification) {
          authAPI.logout().catch(() => { });
        }
        clearAgentSessionData();
        localStorage.removeItem('securekaro_token');
        localStorage.removeItem('securekaro_user');
        clearApiCache();
        setUser(null);
        setCurrentTab('login', { replace: true });
      }
      // If network timeout or cold start, keep the cached user so dashboard stays functional
    } finally {
      setAdminCheckDone(true);
      setLoading(false);
    }
  };

  useEffect(() => {
    // Silent backend pre-warming ping on initial mount only when logged out (logged-in users already hit /profile immediately)
    if (typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && !localStorage.getItem('securekaro_token')) {
      fetch('https://safecart-backend-1.onrender.com/health', { mode: 'no-cors', cache: 'no-store' }).catch(() => { });
    }
    const timer = setTimeout(() => {
      checkAuth();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let lastSyncAt = 0;
    const syncProfileOnFocus = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!localStorage.getItem('securekaro_token')) return;
      const now = Date.now();
      if (now - lastSyncAt < 10000) return;
      lastSyncAt = now;
      try {
        clearApiCache('/profile');
        const res = await profileAPI.getProfile({ noCache: true });
        if (!res?.data) return;
        const savedRole = localStorage.getItem('securekaro_active_role');
        const syncedUser = { ...res.data };
        if (savedRole && (savedRole === 'Supplier' || savedRole === 'Receiver')) {
          syncedUser.activeRole = savedRole;
        }
        setUser(syncedUser);
        localStorage.setItem('securekaro_user', JSON.stringify(syncedUser));
      } catch (_) {
        // Ignore transient background sync errors
      }
    };
    window.addEventListener('focus', syncProfileOnFocus);
    document.addEventListener('visibilitychange', syncProfileOnFocus);
    return () => {
      window.removeEventListener('focus', syncProfileOnFocus);
      document.removeEventListener('visibilitychange', syncProfileOnFocus);
    };
  }, []);

  const handleAuthSuccess = async (userData, newUserFlag) => {
    if (isUnverifiedGoogleSignupUser(userData)) {
      authAPI.logout().catch(() => { });
      clearAgentSessionData();
      localStorage.removeItem('securekaro_token');
      localStorage.removeItem('securekaro_user');
      clearApiCache();
      setUser(null);
      setCurrentTab('login', { replace: true });
      return;
    }
    clearAgentSessionData();
    try {
      const prevUserRaw = localStorage.getItem('securekaro_user');
      if (prevUserRaw) {
        const prev = JSON.parse(prevUserRaw);
        if (prev?.email && userData?.email && prev.email.toLowerCase() !== userData.email.toLowerCase()) {
          const keys = [];
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.startsWith('securekaro_shipments') || k.startsWith('securekaro_dashboard_'))) {
              keys.push(k);
            }
          }
          keys.forEach(k => localStorage.removeItem(k));
          sessionStorage.clear();
        }
      }
    } catch (_) { }
    const savedRole = isBuyerPortal ? 'Receiver' : 'Supplier';
    userData.activeRole = savedRole;
    localStorage.setItem('securekaro_active_role', savedRole);
    setUser(userData);
    setServerVerifiedAdmin(Boolean(
      userData?.role === 'Admin' ||
      userData?.role === 'super_admin' ||
      userData?.isAdmin === true ||
      userData?.adminRole
    ));
    setAdminCheckDone(true);
    localStorage.setItem('securekaro_user', JSON.stringify(userData));
    setIsNewUser(!!newUserFlag);
    setShowWelcomeModal(true);

    // Navigate directly to Buyer Orders (on buyer.securekaro.in) or Seller Dashboard (on securekaro.in)
    const destinationTab = isBuyerPortal ? 'shipments-list' : 'dashboard';
    localStorage.setItem('securekaro_last_tab', destinationTab);
    setCurrentTab(destinationTab, { replace: true });

    // Refresh complete profile in background to guarantee isPro and balances are in sync
    try {
      const res = await profileAPI.getProfile({ noCache: true });
      if (res.data) {
        const fullUser = {
          ...res.data,
          activeRole: savedRole || res.data.role || userData.activeRole
        };
        setUser(fullUser);
        setServerVerifiedAdmin(Boolean(
          fullUser?.role === 'Admin' ||
          fullUser?.role === 'super_admin' ||
          fullUser?.isAdmin === true ||
          fullUser?.adminRole
        ));
        localStorage.setItem('securekaro_user', JSON.stringify(fullUser));
        prefetchWalletInBackground(fullUser);
      } else {
        prefetchWalletInBackground(userData);
      }
    } catch (e) {
      prefetchWalletInBackground(userData);
      console.warn('Profile sync on auth success notice:', e);
    }
  };

  // Keep role strictly separated per portal; clicking switcher navigates to the opposite portal
  const handleSwitchRole = (targetRole) => {
    if (typeof window === 'undefined') return;
    if (targetRole === 'Receiver' && !isBuyerPortal) {
      window.open('https://buyer.securekaro.in', '_blank', 'noopener,noreferrer');
      return;
    }
    if (targetRole === 'Supplier' && isBuyerPortal) {
      window.open('https://securekaro.in', '_blank', 'noopener,noreferrer');
      return;
    }
  };

  // Preserve unused legacy ref safety in case any child passes callback
  const _legacyUnusedSwitch = async (targetRole) => {
    const nextRole = targetRole === 'Supplier' ? 'Supplier' : 'Receiver';
    const currentRole = isSupplier ? 'Supplier' : 'Receiver';
    if (currentRole === nextRole) {
      return;
    }

    // 1. Cache current role user and token so switching back is instant
    try {
      if (user) {
        sessionStorage.setItem('securekaro_role_user_' + currentRole, JSON.stringify(user));
      }
      const curToken = localStorage.getItem('securekaro_token');
      if (curToken) {
        sessionStorage.setItem('securekaro_role_token_' + currentRole, curToken);
      }
    } catch (_) { }

    // 2. Clear API cache and update active role
    clearApiCache();
    localStorage.setItem('securekaro_active_role', nextRole);

    // 3. Switch Tab to matching portal immediately
    if (nextRole === 'Supplier') {
      if (currentTab === 'delivery-confirm' || currentTab === 'return-tracking') {
        setCurrentTab('dashboard');
      }
    } else {
      if (currentTab === 'dashboard' || currentTab === 'create-shipment' || currentTab === 'return-orders' || currentTab === 'ai-agent') {
        setCurrentTab('shipments-list');
      }
    }

    // 4. Show smooth visual notification toast
    setRoleNotification({
      role: nextRole,
      title: nextRole === 'Supplier' ? 'Switched to Supplier Mode' : 'Switched to Receiver Mode',
      desc: nextRole === 'Supplier'
        ? 'Merchant Portal: Create shipments, manage orders, pickups & shipping settlements.'
        : 'Buyer Portal: Inspect incoming parcels, sign-off deliveries & manage orders.'
    });

    setTimeout(() => {
      setRoleNotification(null);
    }, 3800);

    // 5. Restore target role immediately from cache (0ms delay, no wrong numbers)
    let cachedUser = null;
    try {
      const cachedToken = sessionStorage.getItem('securekaro_role_token_' + nextRole);
      if (cachedToken) {
        localStorage.setItem('securekaro_token', cachedToken);
      }
      const rawUser = sessionStorage.getItem('securekaro_role_user_' + nextRole);
      if (rawUser) {
        cachedUser = JSON.parse(rawUser);
      }
    } catch (_) { }

    if (cachedUser) {
      const updated = { ...cachedUser, role: nextRole, activeRole: nextRole };
      setUser(updated);
      try {
        localStorage.setItem('securekaro_user', JSON.stringify(updated));
      } catch (_) { }
    } else {
      // If first time switching, clean reset balances for the target role
      setUser(prev => {
        const updated = {
          ...prev,
          role: nextRole,
          activeRole: nextRole,
          walletBalance: 0,
          cashbackBalance: 0,
          totalWalletBalance: 0,
          withdrawableBalance: 0,
          pendingConfirmationBalance: 0
        };
        try {
          localStorage.setItem('securekaro_user', JSON.stringify(updated));
        } catch (_) { }
        return updated;
      });
    }

    // 6. Sync with backend in background without blocking UI
    authAPI.switchRole(nextRole)
      .then(res => {
        if (res.data?.accessToken) {
          localStorage.setItem('securekaro_token', res.data.accessToken);
          try {
            sessionStorage.setItem('securekaro_role_token_' + nextRole, res.data.accessToken);
          } catch (_) { }
        }
        if (res.data?.user) {
          const syncedUser = {
            ...res.data.user,
            role: nextRole,
            activeRole: nextRole
          };
          setUser(syncedUser);
          try {
            localStorage.setItem('securekaro_user', JSON.stringify(syncedUser));
            sessionStorage.setItem('securekaro_role_user_' + nextRole, JSON.stringify(syncedUser));
          } catch (_) { }
          prefetchWalletInBackground(syncedUser);
        }
      })
      .catch(err => {
        console.warn('Background role switch notice:', err?.message || err);
      });
  };

  const handleWelcomeComplete = () => {
    setShowWelcomeModal(false);
    if (isNewUser) {
      setIsRoleModalOpen(true);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setSignOutStep('Securing active session...');

    try {
      await authAPI.logout();
    } catch (_) {
      // Proceed with local cleanup even if server session already expired
    }

    setSignOutStep('Clearing authentication tokens...');
    try {
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('securekaro_') || key.startsWith('sk_'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch (_) {
      localStorage.clear();
      sessionStorage.clear();
    }

    setTimeout(() => {
      setUser(null);
      clearApiCache();
      setCurrentTab('login', { replace: true });
      setIsSigningOut(false);
      setSignOutStep('');
    }, 350);
  };


  const safeDecode = (val) => {
    try {
      return decodeURIComponent(val);
    } catch {
      return '';
    }
  };

  // Check if visitor is accessing a public payment link (/pay/:id or ?pay=:id)
  const getPayShipmentId = () => {
    if (typeof window === 'undefined') return null;
    const path = window.location.pathname;
    if (path.startsWith('/pay/')) {
      const parts = path.split('/pay/')[1];
      return parts ? safeDecode(parts.split('/')[0]) || null : null;
    }
    const searchParams = new URLSearchParams(window.location.search);
    return searchParams.get('pay');
  };

  // Check if visitor is accessing a photo review response link (/photo-review/:id/:action)
  const getPhotoReviewParams = () => {
    if (typeof window === 'undefined') return null;
    const path = window.location.pathname;
    const match = path.match(/^\/photo-review\/([^/]+)\/(accept|skip)/);
    if (match) {
      const shipmentId = safeDecode(match[1]);
      return shipmentId ? { shipmentId, action: match[2] } : null;
    }
    return null;
  };

  // Check if visitor is accessing public tracking (/track, /track/:id, or ?track=:id)
  const getPublicTrackParams = () => {
    if (typeof window === 'undefined') return null;
    const path = window.location.pathname;
    const searchParams = new URLSearchParams(window.location.search);
    const phone = searchParams.get('phone') || '';

    if (path === '/tracking' || path === '/track' || path.startsWith('/track/')) {
      const parts = path.startsWith('/track/') ? path.split('/track/')[1] : '';
      const trackingId = parts
        ? safeDecode(parts.split('/')[0])
        : (searchParams.get('awb') || searchParams.get('id') || searchParams.get('track') || '');
      return { isTracking: true, trackingId, phone, ndr: searchParams.get('ndr') === 'true' };
    }

    if (searchParams.has('track') || searchParams.has('tracking') || searchParams.has('awb')) {
      return {
        isTracking: true,
        trackingId: searchParams.get('track') || searchParams.get('tracking') || searchParams.get('awb') || '',
        phone,
        ndr: searchParams.get('ndr') === 'true'
      };
    }

    return null;
  };

  // Check if visitor is accessing public QR delivery confirmation (/qr-confirm/:token)
  const getQrConfirmToken = () => {
    if (typeof window === 'undefined') return null;
    const path = window.location.pathname;
    const match = path.match(/^\/qr-confirm\/([^/]+)/);
    if (match && match[1]) return safeDecode(match[1]) || null;
    // Also support ?qr=token query param (fallback for SMS links)
    const searchParams = new URLSearchParams(window.location.search);
    return searchParams.get('qr') || null;
  };

  const photoReviewParams = getPhotoReviewParams();
  const publicPayShipmentId = getPayShipmentId();
  const publicTrackParams = getPublicTrackParams();
  const qrConfirmToken = getQrConfirmToken();
  const [passwordChangeToken, setPasswordChangeToken] = useState(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('action') === 'confirm-password-change' ? params.get('token') : null;
  });

  if (passwordChangeToken) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <ConfirmPasswordChangeView
          token={passwordChangeToken}
          onDone={() => {
            setPasswordChangeToken(null);
            window.history.replaceState({}, '', '/');
            window.location.reload();
          }}
        />
      </Suspense>
    );
  }

  // Render public photo review response page (no login needed)
  if (photoReviewParams) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PhotoReviewResponseView
          shipmentId={photoReviewParams.shipmentId}
          action={photoReviewParams.action}
        />
      </Suspense>
    );
  }

  // Render public QR delivery confirmation page (no login needed) — receiver scans QR from inside parcel
  if (qrConfirmToken) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PublicQrConfirmView qrToken={qrConfirmToken} />
      </Suspense>
    );
  }

  // Render public payment checkout directly with zero login barriers
  if (publicPayShipmentId) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PublicTrackingView initialTrackingId={publicPayShipmentId} />
      </Suspense>
    );
  }

  // Render animated native splash screen on app boot / session resolution
  if (showSplash || loading) {
    return (
      <SplashScreen
        isSlowServer={slowServerWarning}
        onComplete={() => {
          setShowSplash(false);
          try {
            sessionStorage.setItem('securekaro_splash_seen', 'true');
          } catch (_) { }
        }}
        onSkip={() => {
          setShowSplash(false);
          setLoading(false);
          setUser(null);
          try {
            sessionStorage.setItem('securekaro_splash_seen', 'true');
          } catch (_) { }
        }}
      />
    );
  }

  // Dedicated Buyer Portal (buyer.securekaro.in):
  // - Logged out: zero-login tracking + 1-click NDR resolution, plus "Buyer Login / Sign Up" button
  // - Logged in:  full Buyer-only dashboard (falls through to main layout below with isSupplier = false)
  if (isBuyerPortal && !user && !showBuyerAuth) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PublicTrackingView
          initialTrackingId={publicTrackParams?.trackingId || ''}
          initialPhone={publicTrackParams?.phone || ''}
          authButtonLabel="Buyer Login / Sign Up"
          onBackToAuth={() => {
            setShowBuyerAuth(true);
            setCurrentTab('login');
          }}
        />
      </Suspense>
    );
  }

  // Allow unauthenticated visitors to track parcels publicly with zero login barriers
  if (!user && (publicTrackParams || isPublicTrackingActive || currentTab === 'track')) {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PublicTrackingView
          initialTrackingId={publicTrackParams?.trackingId || ''}
          initialPhone={publicTrackParams?.phone || ''}
          onBackToAuth={() => {
            setIsPublicTrackingActive(false);
            setCurrentTab('login');
          }}
        />
      </Suspense>
    );
  }

  const isLegalTab = ['legal', 'contact', 'terms', 'privacy', 'shipping', 'refunds', 'services'].includes(currentTab);

  // Allow unauthenticated visitors to view standalone public pages (legal, support, roi-calculator, not-found)
  if (!user && (isLegalTab || currentTab === 'support' || currentTab === 'roi-calculator' || currentTab === 'rate-calculator' || currentTab === 'not-found')) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] flex flex-col text-slate-800">
        <header className="bg-white border-b border-slate-200/80 px-4 md:px-8 py-3.5 sticky top-0 z-30 shadow-xs flex items-center justify-between">
          <button
            onClick={() => {
              setCurrentTab(user ? 'dashboard' : 'login');
            }}
            className="flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <img
              src="/logo.jpg"
              alt="SecureKaro"
              className="w-9 h-9 rounded-xl object-cover shadow-md shadow-blue-500/15 border border-slate-200/80 bg-white"
            />
            <div>
              <span className="font-black text-slate-900 text-base tracking-tight block">SecureKaro</span>
              <span className="text-[10px] text-slate-500 font-semibold block -mt-0.5">Logistics & Shipping Platform</span>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentTab('rate-calculator')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${currentTab === 'rate-calculator' ? 'bg-blue-50 text-[#1E56E3]' : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Rate Calculator
            </button>
            <button
              onClick={() => setCurrentTab('support')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${currentTab === 'support' ? 'bg-blue-50 text-[#1E56E3]' : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Support
            </button>
            <button
              onClick={() => setCurrentTab('contact')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${isLegalTab ? 'bg-blue-50 text-[#1E56E3]' : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Legal & Compliance
            </button>
            <button
              onClick={() => {
                setCurrentTab('login');
              }}
              className="px-4 py-2 bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition flex items-center gap-1.5 cursor-pointer"
            >
              Sign In / Register →
            </button>
          </div>
        </header>

        <main className="flex-1 pb-16 overflow-y-auto">
          <PullToRefresh onRefresh={handlePullRefresh}>
            <Suspense fallback={<ViewLoadingFallback />}>
              {isLegalTab && (
                <LegalComplianceView
                  initialTab={currentTab === 'legal' ? 'contact' : currentTab}
                  onTabChange={(nextTab) => setCurrentTab(nextTab)}
                />
              )}
              {currentTab === 'support' && <SupportView />}
              {currentTab === 'rate-calculator' && (
                <div className="max-w-4xl mx-auto py-6">
                  <RateCalculatorWidget
                    onSelectCarrier={() => setCurrentTab(user ? 'dashboard' : 'login')}
                    onGetStarted={() => setCurrentTab(user ? 'dashboard' : 'login')}
                  />
                </div>
              )}

              {currentTab === 'roi-calculator' && (
                <ROISavingsCalculatorView
                  onNavigateCreateShipment={() => {
                    setCurrentTab(user ? (isSupplier ? 'dashboard' : 'shipments-list') : 'login');
                  }}
                />
              )}
              {currentTab === 'not-found' && (
                <NotFoundScreen
                  onGoHome={() => setCurrentTab('login')}
                  onTrackParcel={() => setCurrentTab('track')}
                  isAuthenticated={false}
                />
              )}
            </Suspense>
          </PullToRefresh>
        </main>

        <footer className="bg-white border-t border-slate-200 py-8 px-4 md:px-8 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
            <div>
              <div className="font-extrabold text-slate-800 text-sm">M/s SecureKaro (SecureKaro Logistics)</div>
              <div>Logistics Aggregator &amp; Shipping Platform • Kolkata, West Bengal, India</div>
              <div>Trade Licence: 0917P453826577951 • Toll-Free Helpline: 1800-723-3227</div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 font-semibold text-slate-600">


              <a href="/terms" onClick={(e) => { e.preventDefault(); setCurrentTab('terms'); }} className="hover:text-[#1E56E3]">Terms & Conditions</a>

              <a href="/privacy" onClick={(e) => { e.preventDefault(); setCurrentTab('privacy'); }} className="hover:text-[#1E56E3]">Privacy Policy</a>

              <a href="/shipping" onClick={(e) => { e.preventDefault(); setCurrentTab('shipping'); }} className="hover:text-[#1E56E3]">Shipping Policy</a>

              <a href="/refunds" onClick={(e) => { e.preventDefault(); setCurrentTab('refunds'); }} className="hover:text-[#1E56E3]">Refund Policy</a>

              <a href="/contact" onClick={(e) => { e.preventDefault(); setCurrentTab('contact'); }} className="hover:text-[#1E56E3]">Contact &amp; Grievance</a>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // Render Authentication View if no active session or if Google phone verification is still pending
  if (!user || isUnverifiedGoogleSignupUser(user)) {
    return (
      <AuthView
        initialMode={currentTab === 'register' ? 'register' : 'login'}
        onAuthSuccess={handleAuthSuccess}
        onOpenPublicTrack={() => setIsPublicTrackingActive(true)}
        onModeChange={(mode) => {
          const nextTab = mode === 'register' ? 'register' : 'login';
          setCurrentTab(nextTab, { replace: true });
        }}
      />
    );
  }

  // Master Admin Executive Console (Strictly server-verified; never trust localStorage-hydrated role flags)
  const isUserAdmin = Boolean(
    serverVerifiedAdmin && (
      user?.role === 'Admin' ||
      user?.role === 'super_admin' ||
      user?.isAdmin === true ||
      user?.adminRole
    )
  );

  // Admin view is now rendered inside the persistent layout shell below

  return (
    <div className={`min-h-screen bg-[#F7F9FC] flex text-slate-800 selection:bg-blue-500 selection:text-white relative ${currentTab === 'ai-agent' ? 'h-screen max-h-screen overflow-hidden' : ''}`}>
      <TopProgressBar active={isNavigating || loading} />

      {/* Left Sidebar */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        user={user}
        currentRole={isSupplier ? 'Supplier' : 'Receiver'}
        onSwitchRole={handleSwitchRole}
        onSignOut={handleSignOut}
        openNewShipmentModal={() => setCurrentTab('create-shipment')}
        notifCount={notifCount}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      {/* Main Content Workspace */}
      <div className={`flex-1 flex flex-col min-w-0 ${currentTab === 'ai-agent' ? 'h-screen max-h-screen overflow-hidden' : ''}`}>
        {currentTab !== 'ai-agent' && currentTab !== 'admin' && (
          <Header
            user={user}
            currentRole={isSupplier ? 'Supplier' : 'Receiver'}
            currentTab={currentTab}
            setCurrentTab={setCurrentTab}
            notifCount={notifCount}
            onSwitchRole={handleSwitchRole}
            onRefresh={() => {
              window.dispatchEvent(new Event('securekaro_refresh_shipments'));
              window.dispatchEvent(new Event('securekaro_refresh_dashboard'));
            }}
            openNewShipmentModal={() => setCurrentTab('create-shipment')}
            onOpenAiAgent={() => setCurrentTab('ai-agent')}
            onOpenAdmin={() => setCurrentTab('admin')}
            onOpenWallet={() => setCurrentTab('wallet')}
            onSignOut={handleSignOut}
            isSidebarCollapsed={isSidebarCollapsed}
            onToggleSidebar={handleToggleSidebar}
          />
        )}



        {/* SUSPENSE FOR ALL ROUTE VIEWS */}
        <Suspense fallback={<ViewLoadingFallback />}>
          {/* AI AGENT: Full-screen, no padding, no extra scroll. Kept mounted so tab switching never erases chat */}
          <div className={currentTab === 'ai-agent' ? "flex-1 overflow-hidden min-h-0 h-full max-h-screen flex flex-col" : "hidden"}>
            <AIAgentView key={user?._id || 'user'} onBack={() => setCurrentTab(isSupplier ? 'dashboard' : 'shipments-list')} />
          </div>

          {currentTab !== 'ai-agent' && (
            <main className="flex-1 pb-28 md:pb-12 overflow-y-auto overflow-x-hidden w-full min-w-0">
              <PullToRefresh onRefresh={handlePullRefresh}>
                {/* TOP AD BANNER (Fixed on Home / Dashboard only; non-removable) */}
                {isSupplier && (currentTab === 'dashboard' || currentTab === 'home') && (
                  <div className="px-4 md:px-8 pt-3 pb-1 max-w-7xl mx-auto w-full">
                    <AdBanner
                      user={user}
                      onBookNow={() => setCurrentTab('create-shipment')}
                      onNavigateTrack={() => setCurrentTab('track')}
                      onOpenOffers={() => setCurrentTab('offers')}
                    />
                  </div>
                )}

                {/* PERSISTENT PASSWORD SETUP REMINDER (Shown after first shipment until user sets a password) */}
                {(() => {
                  const needsPasswordSetup =
                    user &&
                    (user.hasPassword === false ||
                      (user.hasPassword === undefined &&
                        (user.authProvider === 'google' ||
                          user.authProvider === 'phone_otp' ||
                          (Boolean(user.googleId) && user.authProvider !== 'local'))));
                  const hasShippedAtLeastOnce = Number(user?.totalShipments || user?.shipmentsCount || 0) >= 1;
                  if (!needsPasswordSetup || !hasShippedAtLeastOnce || currentTab === 'profile' || currentTab === 'admin') {
                    return null;
                  }
                  return (
                    <div className="px-4 md:px-8 pt-3 max-w-7xl mx-auto w-full">
                      <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-amber-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                        <div className="flex items-start sm:items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                            <ShieldAlert className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs sm:text-[13px] font-extrabold text-amber-950">
                              Protect your account — Set a login password
                            </p>
                            <p className="text-[11px] text-amber-800 font-medium">
                              You&apos;ve started shipping on SecureKaro! Set a password via email verification to keep your account and wallet protected.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCurrentTab('profile')}
                          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition shrink-0 cursor-pointer"
                        >
                          Set Password Now →
                        </button>
                      </div>
                    </div>
                  );
                })()}
                <div key={`${currentTab}_${isSupplier ? 'Supplier' : 'Receiver'}`} className="view-enter min-h-full">
                  {/* VIEW 1: DASHBOARD */}
                  {currentTab === 'dashboard' && (
                    <DashboardView
                      currentRole={isSupplier ? 'Supplier' : 'Receiver'}
                      user={user}
                      onUserUpdate={(updated) => {
                        if (!updated) return;
                        setUser((prev) => {
                          const next = { ...(prev || {}), ...updated };
                          try { localStorage.setItem('securekaro_user', JSON.stringify(next)); } catch (_) {}
                          return next;
                        });
                      }}
                      onSelectShipment={(shipment) => setSelectedShipment(shipment)}
                      openNewShipmentModal={() => setCurrentTab('create-shipment')}
                      onNavigateRefer={() => setCurrentTab('refer')}
                      onNavigateRateCalc={() => setCurrentTab('rate-calculator')}
                      onNavigateTab={(tab) => setCurrentTab(tab)}
                    />
                  )}

                  {/* VIEW: RATE CALCULATOR */}
                  {currentTab === 'rate-calculator' && (
                    <div className="max-w-5xl mx-auto px-4 py-4 sm:py-6">
                      <RateCalculatorWidget
                        onSelectCarrier={() => {
                          if (isSupplier) setCurrentTab('create-shipment');
                        }}
                        onGetStarted={() => {
                          if (isSupplier) setCurrentTab('create-shipment');
                        }}
                      />
                    </div>
                  )}

                  {/* VIEW: ROI & TRANSPARENCY SAVINGS CALCULATOR */}
                  {currentTab === 'roi-calculator' && (
                    <ROISavingsCalculatorView
                      onNavigateCreateShipment={() => setCurrentTab('create-shipment')}
                    />
                  )}

                  {/* VIEW 2: ALL SHIPMENTS TABLE / MY ORDERS & PACKAGES */}
                  {currentTab === 'shipments-list' && (
                    <ShipmentsListView
                      user={user}
                      isSupplier={isSupplier}
                      currentRole={isSupplier ? 'Supplier' : 'Receiver'}
                      onSelectShipment={(shipment) => setSelectedShipment(shipment)}
                      openNewShipmentModal={isSupplier ? () => setCurrentTab('create-shipment') : undefined}
                      onRepeatShipment={(ship) => {
                        setRepeatShipmentData({
                          receiverName: ship?.receiverName || '',
                          receiverPhone: ship?.receiverPhone || '',
                          receiverAddress: ship?.receiverAddress || '',
                          receiverPincode: ship?.receiverPincode || '',
                          parcelWeight: ship?.parcelWeight ? String(ship?.parcelWeight) : '0.5',
                          description: ship?.description || '',
                          amount: ship?.amount ? String(ship?.amount) : '',
                          cityRoute: ship?.city || '',
                          returnAllowed: ship?.returnAllowed !== false,
                          rtoProtectionEnabled: Boolean(ship?.rtoProtectionEnabled),
                          repeatSourceId: ship?.shipmentId || ''
                        });
                        setIsCreateModalOpen(true);
                      }}
                    />
                  )}

                  {/* VIEW 3: CREATE SHIPMENT WIZARD + SHIPMENT SUCCESS CONFIRMATION (SUPPLIER ONLY) */}
                  {currentTab === 'create-shipment' && (
                    isSupplier ? (
                      <CreateShipmentView
                        user={user}
                        onOpenProfile={() => setCurrentTab('profile')}
                        onBack={() => setCurrentTab('dashboard')}
                        onCreated={(newShipment) => setSelectedShipment(newShipment)}
                        onUpdateUser={(updated) => setUser(prev => ({ ...prev, ...updated }))}
                      />
                    ) : (
                      <div className="p-8 max-w-xl mx-auto text-center space-y-4 bg-white rounded-3xl border border-slate-200 shadow-sm mt-8">
                        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto font-bold">
                          ⚠️
                        </div>
                        <h2 className="text-lg font-black text-slate-900">Supplier Feature Only</h2>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Only verified merchants and suppliers can create protected parcel shipments. Receivers and buyers use SecureKaro to inspect parcels, verify courier delivery, and sign off on arrivals.
                        </p>
                        <button
                          onClick={() => setCurrentTab('shipments-list')}
                          className="px-5 py-2.5 rounded-xl bg-[#1E56E3] text-white text-xs font-bold shadow-md hover:bg-[#1649CC] transition"
                        >
                          Return to My Orders & Packages
                        </button>
                      </div>
                    )
                  )}

                  {/* VIEW 4: TRACKING & TRACKING2 LIVE JOURNEY */}
                  {currentTab === 'track' && (
                    <TrackingView
                      user={user}
                      selectedShipment={selectedShipment || (publicTrackParams?.trackingId ? { shipmentId: publicTrackParams.trackingId } : null)}
                      onSelectShipment={(shipment) => setSelectedShipment(shipment)}
                    />
                  )}

                  {/* VIEW 5: DELIVERY CONFIRMATION SIGN-OFF (RECEIVER ONLY) */}
                  {currentTab === 'delivery-confirm' && (
                    isSupplier ? (
                      <div className="p-8 max-w-2xl mx-auto text-center bg-white rounded-3xl border border-slate-200 shadow-sm space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto font-bold">
                          <CheckCircle2 className="w-6 h-6" />
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900">Receiver Only Feature</h3>
                        <p className="text-xs text-slate-500">Delivery Sign-Off is exclusively reserved for Receiver accounts to inspect parcel delivery and confirm safe arrival.</p>
                        <button
                          onClick={() => setCurrentTab('dashboard')}
                          className="px-4 py-2 bg-[#1E56E3] hover:bg-[#1848BF] text-white text-xs font-bold rounded-xl transition"
                        >
                          Return to Dashboard
                        </button>
                      </div>
                    ) : (
                      <DeliveryConfirmView
                        user={user}
                        onConfirmed={() => setCurrentTab('shipments-list')}
                      />
                    )
                  )}



                  {/* VIEW 7: WALLET & PAYOUTS (Seller-only: closed shipping wallet) */}
                  {currentTab === 'wallet' && isSupplier && (
                    <WalletModal
                      key={`${user?._id || 'user'}_${isSupplier ? 'Supplier' : 'Receiver'}`}
                      user={user}
                      onUpdateUser={(updated) => setUser(updated)}
                    />
                  )}

                  {/* VIEW: STORE CHANNELS (Shopify & WooCommerce) */}
                  {currentTab === 'channels' && isSupplier && (
                    <ChannelsView
                      user={user}
                      onNavigate={(tab) => setCurrentTab(tab)}
                    />
                  )}

                  {/* VIEW: OFFERS & COMPLETION REWARDS (Seller-only) */}
                  {currentTab === 'offers' && isSupplier && (
                    <OffersView
                      user={user}
                      onNavigate={(tab) => setCurrentTab(tab)}
                      onUpdateUser={(updated) => setUser(updated)}
                    />
                  )}

                  {/* VIEW: REFER & EARN AMBASSADOR HUB (Seller-only: closed wallet shipping credit) */}
                  {currentTab === 'refer' && isSupplier && (
                    <ReferralView
                      user={user}
                      isSupplier={isSupplier}
                      onUpdateUser={(updated) => setUser(updated)}
                      onNavigateToWallet={() => setCurrentTab('wallet')}
                      onNavigateToCreateShipment={() => setCurrentTab('create-shipment')}
                    />
                  )}

                  {/* VIEW 8: NOTIFICATIONS CENTER */}
                  {currentTab === 'notifications' && (
                    <NotificationsView
                      onSelectShipment={(shipmentId) => setSelectedShipment({ shipmentId })}
                      onNotificationsChanged={refreshCounts}
                    />
                  )}

                  {/* VIEW 9: PROFILE & BANK PAYOUT DETAILS */}
                  {currentTab === 'profile' && (
                    <ProfileView
                      user={user}
                      currentRole={isSupplier ? 'Supplier' : 'Receiver'}
                      onSwitchRole={handleSwitchRole}
                      onUpdateUser={(updated) => setUser(updated)}
                      onSignOut={handleSignOut}
                    />
                  )}

                  {/* VIEW 10: HELP & SUPPORT CENTER */}
                  {currentTab === 'support' && (
                    <SupportView />
                  )}

                  {/* VIEW 11: MERCHANT LEGAL & COMPLIANCE CENTER (DPDP Act, Terms, Privacy, Refunds, Shipping) */}
                  {isLegalTab && (
                    <LegalComplianceView
                      initialTab={currentTab === 'legal' ? 'contact' : currentTab}
                      onTabChange={(nextTab) => setCurrentTab(nextTab)}
                    />
                  )}

                  {/* VIEW 12: RETURN ORDERS & RETURN TRACKING (SUPPLIER & RECEIVER) */}
                  {/* VIEW 13: ADMIN TERMINAL (PERSISTENT SIDEBAR SHELL) */}
                  {currentTab === 'admin' && !isUserAdmin && !adminCheckDone && (
                    <div className="min-h-[60vh] flex items-center justify-center p-4 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <div className="w-8 h-8 border-[3px] border-blue-100 border-t-[#1E56E3] rounded-full animate-spin" />
                        <span className="text-xs font-semibold text-slate-500">Verifying Admin Credentials...</span>
                      </div>
                    </div>
                  )}

                  {currentTab === 'admin' && !isUserAdmin && adminCheckDone && (
                    <div className="min-h-[60vh] flex items-center justify-center p-4 text-center">
                      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 max-w-md w-full shadow-2xl text-white">
                        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto mb-4 border border-rose-500/20 text-2xl font-bold">
                          🚫
                        </div>
                        <h2 className="text-xl font-bold mb-2">Access Denied</h2>
                        <p className="text-slate-400 text-sm mb-6">
                          You do not have administrative credentials to access this area. This incident has been logged.
                        </p>
                        <button
                          onClick={() => setCurrentTab(isSupplier ? 'dashboard' : 'shipments-list')}
                          className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-sm transition-all shadow-md"
                        >
                          Return to Portal
                        </button>
                      </div>
                    </div>
                  )}

                  {currentTab === 'admin' && isUserAdmin && (
                    <AdminView
                      user={user}
                      onBackToApp={() => setCurrentTab(isSupplier ? 'dashboard' : 'shipments-list')}
                    />
                  )}

                  {(currentTab === 'return-orders' || currentTab === 'return-tracking') && (
                    <ReturnOrdersView
                      user={user}
                      isSupplier={isSupplier}
                      onSelectShipment={(shipment) => setSelectedShipment(shipment)}
                    />
                  )}

                  {currentTab === 'not-found' && (
                    <NotFoundScreen
                      onGoHome={() => setCurrentTab(isSupplier ? 'dashboard' : 'shipments-list')}
                      onTrackParcel={() => setCurrentTab('track')}
                      isAuthenticated={true}
                    />
                  )}
                </div>
              </PullToRefresh>
            </main>
          )}
        </Suspense>
      </div>

      {/* Global Modals & Drawers (Lazy loaded with Suspense) */}
      <Suspense fallback={null}>
        {isCreateModalOpen && (
          <CreateShipmentModal
            user={user}
            onUpdateUser={(updated) => setUser(prev => ({ ...prev, ...updated }))}
            isOpen={isCreateModalOpen}
            initialData={repeatShipmentData}
            onClose={() => {
              setIsCreateModalOpen(false);
              setRepeatShipmentData(null);
              try {
                window.dispatchEvent(new Event('securekaro_refresh_shipments'));
              } catch (_) {}
            }}
            onCreated={(newShipment) => {
              setRepeatShipmentData(null);
              setIsCreateModalOpen(false);
              try {
                window.dispatchEvent(new Event('securekaro_refresh_shipments'));
              } catch (_) {}
              if (newShipment) {
                setSelectedShipment(newShipment);
              }
            }}
          />
        )}

        {selectedShipment && (
          <ShipmentDetailsModal
            shipment={selectedShipment}
            isOpen={Boolean(selectedShipment)}
            onClose={() => {
              setSelectedShipment(null);
              try {
                window.dispatchEvent(new Event('securekaro_refresh_shipments'));
              } catch (_) {}
            }}
            onRefresh={() => {
              window.dispatchEvent(new Event('securekaro_refresh_shipments'));
              window.dispatchEvent(new Event('securekaro_refresh_dashboard'));
            }}
            user={user}
            onRepeatShipment={(sourceShipment) => {
              const ship = sourceShipment || selectedShipment;
              setSelectedShipment(null);
              setRepeatShipmentData({
                receiverName: ship?.receiverName || '',
                receiverPhone: ship?.receiverPhone || '',
                receiverAddress: ship?.receiverAddress || '',
                receiverPincode: ship?.receiverPincode || '',
                parcelWeight: ship?.parcelWeight ? String(ship?.parcelWeight) : '0.5',
                description: ship?.description || '',
                amount: ship?.amount ? String(ship?.amount) : '',
                cityRoute: ship?.city || '',
                returnAllowed: ship?.returnAllowed !== false,
                rtoProtectionEnabled: Boolean(ship?.rtoProtectionEnabled),
                repeatSourceId: ship?.shipmentId || ''
              });
              setIsCreateModalOpen(true);
            }}
          />
        )}
      </Suspense>

      {/* FLOATING AI AGENT WIDGET (Available for logged-in users on desktop when not in full-screen ai-agent view and no modal/drawer is active) */}
      {user && currentTab !== 'ai-agent' && !selectedShipment && !isCreateModalOpen && (
        <div className="hidden md:block">
          <Suspense fallback={null}>
            <AgentWidget key={user?._id || 'user'} isSupplier={isSupplier} onNavigate={(tab) => setCurrentTab(tab || 'ai-agent')} />
          </Suspense>
        </div>
      )}

      <ChatwootWidget user={user} />

      {/* FIXED MOBILE BOTTOM NAVIGATION BAR (SWIPE-UP EDITABLE WITH CUSTOM SLOTS & ONBOARDING GUIDE) */}
      <BottomNav
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        isSupplier={isSupplier}
        user={user}
        notifCount={notifCount}
        isNewUser={isNewUser}
      />

      {/* ROLE SWITCH & PRO TOAST NOTIFICATION (Small, Minimal, Light Slate Theme) */}
      {roleNotification && (
        <div className="fixed top-16 right-4 sm:right-6 z-50 max-w-[320px] w-full animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 pointer-events-auto">
          <div className="bg-white/95 backdrop-blur-xl text-slate-800 p-3 rounded-2xl shadow-xl shadow-slate-900/10 border border-slate-200/90 flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${roleNotification.role === 'Supplier'
              ? 'bg-blue-50 text-blue-600 border-blue-200/80'
              : roleNotification.role === 'PRO'
                ? 'bg-amber-50 text-amber-600 border-amber-200/80'
                : 'bg-emerald-50 text-emerald-600 border-emerald-200/80'
              }`}>
              {roleNotification.role === 'Supplier' ? (
                <Truck className="w-4 h-4" />
              ) : roleNotification.role === 'PRO' ? (
                <Crown className="w-4 h-4 fill-amber-500 text-amber-600" />
              ) : (
                <ShoppingBag className="w-4 h-4" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <h4 className="text-xs font-black text-slate-900 truncate">
                  {roleNotification.title}
                </h4>
                <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 border shrink-0 ${roleNotification.role === 'Supplier'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : roleNotification.role === 'PRO'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${roleNotification.role === 'Supplier'
                    ? 'bg-blue-600 animate-pulse'
                    : roleNotification.role === 'PRO'
                      ? 'bg-amber-500 animate-pulse'
                      : 'bg-emerald-500 animate-pulse'
                    }`}></span>
                  Active
                </span>
              </div>
              <p className="text-[10.5px] text-slate-500 font-medium truncate mt-0.5">
                {roleNotification.desc}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SIGN OUT / FULL SCREEN LOADER */}
      <FullScreenLoader
        show={isSigningOut}
        title="Signing Out Safely"
        subtitle={signOutStep || 'Clearing authentication tokens and active session...'}
        step="Secure Session Disposal"
      />

      {/* WELCOME / ONBOARDING MODALS (Lazy loaded with Suspense) */}
      <Suspense fallback={null}>
        {showWelcomeModal && (
          <WelcomeAnimationModal
            isOpen={showWelcomeModal}
            user={user}
            isNewUser={isNewUser}
            onComplete={handleWelcomeComplete}
          />
        )}

        {isRoleModalOpen && (
          <RoleSelectionModal
            isOpen={isRoleModalOpen}
            user={user}
            onComplete={(updatedUser) => {
              setUser(updatedUser);
              setIsRoleModalOpen(false);
            }}
          />
        )}
      </Suspense>

      {/* AI AGENT — now a full-screen view, no floating widget */}
    </div>
  );
}
