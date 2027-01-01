import { useState, useEffect, useCallback } from 'react';
import { Tag, Gift, Sparkles, Trophy, Calendar, Truck, Wallet, CheckCircle2, ArrowRight, RefreshCw, AlertCircle, Clock } from 'lucide-react';
import { rewardAPI, clearApiCache } from '../services/api';

const DEFAULT_OFFER_EXPIRES_AT = '2027-01-31T23:59:59+05:30';

function formatCountdown(targetIso, nowMs) {
  const endMs = new Date(targetIso || DEFAULT_OFFER_EXPIRES_AT).getTime();
  if (!Number.isFinite(endMs)) return null;
  const diff = Math.max(0, endMs - nowMs);
  if (diff <= 0) {
    return { expired: true, label: 'Offer ended', urgent: false, soon: false };
  }
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    expired: false,
    urgent: diff < 86400000,
    soon: diff < 7 * 86400000,
    label: days > 0 ? `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s` : `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`
  };
}

const OFFER_META = {
  jan_first_shipment_50: {
    icon: Calendar,
    accentBg: 'bg-blue-50 text-blue-600 border-blue-200/80',
    pillBg: 'bg-blue-50 text-blue-700 border-blue-200',
    highlight: 'text-blue-700'
  },
  flat_5_shipping_discount: {
    icon: Truck,
    accentBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
    pillBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    highlight: 'text-emerald-700'
  },
  cashback_session_10: {
    icon: Sparkles,
    accentBg: 'bg-violet-50 text-violet-600 border-violet-200/80',
    pillBg: 'bg-violet-50 text-violet-700 border-violet-200',
    highlight: 'text-violet-700'
  },
  milestone_100_shipments: {
    icon: Trophy,
    accentBg: 'bg-amber-50 text-amber-600 border-amber-200/80',
    pillBg: 'bg-amber-50 text-amber-800 border-amber-200',
    highlight: 'text-amber-700'
  }
};

