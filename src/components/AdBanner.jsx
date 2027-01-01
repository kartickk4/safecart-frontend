import { useEffect, useState } from 'react';
import { ShieldCheck, ArrowRight, Timer, Coins, Sparkles, Zap, Landmark, Umbrella, RotateCcw, PackageCheck, RefreshCw, Info, X, CheckCircle2, Truck, ChevronLeft, ChevronRight, MousePointerClick, Tag } from 'lucide-react';

const OFFER_EXPIRES_AT = '2027-01-31T23:59:59+05:30';
const TIMER_SLIDE_IDS = new Set(['welcome-offer-50', 'cashback-offer']);

function formatBannerCountdown(nowMs) {
  const endMs = new Date(OFFER_EXPIRES_AT).getTime();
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
    label: days > 0 ? `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s` : `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`,
  };
}

const PROMO_SLIDES = [
  {
    id: 'welcome-offer-50',
    sticker: '🎁',
    stickerLabel: 'January Offer',
    primaryTag: {
      icon: Sparkles,
      label: '🎁 ₹50 First Shipment Off',
      className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      iconClassName: 'text-emerald-600',
    },
    secondaryTag: {
      icon: Timer,
      label: 'Valid Jan 1 – Jan 31',
      className: 'bg-amber-50 text-amber-800 border-amber-200/80',
      iconClassName: 'text-amber-500',
    },
    headline: (
      <>
        &ldquo;Get <span className="text-emerald-600">₹50 Off</span> on your{' '}
        <span className="text-[#1E56E3]">First Shipment</span> — January Special!&rdquo; 🎁⚡
      </>
    ),
    description:
      'January offer for new SecureKaro sellers! Book your first forward shipment in January and get a flat ₹50 discount.',
    ctaLabel: 'Claim ₹50 Off',
    hasOffersButton: true,
    imageSrc: '/promo-cashback-art.jpg',
    imageAlt: 'SecureKaro ₹50 Off First Shipment January Offer',
  },
  {
    id: 'express-booking',
    sticker: '🍜',
    stickerLabel: 'Fast like Maggi',
    primaryTag: {
      icon: Timer,
      label: '⚡ 2-Minute Express Booking',
      className: 'bg-amber-50 text-amber-800 border-amber-200',
      iconClassName: 'text-amber-500',
    },
    secondaryTag: {
      icon: ShieldCheck,
      label: 'Real-time Delivery Protected',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      iconClassName: 'text-emerald-600',
    },
    headline: (
      <>
        &ldquo;Abb currier book kijiya aur woh bhi{' '}
        <span className="text-amber-600">Maggi banna sa pahaila</span>{' '}
        <span className="text-[#1E56E3]">SecureKaro</span> se&rdquo; 🍜⚡
      </>
    ),
    description:
      'Compare live rates across Delhivery, Shadowfax & Shiprocket, generate labels in seconds, and protect every parcel end-to-end.',
    ctaLabel: 'Book Shipment Now',
    imageSrc: '/promo-banner-art.jpg',
    imageAlt: 'SecureKaro Express Courier Booking',
  },
  {
    id: 'ship-first-pay-later',
    sticker: '🚀',
    stickerLabel: 'Pay After Delivery',
    primaryTag: {
      icon: Truck,
      label: '🚀 Ship First, Pay Later!',
      className: 'bg-blue-50 text-[#1E56E3] border-blue-200',
      iconClassName: 'text-[#1E56E3]',
    },
    secondaryTag: {
      icon: CheckCircle2,
      label: '₹0 Upfront Freight',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      iconClassName: 'text-emerald-600',
    },
    headline: (
      <>
        &ldquo;<span className="text-[#1E56E3]">Ship First, Pay Later!</span> Pay shipping charges{' '}
        <span className="text-emerald-600">only after delivery</span>&rdquo; 🚀✅
      </>
    ),
    description:
      'Yes, you read that right! Pay the shipping charges only after your package has been delivered.',
    ctaLabel: 'Ship Now, Pay Later',
    imageSrc: '/promo-ship-first-art.jpg',
    imageAlt: 'SecureKaro Ship First Pay Later',
  },
  {
    id: 'cashback-offer',
    sticker: '💸',
    stickerLabel: 'Instant Cashback',
    primaryTag: {
      icon: Coins,
      label: '🪙 Instant Wallet Cashback',
      className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      iconClassName: 'text-emerald-600',
    },
    secondaryTag: {
      icon: Sparkles,
      label: 'Up to ₹10 Per Booking',
      className: 'bg-amber-50 text-amber-800 border-amber-200/80',
      iconClassName: 'text-amber-500',
    },
    headline: (
      <>
        &ldquo;Book courier through{' '}
        <span className="text-[#1E56E3]">SecureKaro</span> and get{' '}
        <span className="text-emerald-600">cashback upto ₹10</span>&rdquo; 💸✨
      </>
    ),
    description:
      'Every eligible shipment booked through SecureKaro earns instant wallet cashback up to ₹10 — automatically credited with zero extra steps.',
    ctaLabel: 'Book & Earn Cashback',
    hasOffersButton: true,
    imageSrc: '/promo-cashback-art.jpg',
    imageAlt: 'SecureKaro Courier Booking Cashback up to 10 Rupees',
  },
  {
    id: 'cod-settlement',
    sticker: '⏱️',
    stickerLabel: '24-Hour Payout',
    primaryTag: {
      icon: Zap,
      label: '⚡ 24-Hour Express COD',
      className: 'bg-blue-50 text-[#1E56E3] border-blue-200',
      iconClassName: 'text-[#1E56E3]',
    },
    secondaryTag: {
      icon: Landmark,
      label: 'Direct Bank Remittance',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      iconClassName: 'text-emerald-600',
    },
    headline: (
      <>
        &ldquo;Get <span className="text-[#1E56E3]">COD settlements</span> within{' '}
        <span className="text-amber-600">24 hours</span> of delivery&rdquo; ⏱️🏦
      </>
    ),
    description:
      'Zero long payout cycles—receive automated Cash on Delivery settlements directly to your bank account within 24 hours of parcel delivery.',
    ctaLabel: 'Ship COD Now',
    imageSrc: '/promo-cod-art.jpg',
    imageAlt: 'SecureKaro 24-Hour COD Settlement',
  },
  {
    id: 'weekly-relief',
    sticker: '🛡️',
    stickerLabel: 'Weekly Protection',
    primaryTag: {
      icon: Umbrella,
      label: '☂️ Weekly Parcel Relief',
      className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      iconClassName: 'text-emerald-600',
    },
    secondaryTag: {
      icon: ShieldCheck,
      label: 'Undelivered Parcel Cover',
      className: 'bg-blue-50 text-[#1E56E3] border-blue-200/80',
      iconClassName: 'text-[#1E56E3]',
    },
    headline: (
      <>
        &ldquo;Get <span className="text-emerald-600">40 Rupees weekly relief</span> on{' '}
        <span className="text-[#1E56E3]">undelivered parcel</span>&rdquo; 🛡️💰
      </>
    ),
    description:
      'Protect your margins against failed deliveries—get ₹40 weekly relief on eligible undelivered parcels booked via SecureKaro.',
    ctaLabel: 'Ship Protected Now',
    imageSrc: '/promo-relief-art.jpg',
    imageAlt: 'SecureKaro 40 Rupees Weekly Relief on Undelivered Parcel',
  },
  {
    id: 'customer-return',
    sticker: '📦',
    stickerLabel: 'Direct Return',
    primaryTag: {
      icon: RotateCcw,
      label: '↩️ Exclusive Return Option',
      className: 'bg-blue-50 text-[#1E56E3] border-blue-200',
      iconClassName: 'text-[#1E56E3]',
    },
    secondaryTag: {
      icon: PackageCheck,
      label: 'Direct to Customer',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      iconClassName: 'text-emerald-600',
    },
    headline: (
      <>
        &ldquo;<span className="text-[#1E56E3]">SecureKaro</span> is the only courier platform which gives you option to{' '}
        <span className="text-amber-600">Return of Parcel</span> to your customer&rdquo; 📦🤝
      </>
    ),
    description:
      'Initiate and manage seamless parcel returns directly to your customer with end-to-end tracking—only on SecureKaro.',
    ctaLabel: 'Start Shipping Now',
    imageSrc: '/promo-return-art.jpg',
    imageAlt: 'SecureKaro Exclusive Return of Parcel to Customer',
  },
  {
    id: 'return-options',
    sticker: '🔄',
    stickerLabel: 'Flexible Returns',
    primaryTag: {
      icon: RefreshCw,
      label: '🔄 Replacement & Partial Return',
      className: 'bg-blue-50 text-[#1E56E3] border-blue-200',
      iconClassName: 'text-[#1E56E3]',
    },
    secondaryTag: {
      icon: ShieldCheck,
      label: 'Smart Dispute Control',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      iconClassName: 'text-emerald-600',
    },
    headline: (
      <>
        &ldquo;<span className="text-[#1E56E3]">SecureKaro</span> gives you option to offer{' '}
        <span className="text-amber-600">Replacement and Partial Return</span>&rdquo; 🔄✨
      </>
    ),
    description:
      'Resolve delivery issues without losing every sale—offer Replacement, Partial Return, or Full Refund depending on the situation.',
    ctaLabel: 'Book Shipment Now',
    hasInfoButton: true,
    imageSrc: '/promo-return-options-art.jpg',
    imageAlt: 'SecureKaro Replacement, Partial Return and Full Refund Options',
  },
];

