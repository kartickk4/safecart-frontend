import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, Eye, ChevronLeft, ChevronRight, ChevronDown, Plus, Camera, RotateCcw, Printer, FileText } from 'lucide-react';
import { shipmentAPI, downloadShippingLabel } from '../services/api';
import QrScannerModal from '../components/QrScannerModal';
import BrandedLabelModal from '../components/BrandedLabelModal';
import { SkeletonLoader, BouncingBall } from '../components/Loaders';
import { formatCarrierName } from '../utils/formatters';

export default function ShipmentsListView({ onSelectShipment, openNewShipmentModal, user, currentRole, isSupplier, onRepeatShipment }) {
  const isMerchant = isSupplier !== undefined
    ? isSupplier
    : (currentRole ? currentRole === 'Supplier' : (user?.role === 'Supplier' || user?.activeRole === 'Supplier'));

  const userScope = user?._id || user?.id || user?.email || 'anon';
  const cacheKey = `securekaro_shipments_${userScope}_${isMerchant ? 'supplier' : 'receiver'}`;

  const [ndrBusyId, setNdrBusyId] = useState(null);
  const [ndrNotice, setNdrNotice] = useState('');
  const [openNdrMenuId, setOpenNdrMenuId] = useState(null);
  const [ndrMenuPos, setNdrMenuPos] = useState(null);
  const ndrMenuRef = useRef(null);

  const toggleNdrMenu = (e, shipmentId) => {
    e.stopPropagation();
    if (openNdrMenuId === shipmentId) {
      setOpenNdrMenuId(null);
      setNdrMenuPos(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 208; // matches Tailwind w-52
    const menuHeight = 190;
    const viewportW = document.documentElement.clientWidth || window.innerWidth;
    const viewportH = document.documentElement.clientHeight || window.innerHeight;
    const spaceBelow = viewportH - rect.bottom;
    const top = spaceBelow < menuHeight + 12 ? Math.max(12, rect.top - menuHeight - 6) : rect.bottom + 6;
    const left = Math.max(12, Math.min(viewportW - menuWidth - 12, rect.right - menuWidth));
    setNdrMenuPos({ top, left });
    setOpenNdrMenuId(shipmentId);
  };

  useEffect(() => {
    if (!openNdrMenuId) return;
    const closeMenu = (ev) => {
      if (ev?.type === 'click' && ndrMenuRef.current?.contains(ev.target)) return;
      setOpenNdrMenuId(null);
      setNdrMenuPos(null);
    };
    document.addEventListener('click', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('resize', closeMenu);
    return () => {
      document.removeEventListener('click', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('resize', closeMenu);
    };
  }, [openNdrMenuId]);

  const hasActiveNdr = (s) => Boolean(s?.ndrStatus && !['None', 'Resolved'].includes(s.ndrStatus));

  const getNdrShortLabel = (s) => {
    if (!s?.ndrStatus) return 'NDR';
    if (s.ndrStatus === 'Buyer_Rescheduled') return 'Rescheduled';
    if (s.ndrStatus === 'RTO_Initiated') return 'RTO Requested';
    const match = String(s.ndrStatus).match(/(\d+)$/);
    return match ? `NDR Attempt ${match[1]}` : 'NDR Action';
  };

  const handleSellerNdrAction = async (shipmentId, mode) => {
    if (mode === 'rto') {
      const confirmed = window.confirm(
        `Approve RTO for ${shipmentId}?\n\nThe parcel will be returned to origin and return freight charges may apply.`
      );
      if (!confirmed) return;
    }
    setOpenNdrMenuId(null);
    setNdrMenuPos(null);
    setNdrBusyId(`${shipmentId}:${mode}`);
    setNdrNotice('');
    try {
      if (mode === 'send-link') {
        const res = await shipmentAPI.triggerNdrAlert(shipmentId, 'Delivery attempt failed — buyer reschedule requested');
        setNdrNotice(res.data?.message || `NDR link sent for ${shipmentId}`);
      } else {
        const res = await shipmentAPI.submitNdrAction(shipmentId, { action: mode });
        if (!res.data?.success || res.data?.courierSynced === false) {
          setNdrNotice(res.data?.error || res.data?.courierMessage || `Courier did not confirm '${mode}' for ${shipmentId}`);
          return;
        }
        setNdrNotice(
          res.data?.courierMessage
            ? `${res.data.message} (${res.data.courierMessage})`
            : (res.data?.message || `NDR action '${mode}' submitted for ${shipmentId}`)
        );
        setShipments((prev) => prev.map((s) => (
          s.shipmentId === shipmentId
            ? { ...s, ndrStatus: res.data?.ndrStatus || (mode === 'rto' ? 'RTO_Initiated' : 'Buyer_Rescheduled') }
            : s
        )));
      }
    } catch (err) {
      setNdrNotice(err.response?.data?.error || err.response?.data?.courierMessage || `Failed to run NDR action for ${shipmentId}`);
    } finally {
      setNdrBusyId(null);
    }
  };

  // Legacy dummy / mock tracking IDs blacklist
  const isDummyShipment = (s) => {
    if (!s) return true;
    const dummySet = new Set([
      'SPL-1404-M', 'SPL-3809-Y', 'SPL-6119-I', 'SPL-9912-N', 'SPL-4257-Z',
      'SPL-5856-B', 'SPL-2808-B', 'SPL-3461-L', 'SPL-6587-P', 'SPL-5402-V',
      'SPL-4318-N', 'SPL-2055-C', 'SPL-5396-U', 'SPL-6386-T', 'SPL-4433-J',
      'SPL-6186-E', 'SPL-3158-U', 'SPL-4327-Z', 'SPL-3243-U', 'SPL-4285-D',
      'SPL-6284-R', 'SPL-7845-D', 'SPL-3146-B'
    ]);
    if (s.shipmentId && dummySet.has(s.shipmentId.toUpperCase())) return true;
    if (s.isDemo || s.demo || s.isSample) return true;
    return false;
  };

  const [shipments, setShipments] = useState(() => {
    try {
      const key = `securekaro_shipments_${userScope}_${isMerchant ? 'supplier' : 'receiver'}`;
      const cached = localStorage.getItem(key) || sessionStorage.getItem(key);
      if (!cached) return [];
      const parsed = JSON.parse(cached);
      return Array.isArray(parsed) ? parsed.filter(s => !isDummyShipment(s)) : [];
    } catch (_) {
      return [];
    }
  });
  const [loading, setLoading] = useState(() => {
    try {
      const key = `securekaro_shipments_${userScope}_${isMerchant ? 'supplier' : 'receiver'}`;
      const hasCache = localStorage.getItem(key) || sessionStorage.getItem(key);
      return !hasCache;
    } catch (_) {
      return false;
    }
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeTab, setActiveTab] = useState('All'); // 'All' | 'Held' | 'Released' | 'Disputed'
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [selectedShipmentForQr, setSelectedShipmentForQr] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [showBulkLabelModal, setShowBulkLabelModal] = useState(false);
  const [bulkCourierDownloading, setBulkCourierDownloading] = useState(false);
  const rowsPerPage = 8;

  const exitSelectionMode = () => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  };

  const handleBulkCourierLabels = async () => {
    const selected = shipments.filter((item) => selectedIds.has(item.shipmentId));
    if (!selected.length || bulkCourierDownloading) return;
    setBulkCourierDownloading(true);
    try {
      for (let i = 0; i < selected.length; i += 1) {
        const item = selected[i];
        await downloadShippingLabel(item.shipmentId, item.shippingLabelUrl);
        if (i < selected.length - 1) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
    } catch (err) {
      alert(err?.response?.data?.error || 'Could not download one or more courier labels.');
    } finally {
      setBulkCourierDownloading(false);
    }
  };

  const toggleSelectId = (id) => {
    if (!id) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleQrScanSuccess = async ({ token, shipmentId: scannedId, rawText }) => {
    try {
      let targetShipment = null;
      if (token) {
        const res = await shipmentAPI.publicQrGetInfo(token);
        if (res.data?.shipmentId) {
          targetShipment = shipments.find(s => s.shipmentId === res.data.shipmentId) || res.data;
        }
      }
      if (!targetShipment && scannedId) {
        targetShipment = shipments.find(s => s.shipmentId === scannedId) || { shipmentId: scannedId };
      }
      if (targetShipment && onSelectShipment) {
        onSelectShipment(targetShipment);
      }
    } catch (e) {
      console.warn('QR scan match error in list:', e);
      if (scannedId && onSelectShipment) {
        onSelectShipment({ shipmentId: scannedId });
      }
    }
  };

  const fetchShipments = async (silent = false, bypassCache = false) => {
    const hasCache = localStorage.getItem(cacheKey) || sessionStorage.getItem(cacheKey);
    if (!hasCache && !silent) {
      setLoading(true);
    } else {
      setIsSyncing(true);
    }
    try {
      const role = isMerchant ? 'Supplier' : 'Receiver';
      const res = await shipmentAPI.getShipments(role, bypassCache ? { noCache: true } : {});
      if (Array.isArray(res.data)) {
        const cleanList = res.data.filter(s => !isDummyShipment(s));
        setShipments(cleanList);
        sessionStorage.setItem(cacheKey, JSON.stringify(cleanList));
        try {
          localStorage.setItem(cacheKey, JSON.stringify(cleanList));
        } catch (_) { }
      } else {
        setShipments([]);
      }
    } catch (err) {
      console.error('Error fetching shipments:', err);
    } finally {
      setLoading(false);
      setIsSyncing(false);
    }
  };

  // Real-time synchronization when a shipment is created or refreshed anywhere in the app
  useEffect(() => {
    const handleShipmentUpdated = (e) => {
      const newShipment = e.detail?.newShipment;
      if (newShipment && newShipment.shipmentId) {
        setShipments(prev => {
          const filtered = prev.filter(s => s && s.shipmentId !== newShipment.shipmentId);
          const updated = [newShipment, ...filtered];
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(updated));
            localStorage.setItem(cacheKey, JSON.stringify(updated));
          } catch (_) { }
          return updated;
        });
        setCurrentPage(1);
        setActiveTab('All');
        // Silently sync full data from server with cache bypass
        fetchShipments(true, true);
      }
    };

    const handleStatusChanged = (e) => {
      const { shipmentId: targetId, updates } = e.detail || {};
      if (targetId && updates) {
        setShipments(prev => {
          const updated = prev.map(s =>
            s && String(s.shipmentId).toUpperCase() === String(targetId).toUpperCase()
              ? { ...s, ...updates }
              : s
          );
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(updated));
            localStorage.setItem(cacheKey, JSON.stringify(updated));
          } catch (_) { }
          return updated;
        });
      }
    };

    const handleRefreshEvent = () => {
      fetchShipments(false, true);
    };

    const handleFocus = () => {
      fetchShipments(true, false);
    };

    window.addEventListener('securekaro_shipments_updated', handleShipmentUpdated);
    window.addEventListener('securekaro_shipment_status_changed', handleStatusChanged);
    window.addEventListener('securekaro_refresh_shipments', handleRefreshEvent);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('securekaro_shipments_updated', handleShipmentUpdated);
      window.removeEventListener('securekaro_shipment_status_changed', handleStatusChanged);
      window.removeEventListener('securekaro_refresh_shipments', handleRefreshEvent);
      window.removeEventListener('focus', handleFocus);
    };
  }, [cacheKey, isMerchant]);

  useEffect(() => {
    const timer = setTimeout(() => fetchShipments(), 0);
    return () => clearTimeout(timer);
  }, [userScope, isMerchant]); // re-fetch whenever user or role changes

  const tabCounts = useMemo(() => {
    let held = 0, released = 0, returns = 0, ndr = 0;
    shipments.forEach(s => {
      if (s.status === 'Released') released++;
      else if (['Held', 'In Transit', 'Out for Delivery', 'Pending Pickup', 'Awaiting Payment'].includes(s.status)) held++;
      if ((s.returnStatus && s.returnStatus !== 'None') || s.status?.includes('Return') || s.returnAwbCode) returns++;
      if (hasActiveNdr(s)) ndr++;
    });
    return {
      All: shipments.length,
      Held: held,
      Released: released,
      Returns: returns,
      NDR: ndr
    };
  }, [shipments]);

  const ndrStats = useMemo(() => {
    const activeNdrs = shipments.filter(hasActiveNdr);
    const totalWithNdrHistory = shipments.filter((s) => (Number(s?.ndrAttemptCount) || 0) > 0 || hasActiveNdr(s));
    const recoveredCount = totalWithNdrHistory.filter((s) => ['Delivered', 'Released'].includes(s.status)).length;
    const urgentCount = activeNdrs.filter((s) =>
      s.ndrStatus === 'Failed_Attempt_2' ||
      s.ndrStatus === 'Failed_Attempt_3' ||
      s.ndrBuyerActionTaken === 'Fake_Attempt_Reported'
    ).length;
    const rescheduledCount = activeNdrs.filter((s) => s.ndrStatus === 'Buyer_Rescheduled').length;
    const fakeAttemptCount = activeNdrs.filter((s) => s.ndrBuyerActionTaken === 'Fake_Attempt_Reported').length;
    const recoveryRate = totalWithNdrHistory.length > 0
      ? Math.round((recoveredCount / totalWithNdrHistory.length) * 100)
      : 0;
    return { totalActive: activeNdrs.length, urgentCount, rescheduledCount, fakeAttemptCount, recoveryRate };
  }, [shipments]);

  const getNdrUrgencyRank = (item) => {
    if (item.ndrBuyerActionTaken === 'Fake_Attempt_Reported') return 0;
    if (item.ndrStatus === 'Failed_Attempt_3') return 1;
    if (item.ndrStatus === 'Failed_Attempt_2') return 2;
    if (item.ndrStatus === 'Failed_Attempt_1') return 3;
    if (item.ndrStatus === 'Buyer_Rescheduled') return 4;
    if (item.ndrStatus === 'RTO_Initiated') return 5;
    return 6;
  };

  const filtered = shipments.filter(item => {
    const matchesSearch = (item.shipmentId || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.receiverName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.city || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTab = activeTab === 'All' ||
      (activeTab === 'Held' && (item.status === 'Awaiting Payment' || item.status === 'Pending Pickup' || item.status === 'In Transit')) ||
      (activeTab === 'Released' && item.status === 'Released') ||
      (activeTab === 'Returns' && ((item.returnStatus && item.returnStatus !== 'None') || item.status?.includes('Return') || item.returnAwbCode)) ||
      (activeTab === 'NDR' && hasActiveNdr(item));
    return matchesSearch && matchesTab;
  });

  if (activeTab === 'NDR') {
    filtered.sort((a, b) => getNdrUrgencyRank(a) - getNdrUrgencyRank(b));
  }

  const totalPages = Math.ceil(filtered.length / rowsPerPage) || 1;
  const paginated = filtered.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  return (
    <div className="px-4 pt-6 pb-8 md:p-8 max-w-7xl mx-auto space-y-5 md:space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">
            {isMerchant ? 'Shipment Management' : 'My Orders & Packages'}
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            {isMerchant
              ? 'View, track, and manage all your delivery-protected parcel shipments.'
              : 'Track your incoming parcels, delivery status, and protected order transactions.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          {/* Scan QR button for Buyers/Receivers */}
          {!isMerchant && (
            <button
              onClick={() => setShowQrScanner(true)}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-extrabold shadow-md shadow-emerald-500/20 transition inline-flex items-center gap-2 w-fit group active:scale-95"
            >
              <Camera className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span>Scan In-Box QR</span>
            </button>
          )}

          {/* Fixed Bulk Label Buttons for Merchants/Suppliers */}
          {isMerchant && (
            <div className="inline-flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                disabled={bulkCourierDownloading}
                onClick={() => {
                  if (!selectionMode || selectedIds.size === 0) {
                    setSelectionMode(true);
                    return;
                  }
                  handleBulkCourierLabels();
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold shadow-md shadow-slate-900/15 transition inline-flex items-center gap-1.5 active:scale-95 cursor-pointer"
                title={selectionMode ? 'Open selected official courier shipping label PDFs' : 'Select orders to print Courier Labels'}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {bulkCourierDownloading
                    ? 'Opening...'
                    : selectionMode && selectedIds.size > 0
                      ? `Courier Labels (${selectedIds.size})`
                      : 'Courier Labels'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!selectionMode || selectedIds.size === 0) {
                    setSelectionMode(true);
                    return;
                  }
                  setShowBulkLabelModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition inline-flex items-center gap-1.5 active:scale-95 cursor-pointer"
                title={selectionMode ? 'Open QR Label & Mascot Studio for selected orders' : 'Select orders to print QR Labels'}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>
                  {selectionMode && selectedIds.size > 0
                    ? `QR Labels (${selectedIds.size})`
                    : 'QR Labels'}
                </span>
              </button>
              {selectionMode && (
                <button
                  type="button"
                  onClick={exitSelectionMode}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition cursor-pointer"
                  title="Clear selection"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Container Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4 sm:space-y-6">
        {/* Filter Tabs & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          {/* Segmented Tab Bar */}
          <div className="bg-slate-100/90 p-1 rounded-2xl flex items-center gap-1 text-xs font-bold text-slate-600 overflow-x-auto no-scrollbar border border-slate-200/80 shadow-inner shrink-0">
            {[
              { key: 'All', label: 'All Orders' },
              { key: 'Held', label: 'In Transit' },
              { key: 'Released', label: 'Settled' },
              { key: 'Returns', label: 'Returns' },
              ...(isMerchant ? [{ key: 'NDR', label: 'NDR Alerts' }] : [])
            ].map(tab => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => { setActiveTab(tab.key); setCurrentPage(1); }}
                  className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all text-xs font-bold flex items-center gap-1.5 btn-press cursor-pointer ${isActive
                    ? 'bg-white text-[#1E56E3] shadow-sm shadow-slate-900/5 font-extrabold scale-[1.01]'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                >
                  <span>{tab.label}</span>
                  <span className={`text-[9.5px] font-black px-1.5 py-0.2 rounded-full font-mono tabular-nums ${isActive ? 'bg-blue-50 text-[#1E56E3]' : 'bg-slate-200/80 text-slate-600'
                    }`}>
                    {tabCounts[tab.key] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by ID, name, route..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
          </div>
        </div>

        {/* ── NDR Command Center Summary Strip (shown only on NDR Alerts tab) ── */}
        {isMerchant && activeTab === 'NDR' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
            <div className="p-3.5 rounded-[18px] bg-[#F4F7FC] border border-slate-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active NDRs</div>
              <div className="text-xl font-black text-slate-900 tabular-nums mt-0.5">{ndrStats.totalActive}</div>
            </div>
            <div className="p-3.5 rounded-[18px] bg-rose-50/80 border border-rose-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Urgent (2–3 / Fake)</div>
              <div className="text-xl font-black text-rose-700 tabular-nums mt-0.5">{ndrStats.urgentCount}</div>
            </div>
            <div className="p-3.5 rounded-[18px] bg-blue-50/80 border border-blue-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#1E56E3]">Buyer Responded</div>
              <div className="text-xl font-black text-[#1E56E3] tabular-nums mt-0.5">{ndrStats.rescheduledCount}</div>
            </div>
            <div className="p-3.5 rounded-[18px] bg-emerald-50/80 border border-emerald-200/80">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Recovery Rate</div>
              <div className="text-xl font-black text-emerald-700 tabular-nums mt-0.5">{ndrStats.recoveryRate}%</div>
            </div>
          </div>
        )}

        {/* ── MOBILE CARD LIST VIEW (block md:hidden) ── */}
        <div className="block md:hidden space-y-3">
          {loading && shipments.length === 0 ? (
            <SkeletonLoader type="shipment" count={3} />
          ) : paginated.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              <BouncingBall size="md" className="mx-auto mb-3" />
              <p className="font-bold text-slate-600 text-sm">
                {isMerchant ? 'No shipments found' : 'No orders or packages found'}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {isMerchant
                  ? 'Create a shipment to start tracking parcels with delivery protection.'
                  : 'Any parcel shipments dispatched to your mobile number will appear here.'}
              </p>
            </div>
          ) : (
            paginated.map((item, idx) => (
              <div
                key={item.shipmentId || idx}
                onClick={() => onSelectShipment(item)}
                className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:border-blue-400 hover:shadow-md transition active:scale-[0.99] cursor-pointer space-y-2.5"
              >
                {/* Line 1: Checkbox (Merchant in selection mode) + ID & Protection Status */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {isMerchant && selectionMode && (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(item.shipmentId)}
                        onChange={() => toggleSelectId(item.shipmentId)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Select ${item.shipmentId} for label printing`}
                        className="w-4 h-4 rounded border-slate-300 text-[#1E56E3] focus:ring-[#1E56E3] cursor-pointer shrink-0"
                      />
                    )}
                    <span className="font-mono font-bold tabular-nums text-xs text-[#1E56E3] tracking-tight truncate">
                      {item.shipmentId}
                    </span>
                  </div>
                  <div>{renderProtectionBadge(item.status)}</div>
                </div>

                {/* Line 2: Recipient / Sender Name & Amount */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 text-sm truncate">
                    {isMerchant ? (item.receiverName || 'Buyer') : (item.senderName || 'Merchant')}
                  </span>
                  <span className="font-mono font-black tabular-nums text-slate-900 text-sm shrink-0">
                    ₹{item.amount ? Number(item.amount).toLocaleString('en-IN') : '0'}
                  </span>
                </div>

                {/* Line 3: Route & Carrier */}
                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span className="truncate">{item.city || 'Domestic'}</span>
                  <span className="text-slate-700 font-bold shrink-0 ml-2">
                    {formatCarrierName(item.carrierName || item.carrierPartner || item.carrierSlug || item.pickupCarrier)}
                  </span>
                </div>

                {/* Line 4: Delivery Badge & Actions */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>{renderDeliveryBadge(item.status)}</div>
                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {!isMerchant && ['In Transit', 'Out for Delivery', 'Delivered', 'Reached Destination Hub'].includes(item.status) && (
                      <button
                        onClick={() => {
                          setSelectedShipmentForQr(item);
                          setShowQrScanner(true);
                        }}
                        className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px] rounded-lg border border-emerald-200 inline-flex items-center gap-1 transition active:scale-95"
                      >
                        <Camera className="w-3 h-3" />
                        <span>QR</span>
                      </button>
                    )}
                    {isMerchant && hasActiveNdr(item) && (
                      <button
                        type="button"
                        onClick={(e) => toggleNdrMenu(e, item.shipmentId)}
                        disabled={Boolean(ndrBusyId)}
                        className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[10px] rounded-lg border border-amber-200 inline-flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                      >
                        <span>{ndrBusyId?.startsWith(`${item.shipmentId}:`) ? 'Working...' : 'NDR'}</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    )}
                    {isMerchant && !hasActiveNdr(item) && onRepeatShipment && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRepeatShipment(item);
                        }}
                        className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-[#1E56E3] font-bold text-[10px] rounded-lg border border-blue-200 inline-flex items-center gap-1 transition active:scale-95 cursor-pointer"
                        title="Duplicate and ship another parcel to this recipient"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Ship Again</span>
                      </button>
                    )}
                    <button
                      onClick={() => onSelectShipment(item)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#1E56E3] font-bold text-[10px] rounded-lg transition inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View</span>
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* ── DESKTOP TABLE VIEW (hidden md:block) ── */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400 tracking-wider">
                {isMerchant && selectionMode && (
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={paginated.length > 0 && paginated.every((item) => selectedIds.has(item.shipmentId))}
                      onChange={() => {
                        const pageIds = paginated.map((item) => item.shipmentId).filter(Boolean);
                        const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (allSelected) pageIds.forEach((id) => next.delete(id));
                          else pageIds.forEach((id) => next.add(id));
                          return next;
                        });
                      }}
                      aria-label="Select all shipments on this page"
                      className="w-4 h-4 rounded border-slate-300 text-[#1E56E3] focus:ring-[#1E56E3] cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-3 px-4">Tracking ID</th>
                <th className="py-3 px-4">{isMerchant ? 'Recipient' : 'Sender / Merchant'}</th>
                <th className="py-3 px-4">Shipping Route</th>
                <th className="py-3 px-4">Carrier</th>
                <th className="py-3 px-4">Order Value</th>
                <th className="py-3 px-4">Protection Status</th>
                <th className="py-3 px-4">Delivery Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading && shipments.length === 0 ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-4"><div className="w-24 h-4 bg-slate-100 skeleton-shimmer rounded-md" /></td>
                    <td className="py-4 px-4"><div className="w-28 h-4 bg-slate-100 skeleton-shimmer rounded-md" /></td>
                    <td className="py-4 px-4"><div className="w-36 h-4 bg-slate-100 skeleton-shimmer rounded-md" /></td>
                    <td className="py-4 px-4"><div className="w-20 h-4 bg-slate-100 skeleton-shimmer rounded-md" /></td>
                    <td className="py-4 px-4"><div className="w-16 h-4 bg-slate-100 skeleton-shimmer rounded-md" /></td>
                    <td className="py-4 px-4"><div className="w-20 h-6 bg-slate-100 skeleton-shimmer rounded-full" /></td>
                    <td className="py-4 px-4"><div className="w-20 h-6 bg-slate-100 skeleton-shimmer rounded-full" /></td>
                    <td className="py-4 px-4 text-right"><div className="w-12 h-6 bg-slate-100 skeleton-shimmer rounded-lg ml-auto" /></td>
                  </tr>
                ))
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={isMerchant && selectionMode ? 9 : 8} className="py-12 text-center text-slate-400">
                    <BouncingBall size="md" className="mx-auto mb-3" />
                    <p className="font-bold text-slate-600 text-sm">
                      {isMerchant ? 'No shipments found' : 'No orders or packages found'}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isMerchant
                        ? 'Create a shipment to start tracking parcels with delivery protection.'
                        : 'Any parcel shipments dispatched to your mobile number will appear here automatically.'}
                    </p>
                  </td>
                </tr>
              ) : (
                paginated.map((item, idx) => (
                  <tr
                    key={item.shipmentId || idx}
                    onClick={() => onSelectShipment(item)}
                    className="hover:bg-slate-50/80 transition cursor-pointer"
                  >
                    {isMerchant && selectionMode && (
                      <td className="py-3.5 pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.shipmentId)}
                          onChange={() => toggleSelectId(item.shipmentId)}
                          aria-label={`Select ${item.shipmentId} for label printing`}
                          className="w-4 h-4 rounded border-slate-300 text-[#1E56E3] focus:ring-[#1E56E3] cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="py-3.5 px-4 font-bold text-[#1E56E3]">
                      {item.shipmentId}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {isMerchant ? item.receiverName : (item.senderName || 'Merchant')}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium">
                      {item.city}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-bold">
                      {formatCarrierName(item.carrierName || item.carrierPartner || item.carrierSlug || item.pickupCarrier)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      ₹{item.amount ? Number(item.amount).toLocaleString('en-IN') : '0'}
                    </td>
                    <td className="py-3.5 px-4">
                      {renderProtectionBadge(item.status)}
                    </td>
                    <td className="py-3.5 px-4">
                      {hasActiveNdr(item) && !['Delivered', 'Released', 'Cancelled', 'Refunded', 'Returned & Refunded'].includes(item.status) ? (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap ${item.ndrStatus === 'RTO_Initiated'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : item.ndrStatus === 'Buyer_Rescheduled'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          title={item.ndrReason || 'Delivery exception'}
                        >
                          {getNdrShortLabel(item)}
                        </span>
                      ) : (
                        renderDeliveryBadge(item.status)
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {!isMerchant && ['In Transit', 'Out for Delivery', 'Delivered', 'Reached Destination Hub'].includes(item.status) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedShipmentForQr(item);
                              setShowQrScanner(true);
                            }}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px] rounded-lg transition inline-flex items-center gap-1 border border-emerald-200 shadow-2xs group"
                            title="Scan In-Box QR Code"
                          >
                            <Camera className="w-3 h-3 text-emerald-600 group-hover:scale-110 transition-transform" />
                            <span>Scan QR</span>
                          </button>
                        )}
                        {isMerchant && hasActiveNdr(item) && !['Delivered', 'Released', 'Cancelled', 'Refunded', 'Returned & Refunded'].includes(item.status) && (
                          <button
                            type="button"
                            onClick={(e) => toggleNdrMenu(e, item.shipmentId)}
                            disabled={Boolean(ndrBusyId)}
                            className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-[11px] rounded-lg border border-amber-200 transition inline-flex items-center gap-1 shadow-2xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            title={item.ndrReason || 'Manage NDR action'}
                          >
                            <span>{ndrBusyId?.startsWith(`${item.shipmentId}:`) ? 'Working...' : 'NDR'}</span>
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        )}
                        {isMerchant && !hasActiveNdr(item) && onRepeatShipment && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onRepeatShipment(item);
                            }}
                            className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-[#1E56E3] font-bold text-[11px] rounded-lg transition inline-flex items-center gap-1 border border-blue-200 mr-2 shadow-2xs hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                            title="Duplicate and ship another parcel to this recipient"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Ship Again</span>
                          </button>
                        )}
                        <button
                          onClick={() => onSelectShipment(item)}
                          className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 transition"
                          title="View Shipment Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-500 font-medium">
          <span>Showing {paginated.length} of {filtered.length} shipments</span>
          <div className="flex items-center gap-2">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 bg-[#1E56E3] text-white font-bold rounded-lg">{currentPage}</span>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ── IN-BOX QR SCANNER MODAL ── */}
      <QrScannerModal
        isOpen={showQrScanner}
        onClose={() => {
          setShowQrScanner(false);
          setSelectedShipmentForQr(null);
        }}
        onScanSuccess={handleQrScanSuccess}
      />

      {/* ── FLOATING NDR ACTION MENU (never clipped by table scroll) ── */}
      {isMerchant && openNdrMenuId && ndrMenuPos && (() => {
        const activeNdrItem = shipments.find((s) => s.shipmentId === openNdrMenuId);
        if (!activeNdrItem) return null;
        const ndrAttempts = Number(activeNdrItem.ndrAttemptCount) || 0;
        const ndrReasonLower = String(activeNdrItem.ndrReason || '').toLowerCase();
        const suggestRto =
          activeNdrItem.ndrStatus === 'RTO_Initiated' ||
          ndrAttempts >= 3 ||
          ndrReasonLower.includes('refus') ||
          ndrReasonLower.includes('cancel') ||
          ndrReasonLower.includes('fake');
        return createPortal(
          <div
            ref={ndrMenuRef}
            onClick={(e) => e.stopPropagation()}
            style={{ top: `${ndrMenuPos.top}px`, left: `${ndrMenuPos.left}px`, width: '208px' }}
            className="fixed bg-white rounded-xl border border-slate-200 shadow-2xl py-1.5 z-[9999] flex flex-col text-left whitespace-normal"
          >
            <div className="px-3 py-1.5 border-b border-slate-100 space-y-1">
              <span className={`inline-flex px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-wider ${suggestRto ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}>
                {activeNdrItem.ndrStatus === 'RTO_Initiated'
                  ? 'RTO Requested'
                  : activeNdrItem.ndrStatus === 'Buyer_Rescheduled'
                    ? 'Buyer Rescheduled'
                    : suggestRto
                      ? 'Suggest: Approve RTO'
                      : 'Suggest: Reattempt'}
              </span>
              {activeNdrItem.ndrReason && (
                <div className="text-[10px] font-medium text-slate-500 leading-snug break-words">
                  {activeNdrItem.ndrReason}
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={Boolean(ndrBusyId && ndrBusyId.startsWith(`${activeNdrItem.shipmentId}:`))}
              onClick={() => handleSellerNdrAction(activeNdrItem.shipmentId, 'send-link')}
              className="w-full px-3 py-2 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50 text-left cursor-pointer disabled:opacity-50"
            >
              Send NDR Link
            </button>
            <button
              type="button"
              disabled={Boolean(ndrBusyId && ndrBusyId.startsWith(`${activeNdrItem.shipmentId}:`))}
              onClick={() => handleSellerNdrAction(activeNdrItem.shipmentId, 're-attempt')}
              className="w-full px-3 py-2 text-[11px] font-bold text-amber-800 hover:bg-amber-50 text-left cursor-pointer disabled:opacity-50"
            >
              Request Reattempt
            </button>
            <button
              type="button"
              disabled={Boolean(ndrBusyId && ndrBusyId.startsWith(`${activeNdrItem.shipmentId}:`))}
              onClick={() => handleSellerNdrAction(activeNdrItem.shipmentId, 'rto')}
              className="w-full px-3 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-50 text-left cursor-pointer disabled:opacity-50"
            >
              Approve RTO
            </button>
          </div>,
          document.body
        );
      })()}

      {/* ── BULK MULTI-CUSTOMER BRANDED LABEL STUDIO ── */}
      {isMerchant && (
        <BrandedLabelModal
          isOpen={showBulkLabelModal}
          onClose={() => setShowBulkLabelModal(false)}
          shipments={shipments.filter((item) => selectedIds.has(item.shipmentId))}
          user={user}
        />
      )}
    </div>
  );
}

function renderProtectionBadge(status) {
  if (status === 'Awaiting Payment') return <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>Awaiting Payment</span>;
  if (status === 'Released') return <span className="pill-released"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Released</span>;
  if (status === 'Locked') return <span className="pill-disputed"><span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Disputed</span>;
  if (status === 'Cancelled') return <span className="bg-slate-100 text-slate-600 border border-slate-300 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>Cancelled</span>;
  if (status === 'Undelivered') return <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Refunded to Receiver</span>;
  if (status === 'Return Requested' || status === 'Return In Transit') return <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Return Frozen</span>;
  if (status === 'Returned & Refunded') return <span className="bg-purple-100 text-purple-900 border border-purple-300 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>Returned & Refunded</span>;
  return <span className="pill-held"><span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>Protected</span>;
}

function renderDeliveryBadge(status) {
  if (status === 'Awaiting Payment') return <span className="text-amber-600 font-extrabold text-[11px] bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 inline-block">Waiting for Buyer</span>;
  if (status === 'Pending Pickup') return <span className="text-blue-700 font-bold text-[11px] bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 inline-block">Pickup Scheduled</span>;
  if (status === 'Released' || status === 'Delivered') return <span className="pill-delivery-delivered">Delivered</span>;
  if (status === 'Locked') return <span className="pill-delivery-delayed">Disputed</span>;
  if (status === 'Cancelled') return <span className="text-slate-500 font-bold text-[11px]">Cancelled</span>;
  if (status === 'Undelivered') return <span className="text-amber-700 font-bold text-[11px]">Delivery Failed</span>;
  if (status === 'Return Requested') return <span className="text-amber-800 font-bold text-[11px]">Return Requested</span>;
  if (status === 'Return In Transit') return <span className="text-purple-700 font-bold text-[11px]">Reverse Transit</span>;
  if (status === 'Returned & Refunded') return <span className="text-purple-900 font-bold text-[11px]">Return Completed</span>;
  return <span className="pill-delivery-transit">In Transit</span>;
}