export default function OffersView({ user, onNavigate, onUpdateUser }) {
  const [offers, setOffers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [notice, setNotice] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await rewardAPI.getOffers();
      setOffers(Array.isArray(res?.data?.offers) ? res.data.offers : []);
      setSummary(res?.data?.summary || null);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not load offers right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const handleClaimMilestone = async () => {
    setClaiming(true);
    setNotice('');
    setError('');
    try {
      const res = await rewardAPI.claimMilestone100();
      setNotice(res?.data?.message || '₹100 completion reward added to your wallet!');
      if (typeof res?.data?.walletBalance === 'number' && onUpdateUser && user) {
        onUpdateUser({ ...user, walletBalance: res.data.walletBalance });
      }
      clearApiCache('/rewards/offers');
      clearApiCache('/wallet/balance');
      await loadOffers();
    } catch (err) {
      setError(err?.response?.data?.error || 'Unable to claim reward right now.');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#1E56E3] text-white flex items-center justify-center shadow-sm shrink-0">
            <Tag className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">Offers &amp; Completion Rewards</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Save on every shipment and unlock bonus wallet balance as your orders grow.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadOffers}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Quick Summary Strip */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4">
            <span className="text-[11px] font-semibold text-slate-500">Available Offers</span>
            <p className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">{summary.activeOffersCount}</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4">
            <span className="text-[11px] font-semibold text-slate-500">Delivered Orders</span>
            <p className="text-xl sm:text-2xl font-black text-amber-600 mt-1 tabular-nums">
              {summary.successfulShipments}
              <span className="text-xs font-bold text-slate-400 ml-1">/ {summary.milestoneTarget}</span>
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4">
            <span className="text-[11px] font-semibold text-slate-500">Cashback Earned</span>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 mt-1 tabular-nums">
              ₹{Number(summary.totalCashbackEarned || 0).toFixed(2)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4">
            <span className="text-[11px] font-semibold text-slate-500">Wallet Balance</span>
            <p className="text-xl sm:text-2xl font-black text-[#1E56E3] mt-1 tabular-nums">
              ₹{Number(summary.walletBalance || 0).toFixed(2)}
            </p>
          </div>
        </div>
      )}

      {/* Alerts */}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Offers Grid */}
      {loading && offers.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3 animate-pulse">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-slate-100" />
                <div className="w-20 h-5 rounded-full bg-slate-100" />
              </div>
              <div className="h-5 w-2/3 rounded bg-slate-100" />
              <div className="h-10 w-full rounded bg-slate-100" />
              <div className="h-9 w-36 rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {offers.map((offer) => {
            const meta = OFFER_META[offer.id] || {
              icon: Gift,
              accentBg: 'bg-slate-50 text-slate-700 border-slate-200',
              pillBg: 'bg-slate-100 text-slate-700 border-slate-200',
              highlight: 'text-slate-900'
            };
            const Icon = meta.icon;
            const isMilestone = offer.id === 'milestone_100_shipments';
            const progress = offer.progress;
            const isClaimable = offer.status === 'claimable';
            const isClaimed = offer.status === 'claimed';

            return (
              <div
                key={offer.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-sm transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.accentBg}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full border ${meta.pillBg}`}>
                        {offer.rewardLabel}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isClaimed || offer.status === 'active' || offer.status === 'eligible'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : isClaimable
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        {offer.badge}
                      </span>
                    </div>
                  </div>

                  <div>
                    <p className={`text-[11px] font-bold uppercase tracking-wider ${meta.highlight}`}>
                      {offer.subtitle}
                    </p>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 mt-0.5 tracking-tight">
                      {offer.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1.5 leading-relaxed">
                      {offer.description}
                    </p>
                  </div>

                  {offer.metaValue && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-bold text-slate-700">
                      <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{offer.metaValue}</span>
                    </div>
                  )}

                  {isMilestone && progress && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-600 tabular-nums">
                          {progress.current} / {progress.target} successful shipments
                        </span>
                        <span className="text-amber-700 tabular-nums">{progress.percent}%</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isClaimed || isClaimable ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                      {!isClaimed && progress.remaining > 0 && (
                        <p className="text-[11px] font-medium text-slate-500">
                          Complete {progress.remaining} more delivered shipment{progress.remaining === 1 ? '' : 's'} to unlock ₹{offer.rewardAmount} wallet bonus.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="text-[11px] font-medium text-slate-400">{offer.validity}</span>
                    {(() => {
                      const cd = formatCountdown(offer.expiresAt || DEFAULT_OFFER_EXPIRES_AT, nowMs);
                      if (!cd) return null;
                      const tone = cd.expired
                        ? 'bg-slate-100 text-slate-500 border-slate-200'
                        : cd.urgent
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : cd.soon
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-blue-50/80 text-[#1E56E3] border-blue-200/80';
                      return (
                        <span className={`inline-flex items-center gap-1.5 self-start px-2 py-0.5 rounded-full border text-[10px] font-mono font-bold tabular-nums ${tone}`}>
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{cd.expired ? cd.label : `Ends in ${cd.label}`}</span>
                        </span>
                      );
                    })()}
                  </div>

                  {isMilestone ? (
                    <button
                      type="button"
                      disabled={!isClaimable || claiming}
                      onClick={handleClaimMilestone}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                        isClaimable
                          ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-sm cursor-pointer'
                          : isClaimed
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                            : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isClaimed && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{claiming ? 'Claiming...' : offer.ctaLabel}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate?.(offer.ctaTab || 'create-shipment')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                    >
                      <span>{offer.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Closed Wallet Compliance Note */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 leading-relaxed">
        Offer credits and completion rewards are issued as SecureKaro Closed Wallet shipping credits and can be used solely for booking courier shipments on securekaro.in.
      </div>
    </div>
  );
}