const RETURN_OPTIONS_OVERVIEW = [
  {
    id: 'replacement',
    emoji: '🔄',
    title: '1. Replacement',
    badge: 'Best for Revenue Retention',
    badgeClass: 'bg-blue-50 text-[#1E56E3] border-blue-200',
    cardBorder: 'border-blue-200/80 bg-blue-50/30',
    summary: 'Send a fresh or correct item to the customer instead of refunding money.',
    situation: 'Item arrived damaged in transit, defective, or wrong size/color.',
    benefit: 'Keeps your full sale revenue intact, saves the customer relationship, and turns a bad experience into repeat trust.',
  },
  {
    id: 'partial-return',
    emoji: '🧩',
    title: '2. Partial Return / Partial Refund',
    badge: 'Best for Cost Control',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    cardBorder: 'border-amber-200/80 bg-amber-50/30',
    summary: 'Refund only a portion of the order value (or return specific items from a multi-item parcel).',
    situation: 'Minor cosmetic flaw, missing small accessory, or only 1 item out of a bundle has an issue.',
    benefit: 'Avoids expensive full reverse-pickup shipping charges and lets you keep most of your order profit.',
  },
  {
    id: 'full-refund',
    emoji: '💳',
    title: '3. Full Refund',
    badge: 'Best for Buyer Trust',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    cardBorder: 'border-emerald-200/80 bg-emerald-50/30',
    summary: 'Pick up the full parcel and return 100% of the order amount to the buyer.',
    situation: 'Completely wrong item delivered, major quality mismatch, or buyer no longer wants the product.',
    benefit: 'Builds high buyer confidence, prevents payment disputes or chargebacks, and protects your seller rating.',
  },
];

