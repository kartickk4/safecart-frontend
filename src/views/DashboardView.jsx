import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  ShieldCheck, Package, Clock, AlertTriangle, TrendingUp, IndianRupee, 
  Search, Filter, ChevronLeft, ChevronRight, CheckCircle2, AlertCircle, 
  ArrowUpRight, ArrowDownRight, Eye, Truck, RotateCcw, Zap, Target,
  DollarSign, Activity, Calendar, Download, RefreshCw, ChevronDown, Check,
  Percent, ShieldAlert, Sparkles, Gift, ArrowRight, FileSpreadsheet, X, Calculator
} from 'lucide-react';
import { Line, Doughnut } from 'react-chartjs-2';
import TaxStatementModal from '../components/TaxStatementModal';
import { formatCarrierName } from '../utils/formatters';
import BulkUploadPanel from '../components/BulkUploadPanel';
import KycVerificationModal from '../components/KycVerificationModal';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { shipmentAPI, notificationAPI, clearApiCache } from '../services/api';
import { MetricCardSkeleton, ShipmentRowSkeleton } from '../components/SkeletonLoader';
import { SpinnerArc, EqualizerBars, TextShimmer } from '../components/Loaders';
import MaskRise from '../components/MaskRise';
import AnimatedNumber, { AnimatedBalance } from '../components/AnimatedNumber';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function DashboardView({ 
  currentRole,
  user,
  onUserUpdate,
  onSelectShipment, 
  openNewShipmentModal, 
  onNavigateRefer, 
  onNavigateRateCalc,
  onNavigateTab
}) {
  const activeRole = currentRole || user?.activeRole || user?.role || localStorage.getItem('securekaro_active_role') || 'Supplier';

  const [shipments, setShipments] = useState(() => {
    try {
      const cached = localStorage.getItem('securekaro_dashboard_shipments_' + activeRole);
      return cached ? JSON.parse(cached) : [];
    } catch (_) { return []; }
  });
  const [activities, setActivities] = useState(() => {
    try {
      const cached = localStorage.getItem('securekaro_dashboard_activities') || sessionStorage.getItem('securekaro_dashboard_activities');
      return cached ? JSON.parse(cached) : [];
    } catch (_) { return []; }
  });
  const [loading, setLoading] = useState(() => {
    try {
      const hasCache = localStorage.getItem('securekaro_dashboard_shipments_' + activeRole);
      return !hasCache;
    } catch (_) { return false; }
  });
  const [isBackgroundSyncing, setIsBackgroundSyncing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterProtection, setFilterProtection] = useState('All');
  const [chartTimeframe, setChartTimeframe] = useState('30d');
  const [currentPage, setCurrentPage] = useState(1);
  const [isTaxModalOpen, setIsTaxModalOpen] = useState(false);
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [activeAnalysisTab, setActiveAnalysisTab] = useState('revenue');

  const [showActionModal, setShowActionModal] = useState(false);
  const [showKycModal, setShowKycModal] = useState(false);
  const [kpiModalCategory, setKpiModalCategory] = useState(null); // null | 'Held' | 'Released' | 'Delivered'

  const pendingActionOrders = useMemo(() => {
    return shipments.filter(s => {
      if (s.returnStatus === 'Requested' || s.status === 'Return Requested') return true;
      if (s.returnType === 'replacement' && s.oldItemReceivedBySupplier && !s.replacementItemDispatched) return true;
      if (s.returnStatus === 'Approved' && !s.returnAwbCode && !s.replacementPickupAwbCode) return true;
      if (s.returnType === 'replacement' && s.replacementApproved && !s.replacementPickupAwbCode && !s.returnAwbCode) return true;
      return false;
    });
  }, [shipments]); // 'revenue' | 'operations' | 'carriers' | 'cohort'
  const [gatewayStatus, setGatewayStatus] = useState(() => {
    try {
      const cached = localStorage.getItem('securekaro_dashboard_gateway') || sessionStorage.getItem('securekaro_dashboard_gateway');
      return cached ? JSON.parse(cached) : {
        currentMonthVolume: 0,
        threshold: 2000000,
        isOverThreshold: false,
        remainingBeforeFee: 2000000,
        feeRate: 0.02,
        monthName: new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })
      };
    } catch (_) {
      return {
        currentMonthVolume: 0,
        threshold: 2000000,
        isOverThreshold: false,
        remainingBeforeFee: 2000000,
        feeRate: 0.02,
        monthName: new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })
      };
    }
  });
  const rowsPerPage = 6;

  const fetchData = async (forceBustCache = false) => {
    const roleKey = activeRole;
    if (forceBustCache) {
      setLoading(true);
      clearApiCache('/shipments');
      try {
        localStorage.removeItem('securekaro_dashboard_shipments_' + roleKey);
      } catch (_) {}
    } else {
      const hasCache = localStorage.getItem('securekaro_dashboard_shipments_' + roleKey);
      if (!hasCache) {
        setLoading(true);
      } else {
        setIsBackgroundSyncing(true);
      }
    }

    try {
      // Phase 1: Critical dashboard shipments with lightweight projection (view=dashboard)
      const shipRes = await shipmentAPI.getShipments({ role: roleKey, view: 'dashboard' });
      if (Array.isArray(shipRes?.data)) {
        setShipments(shipRes.data);
        try {
          localStorage.setItem('securekaro_dashboard_shipments_' + roleKey, JSON.stringify(shipRes.data));
        } catch (_) {}
      }
    } catch (err) {
      console.warn('Dashboard shipments fetch error:', err);
    } finally {
      setLoading(false);
    }

    // Phase 2: Secondary dashboard widgets (audit stream & gateway quota) after critical shipments settle
    try {
      const [notifRes, quotaRes] = await Promise.allSettled([
        notificationAPI.getNotifications(),
        shipmentAPI.getGatewayFeeStatus()
      ]);

      if (notifRes.status === 'fulfilled' && Array.isArray(notifRes.value?.data)) {
        setActivities(notifRes.value.data);
        try {
          localStorage.setItem('securekaro_dashboard_activities', JSON.stringify(notifRes.value.data));
        } catch (_) {}
      }

      if (quotaRes.status === 'fulfilled' && quotaRes.value?.data) {
        setGatewayStatus(quotaRes.value.data);
        try {
          localStorage.setItem('securekaro_dashboard_gateway', JSON.stringify(quotaRes.value.data));
        } catch (_) {}
      }
    } catch (err) {
      console.warn('Dashboard secondary fetch error:', err);
    } finally {
      setIsBackgroundSyncing(false);
    }
  };

  useEffect(() => {
    // Purge any legacy un-namespaced cache that might mix up roles
    try {
      sessionStorage.removeItem('securekaro_dashboard_shipments');
    } catch (_) {}
    const timer = setTimeout(() => fetchData(), 0);
    return () => clearTimeout(timer);
  }, [activeRole]);

  // ==========================================
  // HIGH-EFFICIENCY BUSINESS PERFORMANCE ENGINE
  // ==========================================
  const analytics = useMemo(() => {
    const totalOrders = shipments.length;

    // Financial calculations
    const totalGrossRevenue = shipments.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    
    // Escrow States
    const activePipelineHeldList = shipments.filter(s => 
      s.status === 'Awaiting Payment' || s.status === 'Pending Pickup' || s.status === 'In Transit' || s.status === 'Out for Delivery'
    );
    const activePipelineHeld = activePipelineHeldList.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

    const releasedShipments = shipments.filter(s => s.status === 'Released');
    const totalReleasedRevenue = releasedShipments.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

    const pendingDeliverySignoff = shipments.filter(s => s.status === 'Delivered');
    const pendingSignoffAmount = pendingDeliverySignoff.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

    // Returns & Reverse Logistics Metrics
    const returnOrders = shipments.filter(s => (s.returnStatus && s.returnStatus !== 'None') || s.status?.includes('Return') || s.returnAwbCode);
    const returnAmount = returnOrders.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const returnRate = totalOrders > 0 ? ((returnOrders.length / totalOrders) * 100).toFixed(1) : '0.0';
    const activeReturnsInTransit = returnOrders.filter(s => s.returnStatus === 'In Return Transit' || s.status === 'Return In Transit').length;

    // Rates and Operational Metrics
    const deliveredCount = shipments.filter(s => s.status === 'Delivered' || s.status === 'Released').length;
    const deliverySuccessRate = totalOrders > 0 ? ((deliveredCount / totalOrders) * 100).toFixed(1) : '100.0';

    // Average Order Value (AOV)
    const averageOrderValue = totalOrders > 0 ? Math.round(totalGrossRevenue / totalOrders) : 0;

    // User's Frequently Used Delivery Partners Analysis
    const carrierNameLookup = {
      'DELHIVERY': 'Delhivery Express',
      'BLUEDART': 'BlueDart Logistics',
      'DTDC': 'DTDC Express',
      'EKART': 'Ekart Logistics',
      'INDIAPOST': 'India Post Speed Post',
      'SHADOWFAX': 'Shadowfax Logistics',
      'RAPIDO': 'Rapido Parcel / Express',
      'XPRESSBEES': 'XpressBees',
      'ADD_LATER': 'Self-Assigned / Manual',
      'OTHER': 'Other Carrier'
    };

    const carrierMap = {};
    shipments.forEach(s => {
      let rawSlug = (s.carrierSlug || 'OTHER').trim().toUpperCase();
      if (rawSlug.startsWith('PSF-') || rawSlug.startsWith('SPL-') || rawSlug.startsWith('TRK-')) {
        rawSlug = 'DELHIVERY';
      }
      const displayName = formatCarrierName(s.carrierSlug);

      if (!carrierMap[displayName]) {
        carrierMap[displayName] = { 
          rawSlug,
          displayName, 
          count: 0, 
          revenue: 0, 
          delivered: 0, 
          inTransit: 0,
          returns: 0 
        };
      }
      carrierMap[displayName].count += 1;
      carrierMap[displayName].revenue += (Number(s.amount) || 0);
      if (s.status === 'Released' || s.status === 'Delivered') {
        carrierMap[displayName].delivered += 1;
      } else if (s.status === 'In Transit' || s.status === 'Out for Delivery') {
        carrierMap[displayName].inTransit += 1;
      }
      if ((s.returnStatus && s.returnStatus !== 'None') || s.status?.includes('Return')) {
        carrierMap[displayName].returns += 1;
      }
    });

    const carrierStats = Object.values(carrierMap).map(carrier => ({
      ...carrier,
      usageShare: totalOrders > 0 ? ((carrier.count / totalOrders) * 100).toFixed(1) : '0.0',
      successRate: carrier.count > 0 ? ((carrier.delivered / carrier.count) * 100).toFixed(0) : '100',
      avgTicketValue: carrier.count > 0 ? Math.round(carrier.revenue / carrier.count) : 0
    })).sort((a, b) => b.count - a.count); // Sorted strictly by supplier's actual usage frequency

    // Status distributions
    const statusCounts = {
      awaitingPayment: shipments.filter(s => s.status === 'Awaiting Payment').length,
      pendingPickup: shipments.filter(s => s.status === 'Pending Pickup').length,
      inTransit: shipments.filter(s => s.status === 'In Transit' || s.status === 'Out for Delivery').length,
      delivered: pendingDeliverySignoff.length,
      released: releasedShipments.length,
      returns: returnOrders.length
    };

    // 100% REAL Verified Savings & NDR Recovery (strictly calculated from recorded Shipment fields — zero estimates)
    const activeNonCancelled = shipments.filter(s => s.status !== 'Cancelled');
    const ndrTouchedOrders = activeNonCancelled.filter(
      s => (Number(s.ndrAttemptCount) || 0) > 0 || Boolean(String(s.ndrReason || '').trim())
    );
    const ndrRecoveredOrders = ndrTouchedOrders.filter(
      s => s.status === 'Delivered' || s.status === 'Released'
    );
    const ndrActiveCount = ndrTouchedOrders.filter(
      s => s.status !== 'Delivered' && s.status !== 'Released' && s.ndrStatus !== 'RTO_Initiated'
    ).length;

    const getRecordedFreight = (s) => {
      const val = Number(s.pickupRate) || Number(s.courierDeliveryCharge) || Number(s.deliveryCharge) || 0;
      return Number.isFinite(val) && val > 0 ? val : 0;
    };
    const ndrFreightSaved = parseFloat(
      ndrRecoveredOrders.reduce((sum, s) => sum + getRecordedFreight(s), 0).toFixed(2)
    );

    const cashbackFromOrders = parseFloat(
      activeNonCancelled.reduce((sum, s) => {
        const cb = Number(s.supplierCashbackPaid) || Number(s.supplierCashbackAmount) || 0;
        return sum + (Number.isFinite(cb) && cb > 0 ? cb : 0);
      }, 0).toFixed(2)
    );

    // Rate-comparison savings: strictly (highest real quoted carrier - selected carrier rate) from saved pickupRateComparison
    const rateCompareSaved = parseFloat(
      activeNonCancelled.reduce((sum, s) => {
        const list = Array.isArray(s.pickupRateComparison) ? s.pickupRateComparison : [];
        if (list.length < 2) return sum;
        const rates = list
          .map(q => Number(q?.rate ?? q?.totalCharge ?? q?.freight ?? 0))
          .filter(v => Number.isFinite(v) && v > 0);
        if (rates.length < 2) return sum;
        const maxRate = Math.max(...rates);
        const booked = getRecordedFreight(s) || Math.min(...rates);
        return sum + Math.max(0, maxRate - booked);
      }, 0).toFixed(2)
    );

    const realSavings = {
      ndrTotalCount: ndrTouchedOrders.length,
      ndrRecoveredCount: ndrRecoveredOrders.length,
      ndrActiveCount,
      ndrFreightSaved,
      cashbackFromOrders,
      rateCompareSaved,
      totalVerifiedSaved: parseFloat((ndrFreightSaved + cashbackFromOrders + rateCompareSaved).toFixed(2))
    };

    return {
      totalOrders,
      totalGrossRevenue,
      activePipelineHeld,
      activePipelineHeldCount: activePipelineHeldList.length,
      totalReleasedRevenue,
      releasedCount: releasedShipments.length,
      pendingSignoffAmount,
      pendingSignoffCount: pendingDeliverySignoff.length,
      returnAmount,
      returnCount: returnOrders.length,
      activeReturnsInTransit,
      deliverySuccessRate,
      returnRate,
      averageOrderValue,
      carrierStats,
      statusCounts,
      realSavings
    };
  }, [shipments]);

  // Filter logic
  const filteredShipments = useMemo(() => {
    return shipments.filter(item => {
      const query = searchTerm.toLowerCase();
      const matchesSearch = (item.shipmentId || '').toLowerCase().includes(query) ||
                            (item.receiverName || '').toLowerCase().includes(query) ||
                            (item.carrierSlug || '').toLowerCase().includes(query) ||
                            (item.city || '').toLowerCase().includes(query);
      const matchesEscrow = filterProtection === 'All' || 
                            (filterProtection === 'Held' && (item.status === 'Awaiting Payment' || item.status === 'Pending Pickup' || item.status === 'In Transit' || item.status === 'Out for Delivery')) ||
                            (filterProtection === 'Released' && item.status === 'Released') ||
                            (filterProtection === 'Delivered' && item.status === 'Delivered') ||
                            (filterProtection === 'Returns' && ((item.returnStatus && item.returnStatus !== 'None') || item.status?.includes('Return') || item.returnAwbCode));
      return matchesSearch && matchesEscrow;
    });
  }, [shipments, searchTerm, filterProtection]);

  // Pagination
  const totalPages = Math.ceil(filteredShipments.length / rowsPerPage) || 1;
  const paginatedShipments = useMemo(() => {
    return filteredShipments.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);
  }, [filteredShipments, currentPage]);

  const kpiModalData = useMemo(() => {
    if (!kpiModalCategory) return null;
    const matchers = {
      Held: {
        title: 'Money on Hold',
        subtitle: 'Shipments currently in hold — payment not yet settled to bank',
        emptyText: 'No shipments currently on hold.',
        items: shipments.filter(
          s => s.status === 'Awaiting Payment' || s.status === 'Pending Pickup' || s.status === 'In Transit' || s.status === 'Out for Delivery'
        )
      },
      Released: {
        title: 'Paid in Bank',
        subtitle: 'All orders whose payment has been settled to your bank',
        emptyText: 'No settled payouts yet.',
        items: shipments.filter(s => s.status === 'Released')
      },
      Delivered: {
        title: 'Sign-off Pending',
        subtitle: 'Delivered orders awaiting buyer confirmation sign-off',
        emptyText: 'No orders pending sign-off.',
        items: shipments.filter(s => s.status === 'Delivered')
      }
    };
    const cfg = matchers[kpiModalCategory];
    if (!cfg) return null;
    const totalAmount = cfg.items.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    return { ...cfg, totalAmount };
  }, [kpiModalCategory, shipments]);

  // Trend line chart dynamic configuration
  const lineChartData = useMemo(() => {
    // Generate dates dynamically based on timeframe
    const now = new Date();
    let numPoints = 7;
    let stepDays = 1;

    if (chartTimeframe === '7d') {
      numPoints = 7;
      stepDays = 1;
    } else if (chartTimeframe === '14d') {
      numPoints = 7;
      stepDays = 2;
    } else if (chartTimeframe === '30d') {
      numPoints = 6;
      stepDays = 5;
    } else if (chartTimeframe === '90d') {
      numPoints = 6;
      stepDays = 15;
    }

    const intervals = [];
    for (let i = numPoints - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * stepDays * 24 * 60 * 60 * 1000);
      intervals.push(d);
    }

    const labels = intervals.map((d, index) => {
      if (index === intervals.length - 1) return 'Today';
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    });

    // Calculate actual running cumulative or bucket points based on real shipments
    const hasData = (analytics.totalGrossRevenue || 0) > 0 || (analytics.totalOrders || 0) > 0;

    let heldPoints;
    let releasedPoints;

    if (!hasData) {
      heldPoints = labels.map(() => 0);
      releasedPoints = labels.map(() => 0);
    } else {
      // Calculate real volume for each interval point
      heldPoints = intervals.map((intervalDate) => {
        const endOfDay = new Date(intervalDate);
        endOfDay.setHours(23, 59, 59, 999);
        const endTs = endOfDay.getTime();

        // Orders created on or before this date that were in delivery pipeline
        const activeOrders = shipments.filter(s => {
          const sTime = new Date(s.createdAt || s.updatedAt || Date.now()).getTime();
          return sTime <= endTs && (
            s.status === 'Awaiting Payment' ||
            s.status === 'Pending Pickup' ||
            s.status === 'In Transit' ||
            s.status === 'Out for Delivery' ||
            s.status === 'Delivered'
          );
        });
        return activeOrders.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
      });

      releasedPoints = intervals.map((intervalDate) => {
        const endOfDay = new Date(intervalDate);
        endOfDay.setHours(23, 59, 59, 999);
        const endTs = endOfDay.getTime();

        const settledOrders = shipments.filter(s => {
          const sTime = new Date(s.createdAt || s.updatedAt || Date.now()).getTime();
          return sTime <= endTs && s.status === 'Released';
        });
        return settledOrders.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
      });
    }

    return {
      hasData,
      labels,
      datasets: [
        {
          label: 'In Transit (Protected Funds)',
          data: heldPoints,
          borderColor: '#1E56E3',
          backgroundColor: 'rgba(30, 86, 227, 0.08)',
          fill: true,
          tension: 0.35,
          borderWidth: 2.5,
          pointRadius: 4,
          pointHoverRadius: 6,
        },
        {
          label: 'Paid to Bank (Settled)',
          data: releasedPoints,
          borderColor: '#10B981',
          backgroundColor: 'rgba(16, 185, 129, 0.08)',
          fill: true,
          tension: 0.35,
          borderWidth: 2.5,
          pointRadius: 4,
          pointHoverRadius: 6,
        }
      ]
    };
  }, [chartTimeframe, analytics, shipments]);

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { 
        display: true, 
        position: 'top', 
        align: 'end',
        labels: { boxWidth: 12, usePointStyle: true, font: { size: 11, weight: 'bold' } } 
      },
      tooltip: {
        mode: 'index',
        intersect: false,
        backgroundColor: '#0F172A',
        padding: 12,
        cornerRadius: 10,
        callbacks: {
          label: (context) => `${context.dataset.label}: ₹${Number(context.parsed.y).toLocaleString('en-IN')}`
        }
      }
    },
    scales: {
      x: { 
        grid: { display: false },
        ticks: { font: { size: 11, weight: 'bold' }, color: '#64748B' }
      },
      y: {
        beginAtZero: true,
        grid: { color: '#F1F5F9' },
        ticks: {
          font: { size: 10 },
          color: '#64748B',
          callback: (value) => {
            if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
            if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
            return `₹${value}`;
          }
        }
      }
    }
  };

  // Funnel & Status Doughnut Chart
  const statusDoughnutData = {
    labels: ['Released Payout', 'In Transit', 'Pending Sign-Off', 'Awaiting Pickup', 'Returns'],
    datasets: [
      {
        data: [
          analytics.statusCounts.released || 0,
          analytics.statusCounts.inTransit || 0,
          analytics.statusCounts.delivered || 0,
          ((analytics.statusCounts.pendingPickup || 0) + (analytics.statusCounts.awaitingPayment || 0)) || 0,
          analytics.statusCounts.returns || 0
        ],
        backgroundColor: ['#10B981', '#1E56E3', '#F59E0B', '#64748B', '#D97706'],
        borderWidth: 2,
        borderColor: '#FFFFFF'
      }
    ]
  };

  const statusDoughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: { boxWidth: 10, usePointStyle: true, font: { size: 10, weight: 600 }, padding: 12 }
      }
    }
  };

  if (loading && shipments.length === 0) {
    return (
      <div className="px-4 py-5 md:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="h-8 w-60 skeleton-shimmer rounded-xl"></div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
        <div className="h-48 skeleton-shimmer rounded-3xl"></div>
        <div className="space-y-3">
          <ShipmentRowSkeleton />
          <ShipmentRowSkeleton />
          <ShipmentRowSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-5 md:p-8 space-y-5 md:space-y-8 max-w-7xl mx-auto">
      {/* SUPPLIER EXECUTIVE HEADER & CONTROL BAR (ONE UI 9 VIEWING AREA) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-1 md:pt-3 pb-4 border-b border-slate-200/60 oneui-stagger-1">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/90 text-slate-700 border border-slate-200/75 shadow-2xs">
              Supplier Command Center
            </span>
          </div>
          <h1 className="text-2xl md:text-[1.75rem] font-bold text-slate-900 tracking-tight mt-2 flex items-center gap-2 leading-tight">
            Business Performance &amp; Logistics Analytics
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 font-normal mt-1">
            Real-time cash flow, delivery fulfillment efficiency, and courier settlement metrics.
          </p>
        </div>

        {/* Quick Actions — Pill Row on all screens */}
        <div className="flex items-center gap-2 flex-nowrap overflow-x-auto pb-0.5 pt-1 lg:pt-0">
          {onNavigateRateCalc && (
            <button
              onClick={onNavigateRateCalc}
              title="Compare live carrier shipping rates"
              className="px-3.5 py-2 rounded-full border border-slate-200/80 bg-white/95 hover:bg-white text-slate-800 transition-colors shadow-2xs flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0 btn-press"
            >
              <Calculator className="w-3.5 h-3.5 text-slate-500" />
              <span>Rate Calculator</span>
            </button>
          )}

          <button
            onClick={() => setIsTaxModalOpen(true)}
            title="Open CA-Ready Tax & P&L Statement"
            className="px-3.5 py-2 rounded-full border border-slate-200/80 bg-white/95 hover:bg-white text-slate-800 transition-colors shadow-2xs flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0 btn-press"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
            <span>Tax &amp; P&amp;L</span>
          </button>

          <button
            onClick={() => fetchData(true)}
            title="Refresh Live Analytics Data"
            className="px-3.5 py-2 rounded-full border border-slate-200/80 bg-white/95 hover:bg-white text-slate-700 transition-colors shadow-2xs flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0 btn-press"
          >
            {loading ? <SpinnerArc size="xs" color="text-slate-600" /> : <RefreshCw className="w-3.5 h-3.5 text-slate-500" />}
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* KYC VERIFICATION & COD UPGRADE REMINDER FOR SUPPLIERS */}
      {activeRole === 'Supplier' && user && user.kycTier !== 'full' && user.kycFullStatus !== 'approved' && (() => {
        const isInstantVerified = user.kycStatus === 'verified' || user.kycTier === 'instant';
        const isFullPending = user.kycFullStatus === 'pending_review';
        const isFullRejected = user.kycFullStatus === 'rejected';
        const isRejected = (!isInstantVerified && user.kycStatus === 'rejected') || isFullRejected;
        const isPending = (!isInstantVerified && user.kycStatus === 'pending_review') || isFullPending;

        return (
          <div
            className={`p-4 sm:p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-card-designer oneui-stagger-2 ${
              isRejected
                ? 'bg-rose-50/90 border-rose-200'
                : isPending
                ? 'bg-amber-50/90 border-amber-200'
                : 'bg-blue-50/80 border-blue-200/90'
            }`}
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 ${
                  isRejected
                    ? 'bg-rose-600'
                    : isPending
                    ? 'bg-amber-600'
                    : 'bg-[#1E56E3]'
                }`}
              >
                <ShieldCheck className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                  {isFullPending
                    ? 'Full KYC Under Review (Max 10-12 hrs) — Prepaid Active, COD Pending'
                    : isFullRejected
                    ? 'Full KYC Declined — Action Required to Unlock COD'
                    : isInstantVerified
                    ? 'Instant KYC Active (Prepaid) — Unlock COD with Full KYC'
                    : user.kycStatus === 'rejected'
                    ? 'KYC Verification Rejected — Action Required'
                    : user.kycStatus === 'pending_review'
                    ? 'Identity Verification Under Review'
                    : 'Complete KYC to Book Your First Shipment'}
                </h4>
                <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5">
                  {isFullPending
                    ? 'Your PAN, Udyam/Trade Licence, Bank Passbook & Live Selfie are under admin review (Max 10-12 hrs). You can book Prepaid shipments now.'
                    : isFullRejected
                    ? user.kycFullReviewReason || 'Please re-submit clear PAN, Udyam/Trade Licence, Bank Passbook & Live Selfie to unlock COD.'
                    : isInstantVerified
                    ? 'Prepaid bookings are unlocked. Upload PAN, Udyam/Trade Licence, Bank Passbook & Live Selfie (Max 10-12 hrs review) to unlock COD.'
                    : user.kycStatus === 'rejected'
                    ? user.kycReviewReason || 'Please re-verify your PAN, Aadhaar & pickup address to unlock shipment booking.'
                    : user.kycStatus === 'pending_review'
                    ? 'Your PAN & Aadhaar details are under review. Once approved, you can book your first shipment.'
                    : 'Verify Instant KYC (~60s) for Prepaid orders, or Full KYC (Max 10-12 hrs review) for both COD & Prepaid.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowKycModal(true)}
              className={`px-5 py-2.5 text-white text-xs font-bold rounded-full transition-colors shrink-0 cursor-pointer flex items-center justify-center gap-1.5 btn-press ${
                isRejected
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : isPending
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-[#1E56E3] hover:bg-[#1649CC]'
              }`}
            >
              <span>
                {isFullPending
                  ? 'View 10-12h Review Status'
                  : isFullRejected
                  ? 'Resubmit Full KYC'
                  : isInstantVerified
                  ? 'Unlock COD (Full KYC)'
                  : user.kycStatus === 'rejected'
                  ? 'Re-verify KYC'
                  : user.kycStatus === 'pending_review'
                  ? 'View / Re-submit KYC'
                  : 'Complete KYC Now'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}

      {/* REAL VERIFIED SAVINGS & NDR RECOVERY (Strictly from recorded Shipment fields — zero estimates) */}
      {activeRole === 'Supplier' && analytics.totalOrders > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/85 p-4 sm:p-5 shadow-card-designer">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 tracking-tight">Verified Savings &amp; NDR Recovery</h3>
                <p className="text-[11px] text-slate-500">
                  Calculated strictly from your actual booked orders &amp; recorded courier quotes — no estimates.
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Recorded Savings</span>
              <span className="text-xl font-black font-mono tabular-nums text-emerald-700">
                ₹{analytics.realSavings.totalVerifiedSaved.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">NDRs Recovered</span>
              <p className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                {analytics.realSavings.ndrRecoveredCount}
                <span className="text-xs font-semibold text-slate-400 ml-1">/ {analytics.realSavings.ndrTotalCount} NDRs</span>
              </p>
              <p className="text-[11px] text-emerald-700 font-semibold mt-0.5 tabular-nums">
                ₹{analytics.realSavings.ndrFreightSaved.toLocaleString('en-IN', { maximumFractionDigits: 2 })} return freight avoided
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Courier Compare Saved</span>
              <p className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                ₹{analytics.realSavings.rateCompareSaved.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                vs highest live quote on the same order
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Cashback Credited</span>
              <p className="text-lg font-black font-mono tabular-nums text-slate-900 mt-0.5">
                ₹{analytics.realSavings.cashbackFromOrders.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Sum of cashback paid on active orders
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PENDING RETURN / REFUND / REPLACEMENT ACTION BANNER & POPUP */}
      {pendingActionOrders.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200/90 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center font-bold shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-semibold text-amber-950 flex items-center gap-2">
                <span>Action Required: {pendingActionOrders.length} Pending Return / Replacement Order{pendingActionOrders.length > 1 ? 's' : ''}</span>
              </h4>
              <p className="text-[11px] text-amber-800 truncate mt-0.5">
                Buyers are awaiting your approval or replacement dispatch. Click to review.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowActionModal(true)}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium rounded-lg transition shrink-0 cursor-pointer"
          >
            Review Orders
          </button>
        </div>
      )}

      {/* MODAL POPUP FOR PENDING RETURN ACTIONS (Opens ONLY when user clicks Review Orders) */}
      {showActionModal && pendingActionOrders.length > 0 && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 pb-24 overflow-y-auto select-none"
          onClick={() => setShowActionModal(false)}
        >
          <div 
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-amber-200 space-y-4 animate-in fade-in zoom-in-95 duration-200 max-h-[85vh] overflow-y-auto my-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Pending Return Actions ({pendingActionOrders.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Buyer refund or replacement orders waiting for your action.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowActionModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg cursor-pointer"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {pendingActionOrders.map((order) => {
                let badgeText;
                let badgeColor;
                let actionPrompt;
                if (order.returnType === 'replacement') {
                  if (order.oldItemReceivedBySupplier && !order.replacementItemDispatched) {
                    badgeText = 'Old Item Received';
                    badgeColor = 'bg-teal-100 text-teal-800 border-teal-200';
                    actionPrompt = 'Dispatch Replacement Parcel Now (No photo required)';
                  } else if (order.replacementApproved) {
                    badgeText = 'Replacement Approved';
                    badgeColor = 'bg-amber-100 text-amber-800 border-amber-200';
                    actionPrompt = 'Book Reverse Pickup (Shadowfax ₹0 RTO)';
                  } else {
                    badgeText = 'Replacement Requested';
                    badgeColor = 'bg-blue-100 text-blue-800 border-blue-200';
                    actionPrompt = 'Review Replacement Request';
                  }
                } else if (order.returnType === 'partial_discount') {
                  badgeText = 'Partial Refund / Discount';
                  badgeColor = 'bg-purple-100 text-purple-800 border-purple-200';
                  actionPrompt = 'Review Defect & Make Offer';
                } else {
                  badgeText = 'Full Refund Requested';
                  badgeColor = 'bg-rose-100 text-rose-800 border-rose-200';
                  actionPrompt = 'Approve Return & Reverse Pickup';
                }

                return (
                  <div
                    key={order._id || order.shipmentId}
                    onClick={() => {
                      setShowActionModal(false);
                      onSelectShipment(order);
                    }}
                    className="p-3.5 rounded-2xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200/80 hover:border-blue-300 transition cursor-pointer flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-slate-900">{order.shipmentId}</span>
                        <span className={'text-[10px] font-bold px-2 py-0.5 rounded-full border ' + badgeColor}>
                          {badgeText}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 truncate mt-0.5">
                        {order.description} · <strong className="text-slate-900 font-mono">₹{order.amount}</strong>
                      </div>
                      <div className="text-[11px] text-blue-600 font-medium mt-1 group-hover:underline flex items-center gap-1">
                        <span>{actionPrompt}</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[11px] text-slate-400">
                Smart routing applies automatically to reverse & replacement shipments.
              </span>
              <button
                onClick={() => setShowActionModal(false)}
                className="text-xs text-slate-500 hover:text-slate-800 font-semibold px-3 py-1.5 cursor-pointer"
              >
                Review Later
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* 4 PRIMARY EXECUTIVE KPI CARDS (Asymmetric Cockpit Hierarchy) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
        {/* KPI 1: Primary Hold Anchor */}
        <button
          type="button"
          onClick={() => setKpiModalCategory('Held')}
          className="text-left surface-card p-4 sm:p-5 border-blue-200/90 ring-1 ring-blue-500/10 shadow-card-hover press-spring cursor-pointer flex flex-col justify-between oneui-stagger-1"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5 w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">Money on hold</span>
            <ShieldCheck className="w-4 h-4 text-[#1E56E3] shrink-0" />
          </div>
          <div className="w-full">
            <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight font-mono tabular-nums truncate">
              <MaskRise clip delay={60}>
                <AnimatedBalance value={analytics.activePipelineHeld} decimals={0} />
              </MaskRise>
            </h3>
            <div className="flex items-center justify-between gap-1.5 mt-1.5 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[#1E56E3] font-semibold bg-blue-50 px-1.5 py-0.5 rounded font-mono tabular-nums">
                  {analytics.activePipelineHeldCount} orders
                </span>
                <span className="hidden sm:inline">in transit</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </div>
          </div>
        </button>

        {/* KPI 2: Realized / Payout Revenue */}
        <button
          type="button"
          onClick={() => setKpiModalCategory('Released')}
          className="text-left surface-card p-4 sm:p-5 shadow-card-hover press-spring cursor-pointer flex flex-col justify-between oneui-stagger-2"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5 w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">Paid in bank</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <div className="w-full">
            <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight font-mono tabular-nums truncate">
              <MaskRise clip delay={120}>
                <AnimatedBalance value={analytics.totalReleasedRevenue} decimals={0} />
              </MaskRise>
            </h3>
            <div className="flex items-center justify-between gap-1.5 mt-1.5 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded font-mono tabular-nums">
                  {analytics.releasedCount} payouts
                </span>
                <span className="hidden sm:inline">settled</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </div>
          </div>
        </button>

        {/* KPI 3: Fulfillment Success Rate */}
        <div className="surface-card p-4 sm:p-5 shadow-card-hover flex flex-col justify-between oneui-stagger-3">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">Fulfillment rate</span>
            <Target className="w-4 h-4 text-slate-500 shrink-0" />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight font-mono tabular-nums truncate">
              <MaskRise clip delay={180}>
                <span className="flex items-center">
                  <AnimatedNumber value={analytics.deliverySuccessRate} />%
                </span>
              </MaskRise>
            </h3>
            <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500 flex-wrap">
              <span className="text-slate-700 font-semibold bg-slate-100 px-1.5 py-0.5 rounded font-mono tabular-nums">
                {analytics.totalOrders} total
              </span>
              <span className="hidden sm:inline">delivered</span>
            </div>
          </div>
        </div>

        {/* KPI 4: Pending Buyer Confirmations */}
        <button
          type="button"
          onClick={() => setKpiModalCategory('Delivered')}
          className="text-left surface-card p-4 sm:p-5 shadow-card-hover press-spring cursor-pointer flex flex-col justify-between oneui-stagger-4"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5 w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 truncate">Sign-off pending</span>
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          </div>
          <div className="w-full">
            <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight font-mono tabular-nums truncate">
              <MaskRise clip delay={240}>
                <AnimatedBalance value={analytics.pendingSignoffAmount} decimals={0} />
              </MaskRise>
            </h3>
            <div className="flex items-center justify-between gap-1.5 mt-1.5 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-amber-800 font-semibold bg-amber-50 px-1.5 py-0.5 rounded font-mono tabular-nums">
                  {analytics.pendingSignoffCount} parcels
                </span>
                <span className="hidden sm:inline">in review</span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </div>
          </div>
        </button>
      </div>

      {/* SECONDARY OPERATIONAL TELEMETRY STRIP (Unified Cockpit Bar) */}
      <div className="surface-card grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-slate-200/70 overflow-hidden">
        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-slate-500">In transit</p>
            <p className="text-sm sm:text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">{analytics.statusCounts.inTransit} parcels</p>
          </div>
          <Truck className="w-4 h-4 text-[#1E56E3] shrink-0" />
        </div>

        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Return rate</p>
            <p className="text-sm sm:text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
              {analytics.returnRate}% <span className="text-xs font-medium text-slate-500">({analytics.returnCount})</span>
            </p>
          </div>
          <RotateCcw className="w-4 h-4 text-amber-600 shrink-0" />
        </div>

        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Returns in transit</p>
            <p className="text-sm sm:text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">{analytics.activeReturnsInTransit} parcels</p>
          </div>
          <Truck className="w-4 h-4 text-slate-500 shrink-0" />
        </div>

        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Settlement speed</p>
            <p className="text-sm sm:text-base font-bold text-emerald-700 font-mono tabular-nums mt-0.5">&lt; 4 hours</p>
          </div>
          <Percent className="w-4 h-4 text-emerald-600 shrink-0" />
        </div>
      </div>

      {/* ── OPERATIONS HUB ── */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-blue-100"></span>
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
              Operations Hub · Quick Actions
            </h4>
          </div>
          <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200/60 hidden sm:inline-block">
            One-Click Workflows
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {/* Spoke 1: 1-Click AI Agent - Vibrant Purple */}
          <button
            type="button"
            onClick={() => onNavigateTab ? onNavigateTab('ai-agent') : null}
            className="p-3.5 rounded-2xl bg-gradient-to-b from-purple-50/90 via-purple-50/40 to-white hover:from-purple-100/90 hover:to-white border border-purple-200/80 hover:border-purple-400 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-2xs hover:shadow-md hover:-translate-y-0.5 group mask-rise mask-rise-delay-1"
          >
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center mb-2.5 shadow-sm group-hover:scale-105 transition-transform">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-bold text-purple-950 group-hover:text-purple-700 transition-colors flex items-center gap-1">
                <span>AI Agent</span>
              </p>
              <p className="text-[10px] text-purple-700/80 font-medium mt-0.5 leading-tight">
                WhatsApp &amp; chat parser
              </p>
            </div>
          </button>

          {/* Spoke 2: Create Shipment - Royal Blue */}
          <button
            type="button"
            onClick={openNewShipmentModal}
            className="p-3.5 rounded-2xl bg-gradient-to-b from-blue-50/90 via-blue-50/40 to-white hover:from-blue-100/90 hover:to-white border border-blue-200/80 hover:border-blue-400 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-2xs hover:shadow-md hover:-translate-y-0.5 group mask-rise mask-rise-delay-2"
          >
            <div className="w-8 h-8 rounded-xl bg-[#1E56E3] text-white flex items-center justify-center mb-2.5 shadow-sm group-hover:scale-105 transition-transform">
              <Package className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-bold text-blue-950 group-hover:text-[#1E56E3] transition-colors flex items-center gap-1">
                <span>Book Courier</span>
              </p>
              <p className="text-[10px] text-blue-700/80 font-medium mt-0.5 leading-tight">
                9+ carrier partners
              </p>
            </div>
          </button>

          {/* Spoke 3: Rate Calculator - Sky Blue */}
          <button
            type="button"
            onClick={onNavigateRateCalc}
            className="p-3.5 rounded-2xl bg-gradient-to-b from-sky-50/90 via-sky-50/40 to-white hover:from-sky-100/90 hover:to-white border border-sky-200/80 hover:border-sky-400 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-2xs hover:shadow-md hover:-translate-y-0.5 group mask-rise mask-rise-delay-3"
          >
            <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center mb-2.5 shadow-sm group-hover:scale-105 transition-transform">
              <Calculator className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-bold text-sky-950 group-hover:text-sky-700 transition-colors flex items-center gap-1">
                <span>Rate Compare</span>
              </p>
              <p className="text-[10px] text-sky-700/80 font-medium mt-0.5 leading-tight">
                Live pincode rates &amp; ETA
              </p>
            </div>
          </button>

          {/* Spoke 4: Bulk CSV/Excel - Emerald/Teal */}
          <button
            type="button"
            onClick={() => setShowBulkUploadModal(true)}
            className="p-3.5 rounded-2xl bg-gradient-to-b from-teal-50/90 via-teal-50/40 to-white hover:from-teal-100/90 hover:to-white border border-teal-200/80 hover:border-teal-400 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-2xs hover:shadow-md hover:-translate-y-0.5 group mask-rise mask-rise-delay-4"
          >
            <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center mb-2.5 shadow-sm group-hover:scale-105 transition-transform">
              <FileSpreadsheet className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-bold text-teal-950 group-hover:text-teal-700 transition-colors flex items-center gap-1">
                <span>Bulk Upload</span>
              </p>
              <p className="text-[10px] text-teal-700/80 font-medium mt-0.5 leading-tight">
                Excel &amp; CSV manifest
              </p>
            </div>
          </button>

          {/* Spoke 5: Returns & RTO Recovery - Amber/Orange */}
          <button
            type="button"
            onClick={() => onNavigateTab ? onNavigateTab('return-orders') : null}
            className="p-3.5 rounded-2xl bg-gradient-to-b from-amber-50/90 via-amber-50/40 to-white hover:from-amber-100/90 hover:to-white border border-amber-200/80 hover:border-amber-400 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-2xs hover:shadow-md hover:-translate-y-0.5 group mask-rise mask-rise-delay-5"
          >
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center mb-2.5 shadow-sm group-hover:scale-105 transition-transform">
              <RotateCcw className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-bold text-amber-950 group-hover:text-amber-700 transition-colors flex items-center gap-1.5">
                <span>Returns &amp; RTO</span>
                {analytics.returnCount > 0 && (
                  <span className="text-[9px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded-full font-bold">{analytics.returnCount}</span>
                )}
              </p>
              <p className="text-[10px] text-amber-700/80 font-medium mt-0.5 leading-tight">
                Reverse QC &amp; replacement
              </p>
            </div>
          </button>

          {/* Spoke 6: Wallet & Fast Payouts - Emerald */}
          <button
            type="button"
            onClick={() => onNavigateTab ? onNavigateTab('wallet') : null}
            className="p-3.5 rounded-2xl bg-gradient-to-b from-emerald-50/90 via-emerald-50/40 to-white hover:from-emerald-100/90 hover:to-white border border-emerald-200/80 hover:border-emerald-400 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between shadow-2xs hover:shadow-md hover:-translate-y-0.5 group mask-rise mask-rise-delay-6"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center mb-2.5 shadow-sm group-hover:scale-105 transition-transform">
              <IndianRupee className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-bold text-emerald-950 group-hover:text-emerald-700 transition-colors flex items-center gap-1">
                <span>Wallet Payout</span>
              </p>
              <p className="text-[10px] text-emerald-700/80 font-medium mt-0.5 leading-tight">
                Instant UPI &amp; bank settlement
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* PERFORMANCE VISUALIZATION DECK (Charts & Distribution) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* MAIN CHART: Order & Realized Cash Flow Trend (Span 2) */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-slate-900 text-base">Sales &amp; Bank Payouts</h3>
                {analytics.totalOrders > 0 ? (
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-extrabold border border-blue-200">
                    {analytics.totalOrders} Active Orders
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-extrabold border border-slate-200">
                    Live Cash Flow
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Track money safely held during courier transit vs payouts settled directly to your bank.
              </p>
            </div>

            {/* Timeframe Switcher */}
            <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 text-xs font-bold text-slate-600 shrink-0">
              {['7d', '14d', '30d', '90d'].map(tf => (
                <button
                  key={tf}
                  onClick={() => setChartTimeframe(tf)}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    chartTimeframe === tf 
                      ? 'bg-white text-slate-900 shadow-xs font-black' 
                      : 'hover:text-slate-900'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full pt-2">
            {!lineChartData.hasData ? (
              <div className="h-full flex flex-col items-center justify-center rounded-2xl bg-slate-50/70 border border-dashed border-slate-200 p-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1E56E3] flex items-center justify-center mb-3">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">No Sales or Payouts Recorded Yet</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Once you book courier shipments, your active transit protection (blue) and bank transfers (green) will plot here in real time.
                </p>
                {openNewShipmentModal && (
                  <button
                    onClick={openNewShipmentModal}
                    className="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1E56E3] text-white text-xs font-bold hover:bg-[#1644B8] transition shadow-xs"
                  >
                    <Package className="w-3.5 h-3.5" /> Book Your First Shipment
                  </button>
                )}
              </div>
            ) : (
              <Line data={lineChartData} options={lineChartOptions} />
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-4 mt-2 border-t border-slate-100 text-center">
            <div className="p-2 rounded-xl bg-blue-50/50 border border-blue-100/60">
              <p className="text-[10px] font-bold text-blue-600 uppercase">In Transit (Protected)</p>
              <p className="text-sm font-black text-slate-900 mt-0.5">₹{(analytics.activePipelineHeld || 0).toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-slate-500 font-medium">Safe in delivery</p>
            </div>
            <div className="p-2 rounded-xl bg-emerald-50/50 border border-emerald-100/60">
              <p className="text-[10px] font-bold text-emerald-600 uppercase">Paid to Bank (Settled)</p>
              <p className="text-sm font-black text-slate-900 mt-0.5">₹{(analytics.totalReleasedRevenue || 0).toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-slate-500 font-medium">Transferred</p>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/60">
              <p className="text-[10px] font-bold text-slate-500 uppercase">Total Sales (Gross)</p>
              <p className="text-sm font-black text-slate-900 mt-0.5">₹{(analytics.totalGrossRevenue || 0).toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-slate-500 font-medium">{analytics.totalOrders} total orders</p>
            </div>
          </div>
        </div>

        {/* STATUS FUNNEL & ORDER HEALTH (Span 1) */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-extrabold text-slate-900 text-base">Orders Status Breakdown</h3>
              <span className="text-xs font-bold text-slate-500">{analytics.totalOrders} total</span>
            </div>
            <p className="text-xs text-slate-500 mb-4">Current stage of all your booked parcels</p>

            <div className="h-56 relative flex items-center justify-center">
              <Doughnut data={statusDoughnutData} options={statusDoughnutOptions} />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-8">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Settled</span>
                <span className="text-xl font-black text-emerald-600">
                  {analytics.totalOrders > 0 ? Math.round((analytics.releasedCount / analytics.totalOrders) * 100) : 100}%
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs font-semibold py-1">
              <span className="text-slate-500 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Paid to Bank
              </span>
              <span className="font-black text-slate-900">{analytics.releasedCount}</span>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold py-1">
              <span className="text-slate-500 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-600"></span> On The Way
              </span>
              <span className="font-black text-slate-900">{analytics.statusCounts.inTransit}</span>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold py-1">
              <span className="text-slate-500 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span> Delivered (Awaiting OTP)
              </span>
              <span className="font-black text-slate-900">{analytics.pendingSignoffCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* CARRIER RELIABILITY BENCHMARK (USER FREQUENTLY USED DELIVERY PARTNERS) */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Truck className="w-4.5 h-4.5 text-blue-600" />
                Frequently Used Delivery Partners
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#1E56E3] text-[10px] font-black border border-blue-200">
                Your Preferred Couriers
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Performance & fulfillment speed based exclusively on your real past and current bookings.
            </p>
          </div>
          <span className="text-[11px] font-bold text-slate-500 bg-slate-50 px-3 py-1 rounded-xl border border-slate-200/70">
            {analytics.carrierStats.length} {analytics.carrierStats.length === 1 ? 'Carrier Active' : 'Carriers Active'}
          </span>
        </div>

        {analytics.carrierStats.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {analytics.carrierStats.map((c, i) => (
              <div 
                key={i} 
                className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 hover:border-blue-400 hover:shadow-xs transition relative overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {i === 0 && (
                        <span className="text-[9px] font-black bg-blue-600 text-white px-1.5 py-0.2 rounded shrink-0">
                          #1 Most Used
                        </span>
                      )}
                      <span className="font-black text-xs text-slate-900 truncate" title={c.displayName}>
                        {c.displayName}
                      </span>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                      Number(c.successRate) >= 90 
                        ? 'bg-emerald-100 text-emerald-800' 
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {c.successRate}% Fulfilled
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-500 mb-3">
                    <div className="flex justify-between font-medium">
                      <span>Shipments Dispatched:</span>
                      <span className="font-extrabold text-slate-900">{c.count} <span className="text-[10px] text-slate-500 font-semibold">({c.usageShare}% of total)</span></span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span>Active In Transit:</span>
                      <span className="font-bold text-blue-600">{c.inTransit}</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span>Order Value Handled:</span>
                      <span className="font-extrabold text-slate-900">₹{c.revenue.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span>Returns Handled:</span>
                      <span className={`font-bold ${c.returns > 0 ? 'text-amber-600' : 'text-slate-700'}`}>
                        {c.returns > 0 ? `${c.returns} returns` : '0 issues'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress bar representing share of supplier's business */}
                <div className="pt-2 border-t border-slate-200/60 mt-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mb-1">
                    <span>Usage Share</span>
                    <span className="text-slate-700">{c.usageShare}%</span>
                  </div>
                  <div className="w-full bg-slate-200/70 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${i === 0 ? 'bg-blue-600' : 'bg-slate-500'}`} 
                      style={{ width: `${Math.min(Math.max(Number(c.usageShare), 5), 100)}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center rounded-2xl bg-slate-50/70 border border-dashed border-slate-200">
            <Truck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">No Carrier Data Yet</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              When you create bookings and select delivery partners (Delhivery, BlueDart, DTDC, etc.), your frequently used carriers will rank here automatically.
            </p>
          </div>
        )}
      </div>

      {/* LOWER SECTION: ACTIVE SHIPMENTS TABLE + LIVE AUDIT STREAM */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* RECENT SHIPMENTS TABLE (3 COLUMNS SPAN) */}
        <div className="xl:col-span-3 bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            {/* Table Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">Shipment Manifest</h3>
                <p className="text-xs text-slate-500">{filteredShipments.length} matching orders</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search ID, recipient, city..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition font-medium"
                  />
                </div>

                {/* Filter */}
                <select
                  value={filterProtection}
                  onChange={(e) => {
                    setFilterProtection(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="All">All Protection States</option>
                  <option value="Held">In Pipeline</option>
                  <option value="Delivered">Delivered (Pending Sign-off)</option>
                  <option value="Released">Released / Settled</option>
                  <option value="Returns">Returns &amp; Reverse Tracking</option>
                </select>
              </div>
            </div>

            {/* ── MOBILE MANIFEST CARDS (block md:hidden) ── */}
            <div className="block md:hidden space-y-2.5">
              {paginatedShipments.length > 0 ? (
                paginatedShipments.map((item, idx) => (
                  <div
                    key={item.shipmentId || idx}
                    onClick={() => onSelectShipment(item)}
                    className="p-3.5 rounded-xl bg-slate-50/60 border border-slate-200/80 hover:border-blue-400 transition cursor-pointer active:scale-[0.99] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-xs text-[#1E56E3]">
                        {item.shipmentId}
                      </span>
                      <div>{renderProtectionPill(item.status)}</div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-slate-900 truncate">
                        {item.receiverName || 'Buyer'}
                      </span>
                      <span className="font-black text-xs text-slate-900 shrink-0">
                        ₹{item.amount ? Number(item.amount).toLocaleString('en-IN') : '0'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/50 gap-2">
                      <span className="truncate flex-1 min-w-0">{item.city || 'Domestic'}</span>
                      <span className="text-slate-700 font-bold shrink-0">
                        {formatCarrierName(item.carrierName || item.carrierPartner || item.carrierSlug || item.pickupCarrier)}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-xs text-slate-400">
                  No shipments found matching current filters.
                </div>
              )}
            </div>

            {/* ── DESKTOP MANIFEST TABLE (hidden md:block) ── */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-black uppercase text-slate-500 tracking-wider">
                    <th className="py-2.5 px-3">Tracking ID</th>
                    <th className="py-2.5 px-3">Buyer / Recipient</th>
                    <th className="py-2.5 px-3">Route</th>
                    <th className="py-2.5 px-3">Carrier</th>
                    <th className="py-2.5 px-3">Order Value</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedShipments.length > 0 ? (
                    paginatedShipments.map((item, idx) => (
                      <tr 
                        key={item.shipmentId || idx} 
                        className="hover:bg-blue-50/40 transition cursor-pointer group" 
                        onClick={() => onSelectShipment(item)}
                      >
                        <td className="py-3 px-3 font-bold text-[#1E56E3]">
                          {item.shipmentId}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900">
                          {item.receiverName || 'Buyer'}
                        </td>
                        <td className="py-3 px-3 text-slate-500 font-medium">
                          {item.city || 'Domestic'}
                        </td>
                        <td className="py-3 px-3 text-slate-700 font-semibold">
                          {formatCarrierName(item.carrierName || item.carrierPartner || item.carrierSlug || item.pickupCarrier)}
                        </td>
                        <td className="py-3 px-3 font-black text-slate-900">
                          ₹{item.amount ? Number(item.amount).toLocaleString('en-IN') : '0'}
                        </td>
                        <td className="py-3 px-3">
                          {renderProtectionPill(item.status)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button className="p-1.5 rounded-lg text-slate-400 group-hover:text-blue-600 group-hover:bg-blue-50 transition">
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-xs text-slate-400">
                        No shipments found matching current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-500 font-medium mt-4">
            <span>Page {currentPage} of {totalPages}</span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30 transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 py-1 bg-[#1E56E3] text-white font-bold rounded-lg text-xs">
                {currentPage}
              </span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30 transition"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* REAL-TIME AUDIT STREAM (1 COLUMN SPAN) */}
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-extrabold text-slate-900 text-base">Delivery Audit Log</h3>
              <div className="flex items-center gap-1.5">
                <EqualizerBars count={3} color="bg-emerald-500" />
                <span className="text-[10px] font-extrabold text-emerald-600 uppercase tracking-wider">Live</span>
              </div>
            </div>
            <p className="text-xs text-slate-500 mb-4">Immutable transaction stream</p>

            <div className="space-y-3.5">
              {activities.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  No notifications or audit logs yet.
                </div>
              ) : (
                activities.slice(0, 5).map((act, idx) => (
                  <div key={act._id || idx} className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition">
                    <div className="w-7 h-7 rounded-xl bg-blue-50 text-[#1E56E3] flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-800 truncate">{act.title}</p>
                        <span className="text-[10px] text-slate-400 ml-1 shrink-0">
                          {act.createdAt ? new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{act.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-4">
            <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 text-slate-700">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-blue-600" />
                <TextShimmer variant="blue" className="text-[11px] font-extrabold text-blue-900">Delivery Guarantee Active</TextShimmer>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                All payouts are backed by verified delivery OTP sign-off.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* KPI FILTERED SHIPMENTS MODAL */}
      {kpiModalData && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[150] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setKpiModalCategory(null);
          }}
        >
          <div
            className="bg-white rounded-2xl sm:rounded-3xl max-w-2xl w-full max-h-[85dvh] overflow-hidden shadow-2xl flex flex-col border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900">{kpiModalData.title}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1E56E3] border border-blue-200/80 font-mono tabular-nums">
                    {kpiModalData.items.length} orders · ₹{kpiModalData.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{kpiModalData.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setKpiModalCategory(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2 sm:p-3">
              {kpiModalData.items.length > 0 ? (
                kpiModalData.items.map((item) => (
                  <button
                    key={item._id || item.shipmentId}
                    type="button"
                    onClick={() => {
                      setKpiModalCategory(null);
                      onSelectShipment?.(item);
                    }}
                    className="w-full text-left px-3 py-3 rounded-xl hover:bg-slate-50 transition flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-xs text-[#1E56E3]">{item.shipmentId}</span>
                        {renderProtectionPill(item.status)}
                      </div>
                      <p className="text-xs font-semibold text-slate-800 truncate mt-1">
                        {item.receiverName || 'Recipient'} {item.city ? `· ${item.city}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatCarrierName(item.carrierSlug)}
                        {item.awbCode ? ` · AWB: ${item.awbCode}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-2">
                      <span className="font-mono tabular-nums font-bold text-sm text-slate-900">
                        ₹{(Number(item.amount) || 0).toLocaleString('en-IN')}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                ))
              ) : (
                <div className="py-10 text-center">
                  <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600">{kpiModalData.emptyText}</p>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ONE-CLICK TAX, PROFIT/LOSS & RTO STATEMENT MODAL */}
      <TaxStatementModal
        isOpen={isTaxModalOpen}
        onClose={() => setIsTaxModalOpen(false)}
        shipments={shipments}
      />

      {/* INSTANT IDENTITY & ADDRESS KYC MODAL */}
      <KycVerificationModal
        isOpen={showKycModal}
        onClose={() => setShowKycModal(false)}
        user={user}
        initialTier={user?.kycStatus === 'verified' && user?.kycTier !== 'full' ? 'full' : null}
        onVerified={(res) => {
          onUserUpdate?.(res);
          setShowKycModal(false);
        }}
      />

      {/* BULK UPLOAD EXCEL/CSV MANIFEST MODAL (Portal to document.body to break free from stacking contexts and transforms) */}
      {showBulkUploadModal && typeof document !== 'undefined' && createPortal(
        <div 
          className="fixed inset-0 z-[150] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 select-none animate-in fade-in duration-200 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowBulkUploadModal(false);
          }}
        >
          <div 
            className="bg-white rounded-2xl sm:rounded-3xl max-w-2xl w-full max-h-[92dvh] sm:max-h-[90vh] overflow-hidden shadow-2xl flex flex-col relative border border-slate-200 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <BulkUploadPanel
              onClose={() => setShowBulkUploadModal(false)}
              onUpload={() => {
                setShowBulkUploadModal(false);
                fetchData(true);
              }}
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// Helper badge renderers
function renderProtectionPill(status) {
  switch (status) {
    case 'Released':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Settled
        </span>
      );
    case 'Delivered':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200/80">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Sign-Off
        </span>
      );
    case 'Locked':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200/80">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span> Disputed
        </span>
      );
    case 'In Transit':
    case 'Out for Delivery':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200/80">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span> In Transit
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700 border border-slate-200">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span> {status || 'Pending'}
        </span>
      );
  }
}
