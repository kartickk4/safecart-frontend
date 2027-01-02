import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Store, RefreshCw, Unlink, CheckCircle2, AlertCircle, ExternalLink,
  ShoppingBag, Package, Calendar, KeyRound, Globe, Loader2, ShieldCheck, ArrowRight, X
} from 'lucide-react';
import api from '../services/api';

function ShopifyLogo({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 256 292" className={className} aria-label="Shopify" role="img">
      <path
        fill="#95BF47"
        d="M223.774 57.34c-.201-1.46-1.48-2.268-2.537-2.357-1.055-.088-23.383-1.743-23.383-1.743s-15.507-15.395-17.209-17.099c-1.703-1.703-5.029-1.185-6.32-.805-.19.056-3.388 1.043-8.678 2.68-5.18-14.906-14.322-28.604-30.405-28.604-.444 0-.901.018-1.358.044C129.31 3.407 123.644.779 118.75.779c-37.465 0-55.364 46.835-60.976 70.635-14.558 4.511-24.9 7.718-26.221 8.133-8.126 2.549-8.383 2.805-9.45 10.462C21.3 95.806.038 260.235.038 260.235l165.678 31.042 89.77-19.42S223.973 58.8 223.775 57.34zM156.49 40.848l-14.019 4.339c.005-.988.01-1.96.01-3.023 0-9.264-1.286-16.723-3.349-22.636 8.287 1.04 13.806 10.469 17.358 21.32zm-27.638-19.483c2.304 5.773 3.802 14.058 3.802 25.238 0 .572-.005 1.095-.01 1.624-9.117 2.824-19.024 5.89-28.953 8.966 5.575-21.516 16.025-31.908 25.161-35.828zm-11.131-10.537c1.617 0 3.246.549 4.805 1.622-12.007 5.65-24.877 19.88-30.312 48.297l-22.886 7.088C75.694 46.16 90.81 10.828 117.72 10.828z"
      />
      <path
        fill="#5E8E3E"
        d="M221.237 54.983c-1.055-.088-23.383-1.743-23.383-1.743s-15.507-15.395-17.209-17.099c-.637-.634-1.496-.959-2.394-1.099l-12.527 256.233 89.762-19.418S223.972 58.8 223.774 57.34c-.201-1.46-1.48-2.268-2.537-2.357"
      />
      <path
        fill="#FFFFFF"
        d="M135.242 104.585l-11.069 32.926s-9.698-5.176-21.586-5.176c-17.428 0-18.305 10.937-18.305 13.693 0 15.038 39.2 20.8 39.2 56.024 0 27.713-17.577 45.558-41.277 45.558-28.44 0-42.984-17.7-42.984-17.7l7.615-25.16s14.95 12.835 27.565 12.835c8.243 0 11.596-6.49 11.596-11.232 0-19.616-32.16-20.491-32.16-52.724 0-27.129 19.472-53.382 58.778-53.382 15.145 0 22.627 4.338 22.627 4.338"
      />
    </svg>
  );
}

function WooCommerceLogo({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 64 40" className={className} aria-label="WooCommerce" role="img">
      <rect x="0" y="0" width="64" height="32" rx="7" fill="#7F54B3" />
      <path fill="#7F54B3" d="M37 32 L45 32 L45 39 Z" />
      <text
        x="32"
        y="22"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="system-ui, -apple-system, Segoe UI, sans-serif"
        fontWeight="900"
        fontSize="18"
        letterSpacing="-0.5"
      >
        woo
      </text>
    </svg>
  );
}

function formatOrderDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function ChannelsView({ onNavigate }) {
  const [stores, setStores] = useState([]);
  const [orders, setOrders] = useState([]);
  const [shopifyOAuthConfigured, setShopifyOAuthConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState('');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Modals
  const [showShopifyModal, setShowShopifyModal] = useState(false);
  const [shopifyMode, setShopifyMode] = useState('oauth'); // 'oauth' | 'token'
  const [shopifyDomain, setShopifyDomain] = useState('');
  const [shopifyToken, setShopifyToken] = useState('');
  const [showWooModal, setShowWooModal] = useState(false);
  const [wooUrl, setWooUrl] = useState('');
  const [wooKey, setWooKey] = useState('');
  const [wooSecret, setWooSecret] = useState('');
  const [wooName, setWooName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [storesRes, ordersRes] = await Promise.all([
        api.get('/integrations/stores'),
        api.get('/integrations/orders', {
          params: platformFilter !== 'all' ? { platform: platformFilter } : undefined
        })
      ]);
      setStores(Array.isArray(storesRes.data?.stores) ? storesRes.data.stores : []);
      setShopifyOAuthConfigured(Boolean(storesRes.data?.shopifyOAuthConfigured));
      setOrders(Array.isArray(ordersRes.data?.orders) ? ordersRes.data.orders : []);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load store channels.');
    } finally {
      setLoading(false);
    }
  }, [platformFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Read OAuth redirect query flags (?connected=shopify&synced=N or ?error=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const connected = params.get('connected');
    const synced = params.get('synced');
    const oauthError = params.get('error');
    if (connected) {
      setNotice(`${connected.charAt(0).toUpperCase() + connected.slice(1)} store connected! Synced ${synced || 0} orders.`);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (oauthError) {
      setError(oauthError);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleShopifySubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (shopifyMode === 'oauth') {
        const res = await api.get('/integrations/shopify/auth', {
          params: { shop: shopifyDomain.trim() }
        });
        if (res.data?.authUrl) {
          window.location.href = res.data.authUrl;
          return;
        }
        throw new Error('Could not generate Shopify authorization URL.');
      }
      const res = await api.post('/integrations/shopify/connect-token', {
        shopDomain: shopifyDomain.trim(),
        accessToken: shopifyToken.trim()
      });
      setNotice(`Connected ${res.data?.store?.storeName || shopifyDomain}! Fetched ${res.data?.sync?.synced || 0} orders.`);
      setShowShopifyModal(false);
      setShopifyDomain('');
      setShopifyToken('');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Shopify connection failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWooSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const res = await api.post('/integrations/woocommerce/connect', {
        storeUrl: wooUrl.trim(),
        consumerKey: wooKey.trim(),
        consumerSecret: wooSecret.trim(),
        storeName: wooName.trim()
      });
      setNotice(`Connected ${res.data?.store?.storeName || wooUrl}! Fetched ${res.data?.sync?.synced || 0} orders.`);
      setShowWooModal(false);
      setWooUrl('');
      setWooKey('');
      setWooSecret('');
      setWooName('');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'WooCommerce connection failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncStore = async (storeId, storeName) => {
    setSyncingId(storeId);
    setError('');
    setNotice('');
    try {
      const res = await api.post(`/integrations/stores/${storeId}/sync`);
      setNotice(`Synced ${res.data?.sync?.synced || 0} orders from ${storeName}.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Order sync failed.');
    } finally {
      setSyncingId('');
    }
  };

  const handleDisconnect = async (storeId, storeName) => {
    if (!window.confirm(`Disconnect "${storeName}"? Already imported order history will be preserved.`)) return;
    setError('');
    setNotice('');
    try {
      await api.delete(`/integrations/stores/${storeId}`);
      setNotice(`Disconnected ${storeName}.`);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not disconnect store.');
    }
  };

  const handleShipNow = (order) => {
    try {
      sessionStorage.setItem('securekaro_prefill_order', JSON.stringify({
        receiverName: order.customerName,
        receiverPhone: order.customerPhone,
        receiverAddress: order.shippingAddress,
        city: order.city,
        receiverPincode: order.pincode,
        description: order.itemsSummary,
        amount: order.totalAmount,
        parcelWeight: order.weightKg || 0.5,
        paymentMode: order.paymentMode || 'prepaid',
        externalOrderId: order.externalOrderId,
        externalPlatform: order.platform,
        sellerOrderRef: order.orderNumber
      }));
    } catch (_) {}
    if (onNavigate) onNavigate('create-shipment');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Store className="w-6 h-6 text-[#1E56E3]" />
            <span>Store Channels</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Connect Shopify or WooCommerce to fetch all your pending orders, order dates, and addresses automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Notices */}
      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice('')} className="text-emerald-700 hover:text-emerald-900 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError('')} className="text-rose-700 hover:text-rose-900 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Connect Platform Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 flex flex-col justify-between gap-4 shadow-card-designer">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-center shadow-xs shrink-0">
                  <ShopifyLogo className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900">Shopify</h2>
                  <p className="text-[11px] text-slate-500 font-medium">1-Click OAuth or Custom App Token</p>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Auto Sync
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Pull open orders, exact order dates, shipping addresses, item weights, and COD/Prepaid status straight from your Shopify store.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShopifyMode(shopifyOAuthConfigured ? 'oauth' : 'token');
              setShowShopifyModal(true);
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#1E56E3] hover:bg-blue-700 text-white text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Connect Shopify Store</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 flex flex-col justify-between gap-4 shadow-card-designer">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-center shadow-xs shrink-0 px-1">
                  <WooCommerceLogo className="w-9 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900">WooCommerce</h2>
                  <p className="text-[11px] text-slate-500 font-medium">WordPress REST API Keys</p>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200">
                Instant
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Paste your Store URL, Consumer Key, and Consumer Secret from WooCommerce → Settings → Advanced → REST API to fetch all processing orders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowWooModal(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Connect WooCommerce</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Connected Stores */}
      {stores.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/90 p-5 space-y-3">
          <h3 className="text-sm font-black text-slate-900">Connected Stores ({stores.length})</h3>
          <div className="divide-y divide-slate-100">
            {stores.map((s) => (
              <div key={s._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-extrabold text-slate-900 truncate">{s.storeName || s.storeDomain}</span>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                      s.platform === 'shopify'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-violet-50 text-violet-700 border-violet-200'
                    }`}>
                      {s.platform}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {s.storeDomain} · {s.totalOrdersImported || 0} orders imported · Last sync: {formatOrderDate(s.lastSyncedAt)}
                  </p>
                  {s.lastSyncError && (
                    <p className="text-[11px] text-rose-600 font-semibold mt-0.5">Last error: {s.lastSyncError}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={syncingId === s._id}
                    onClick={() => handleSyncStore(s._id, s.storeName || s.storeDomain)}
                    className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E56E3] border border-blue-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingId === s._id ? 'animate-spin' : ''}`} />
                    <span>{syncingId === s._id ? 'Syncing...' : 'Sync Orders'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDisconnect(s._id, s.storeName || s.storeDomain)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer transition"
                    title="Disconnect store"
                    aria-label="Disconnect store"
                  >
                    <Unlink className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Fetched Store Orders Table */}
      <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-[#1E56E3]" />
              <span>Fetched Store Orders ({orders.length})</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Orders stay safely here until you click Ship Now — your wallet is never charged automatically.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'shopify', label: 'Shopify' },
              { id: 'woocommerce', label: 'WooCommerce' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPlatformFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  platformFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-12 flex items-center justify-center text-slate-500 text-xs font-semibold gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#1E56E3]" />
            <span>Loading store orders...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Package className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No fetched orders yet</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Connect your Shopify or WooCommerce store above and click Sync Orders to bring in all open orders with their order dates.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Order &amp; Date</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => (
                  <tr key={ord._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-extrabold text-slate-900">{ord.orderNumber || ord.externalOrderId}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Calendar className="w-3 h-3" />
                        <span>{formatOrderDate(ord.orderDate)}</span>
                      </div>
                      <span className="inline-block mt-1 text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        {ord.platform}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-[210px]">
                      <div className="font-bold text-slate-800 truncate">{ord.customerName}</div>
                      <div className="text-[11px] text-slate-500 truncate">{ord.customerPhone || 'No phone'}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {[ord.city, ord.pincode].filter(Boolean).join(' - ') || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      <div className="text-slate-700 truncate" title={ord.itemsSummary}>{ord.itemsSummary}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{ord.weightKg || 0.5} kg</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-black text-slate-900 font-mono">
                        ₹{Number(ord.totalAmount || 0).toLocaleString('en-IN')}
                      </div>
                      <span className={`inline-block mt-0.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        ord.paymentMode === 'cod'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}>
                        {ord.paymentMode}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {ord.importedShipmentId ? (
                        <span className="text-[11px] font-bold text-emerald-700">Booked: {ord.importedShipmentId}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleShipNow(ord)}
                          className="px-3 py-1.5 rounded-xl bg-[#1E56E3] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition"
                        >
                          Ship Now
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Shopify Connect Modal (portaled to body so backdrop covers sidebar & header cleanly) */}
      {showShopifyModal && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setShowShopifyModal(false); }}
        >
          <form onSubmit={handleShopifySubmit} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center shadow-xs">
                  <ShopifyLogo className="w-5.5 h-5.5" />
                </div>
                <h3 className="text-base font-black text-slate-900">Connect Shopify Store</h3>
              </div>
              <button type="button" onClick={() => setShowShopifyModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setShopifyMode('oauth')}
                className={`py-1.5 rounded-lg cursor-pointer transition ${shopifyMode === 'oauth' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
              >
                1-Click OAuth
              </button>
              <button
                type="button"
                onClick={() => setShopifyMode('token')}
                className={`py-1.5 rounded-lg cursor-pointer transition ${shopifyMode === 'token' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
              >
                Access Token
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Shopify Store Domain</label>
              <input
                type="text"
                required
                value={shopifyDomain}
                onChange={(e) => setShopifyDomain(e.target.value)}
                placeholder="yourbrand.myshopify.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
              />
            </div>

            {shopifyMode === 'token' && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                  <span>Admin API Access Token</span>
                </label>
                <input
                  type="password"
                  required
                  value={shopifyToken}
                  onChange={(e) => setShopifyToken(e.target.value)}
                  placeholder="shpat_..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
                />
                <p className="text-[11px] text-slate-500">Encrypted with AES-256 before storing. Never shown again.</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#1E56E3] hover:bg-blue-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
              <span>{shopifyMode === 'oauth' ? 'Authorize with Shopify' : 'Verify & Fetch Orders'}</span>
            </button>
          </form>
        </div>,
        document.body
      )}

      {/* WooCommerce Connect Modal (portaled to body so backdrop covers sidebar & header cleanly) */}
      {showWooModal && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setShowWooModal(false); }}
        >
          <form onSubmit={handleWooSubmit} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center shadow-xs px-1">
                  <WooCommerceLogo className="w-7 h-5" />
                </div>
                <h3 className="text-base font-black text-slate-900">Connect WooCommerce</h3>
              </div>
              <button type="button" onClick={() => setShowWooModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition"><X className="w-5 h-5" /></button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Store Name (Optional)</label>
                <input
                  type="text"
                  value={wooName}
                  onChange={(e) => setWooName(e.target.value)}
                  placeholder="My Brand Store"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">HTTPS Store URL</label>
                <input
                  type="url"
                  required
                  value={wooUrl}
                  onChange={(e) => setWooUrl(e.target.value)}
                  placeholder="https://mybrand.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Consumer Key</label>
                <input
                  type="text"
                  required
                  value={wooKey}
                  onChange={(e) => setWooKey(e.target.value)}
                  placeholder="ck_..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Consumer Secret</label>
                <input
                  type="password"
                  required
                  value={wooSecret}
                  onChange={(e) => setWooSecret(e.target.value)}
                  placeholder="cs_..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Keys are encrypted with AES-256 and never exposed back to the browser.</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>Verify &amp; Fetch Orders</span>
            </button>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
}