const LAST_BANNER_KEY = 'securekaro_last_ad_banner_index';

export default function AdBanner({ onBookNow, onNavigateTrack, onOpenOffers, user }) {
  const welcomeOffer = user?.welcomeOffer;
  const isWelcomeAvailable = !welcomeOffer || (welcomeOffer.enabled !== false && Number(welcomeOffer.remainingSlots ?? 100) > 0);
  const slides = isWelcomeAvailable ? PROMO_SLIDES : PROMO_SLIDES.filter((s) => s.id !== 'welcome-offer-50');

  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState('next');
  const [isPaused, setIsPaused] = useState(false);
  const [showReturnInfo, setShowReturnInfo] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const safeIndex = activeIndex % slides.length;

  useEffect(() => {
    try {
      window.localStorage.setItem(LAST_BANNER_KEY, String(safeIndex));
    } catch {
      // ignore storage errors
    }
  }, [safeIndex]);

  const goToNext = () => {
    setDirection('next');
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const goToPrev = () => {
    setDirection('prev');
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goToIndex = (idx) => {
    if (idx === safeIndex) return;
    setDirection(idx > safeIndex ? 'next' : 'prev');
    setActiveIndex(idx);
  };

  useEffect(() => {
    if (isPaused || showReturnInfo) return undefined;
    const timer = setInterval(() => {
      setDirection('next');
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [isPaused, showReturnInfo, slides.length]);

  useEffect(() => {
    if (!showReturnInfo) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowReturnInfo(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showReturnInfo]);

  const handleBookClick = (e) => {
    e.stopPropagation();
    if (typeof onBookNow === 'function') {
      onBookNow();
    } else if (typeof onNavigateTrack === 'function') {
      onNavigateTrack();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'create-shipment' }));
    }
  };

  const slide = slides[safeIndex];
  const PrimaryIcon = slide.primaryTag.icon;
  const SecondaryIcon = slide.secondaryTag.icon;
  const secondaryLabel = slide.secondaryTag.label;
  const slideAnimClass = direction === 'prev' ? 'ad-banner-enter-prev' : 'ad-banner-enter-next';

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={goToNext}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            goToNext();
          }
        }}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        title="Click anywhere on the banner to see the next SecureKaro benefit"
        className="group relative overflow-hidden rounded-3xl border border-blue-200/70 bg-gradient-to-br from-white via-[#F8FAFF] to-[#EEF4FF] shadow-[0_10px_30px_-10px_rgba(30,86,227,0.12)] transition-all duration-300 hover:border-[#1E56E3]/45 hover:shadow-[0_14px_34px_-10px_rgba(30,86,227,0.18)] active:scale-[0.995] cursor-pointer select-none"
      >
      {/* Top 3px brand accent line */}
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#1E56E3] via-amber-400 to-emerald-400 z-20" />

      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[168px] sm:min-h-[192px]">
        {/* Left Content Column */}
        <div
          key={`content-${slide.id}`}
          className={`lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between gap-4 relative z-10 ${slideAnimClass}`}
        >
          {/* Top bar: status tags + slide switcher */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${slide.primaryTag.className}`}
              >
                <PrimaryIcon className={`w-3.5 h-3.5 ${slide.primaryTag.iconClassName}`} />
                <span>{slide.primaryTag.label}</span>
              </span>
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${slide.secondaryTag.className}`}
              >
                <SecondaryIcon className={`w-3.5 h-3.5 ${slide.secondaryTag.iconClassName}`} />
                <span>{secondaryLabel}</span>
              </span>
              {TIMER_SLIDE_IDS.has(slide.id) && (() => {
                const cd = formatBannerCountdown(nowMs);
                const tone = cd.expired
                  ? 'bg-slate-100 text-slate-500 border-slate-200'
                  : cd.urgent
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : cd.soon
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-blue-50/90 text-[#1E56E3] border-blue-200/80';
                return (
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-bold tabular-nums border ${tone}`}>
                    <Timer className="w-3 h-3 shrink-0" />
                    <span>{cd.expired ? cd.label : `Ends in ${cd.label}`}</span>
                  </span>
                );
              })()}
            </div>

            {/* Subtle slide navigation */}
            <div
              className="flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={goToPrev}
                className="w-6 h-6 rounded-full border border-slate-200/90 bg-white/85 hover:bg-white text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
                aria-label="Previous benefit"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-1 px-1">
                {slides.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goToIndex(idx)}
                    aria-label={`Show benefit ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${idx === safeIndex ? 'w-5 bg-[#1E56E3]' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                      }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={goToNext}
                className="w-6 h-6 rounded-full border border-slate-200/90 bg-white/85 hover:bg-white text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
                aria-label="Next benefit"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Headline & Copy */}
          <div className="space-y-2 max-w-2xl">
            <h3 className="text-lg sm:text-xl md:text-[22px] font-extrabold text-slate-900 tracking-tight leading-snug">
              {slide.headline}
            </h3>
            <p className="text-xs sm:text-[13px] text-slate-600 font-medium leading-relaxed">
              {slide.description}
            </p>
          </div>

          {/* Primary CTA + Info button (if applicable) + Click-for-more-benefits prompt */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleBookClick}
              className="px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs sm:text-[13px] shadow-md shadow-blue-500/20 transition inline-flex items-center gap-2 active:scale-95 cursor-pointer"
            >
              <span>{slide.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {slide.hasOffersButton && onOpenOffers && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenOffers();
                }}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-violet-50 text-violet-700 border border-violet-200 font-bold text-xs sm:text-[13px] shadow-xs transition inline-flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <Tag className="w-4 h-4" />
                <span>Check Out Offers</span>
              </button>
            )}

            {slide.hasInfoButton && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowReturnInfo(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-blue-50 text-[#1E56E3] border border-blue-200 font-bold text-xs sm:text-[13px] shadow-xs transition inline-flex items-center gap-1.5 active:scale-95 cursor-pointer"
              >
                <Info className="w-4 h-4" />
                <span>Info: Know More</span>
              </button>
            )}

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/90 border border-blue-200/70 text-[11px] sm:text-xs font-semibold text-[#1E56E3] group-hover:bg-blue-100/80 transition">
              <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
              <span>Click banner to know more benefits</span>
            </span>
          </div>
        </div>

        {/* Right Visual Artwork Column */}
        <div
          key={`art-${slide.id}`}
          className="hidden lg:block lg:col-span-4 relative overflow-hidden bg-[#EFF6FF] ad-banner-art-enter"
        >
          <img
            src={slide.imageSrc}
            alt={slide.imageAlt}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          {/* Mood sticker badge */}
          <div
            aria-hidden="true"
            className="absolute top-3.5 right-3.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-sm border border-blue-100 shadow-sm text-xs font-bold text-slate-700"
          >
            <span className="text-sm leading-none">{slide.sticker}</span>
            <span>{slide.stickerLabel}</span>
          </div>
          {/* Soft light-surface left edge blend */}
          <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#F1F6FF] to-transparent" />
        </div>
      </div>
    </div>

      {/* Return Options Overview Info Modal */}
      {showReturnInfo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setShowReturnInfo(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="return-options-modal-title"
        >
          <div
            className="relative w-full max-w-2xl rounded-3xl bg-white border border-blue-100 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-[#F8FAFF] to-[#EEF4FF] border-b border-blue-100 flex items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1E56E3] uppercase tracking-wider">
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>SecureKaro Return Options Guide</span>
                </div>
                <h4 id="return-options-modal-title" className="text-lg font-extrabold text-slate-900 mt-0.5">
                  Replacement, Partial Return &amp; Full Refund
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowReturnInfo(false)}
                className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-800 border border-slate-200 flex items-center justify-center transition cursor-pointer"
                aria-label="Close return options overview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 overflow-y-auto">
              <p className="text-xs sm:text-[13px] text-slate-600 font-medium leading-relaxed">
                Choose the right resolution for each delivery situation—protecting your profit margin while keeping your customers happy.
              </p>

              <div className="space-y-3">
                {RETURN_OPTIONS_OVERVIEW.map((opt) => (
                  <div
                    key={opt.id}
                    className={`rounded-2xl border p-4 space-y-2 ${opt.cardBorder}`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h5 className="text-sm sm:text-[15px] font-extrabold text-slate-900 flex items-center gap-2">
                        <span>{opt.emoji}</span>
                        <span>{opt.title}</span>
                      </h5>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${opt.badgeClass}`}>
                        {opt.badge}
                      </span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-700 font-semibold">
                      {opt.summary}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-slate-600">
                      <div className="bg-white/80 rounded-xl p-2.5 border border-slate-200/70">
                        <span className="font-bold text-slate-800 block mb-0.5">When to use:</span>
                        {opt.situation}
                      </div>
                      <div className="bg-white/80 rounded-xl p-2.5 border border-slate-200/70">
                        <span className="font-bold text-emerald-700 inline-flex items-center gap-1 mb-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>How it benefits you:</span>
                        </span>
                        <div>{opt.benefit}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowReturnInfo(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={(e) => {
                  setShowReturnInfo(false);
                  handleBookClick(e);
                }}
                className="px-4 py-2 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-bold shadow-sm transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Book Shipment Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
