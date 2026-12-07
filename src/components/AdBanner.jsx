import { useEffect, useRef, useState } from 'react';
import { ShieldCheck, ArrowRight, Timer, Coins, Sparkles, Zap, Landmark, Umbrella, RotateCcw, PackageCheck, ChevronLeft, ChevronRight } from 'lucide-react';

const PROMO_SLIDES = [
  {
    id: 'express-booking',
    primaryTag: {
      icon: Timer,
      label: '2-Minute Express Booking',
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
        <span className="text-amber-600">meggi banna sa pahaila</span>{' '}
        <span className="text-[#1E56E3]">SecureKaro</span> se&rdquo;
      </>
    ),
    description:
      'Compare live rates across Delhivery, Shadowfax & Shiprocket, generate labels in seconds, and protect every parcel end-to-end.',
    ctaLabel: 'Book Shipment Now',
    imageSrc: '/promo-banner-art.jpg',
    imageAlt: 'SecureKaro Express Courier Booking',
  },
  {
    id: 'cashback-offer',
    primaryTag: {
      icon: Coins,
      label: 'Instant Wallet Cashback',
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
        <span className="text-emerald-600">cashback upto ₹10</span>&rdquo;
      </>
    ),
    description:
      'Every eligible shipment booked through SecureKaro earns instant wallet cashback up to ₹10 — automatically credited with zero extra steps.',
    ctaLabel: 'Book & Earn Cashback',
    imageSrc: '/promo-cashback-art.jpg',
    imageAlt: 'SecureKaro Courier Booking Cashback up to 10 Rupees',
  },
  {
    id: 'cod-settlement',
    primaryTag: {
      icon: Zap,
      label: '24-Hour Express COD',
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
        <span className="text-amber-600">24 hours</span> of delivery&rdquo;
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
    primaryTag: {
      icon: Umbrella,
      label: 'Weekly Parcel Relief',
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
        <span className="text-[#1E56E3]">undelivered parcel</span>&rdquo;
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
    primaryTag: {
      icon: RotateCcw,
      label: 'Exclusive Return Option',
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
        <span className="text-amber-600">Return of Parcel</span> to your customer&rdquo;
      </>
    ),
    description:
      'Initiate and manage seamless parcel returns directly to your customer with end-to-end tracking—only on SecureKaro.',
    ctaLabel: 'Start Shipping Now',
    imageSrc: '/promo-return-art.jpg',
    imageAlt: 'SecureKaro Exclusive Return of Parcel to Customer',
  },
];

export default function AdBanner({ onBookNow, onNavigateTrack }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % PROMO_SLIDES.length);
    }, 4500);
    return () => clearTimeout(timer);
  }, [activeIndex]);

  const handleBookClick = () => {
    if (typeof onBookNow === 'function') {
      onBookNow();
    } else if (typeof onNavigateTrack === 'function') {
      onNavigateTrack();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'create-shipment' }));
    }
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta < 0) {
      setActiveIndex((prev) => (prev + 1) % PROMO_SLIDES.length);
    } else {
      setActiveIndex((prev) => (prev - 1 + PROMO_SLIDES.length) % PROMO_SLIDES.length);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative overflow-hidden rounded-3xl border border-blue-200/70 bg-gradient-to-br from-white via-[#F8FAFF] to-[#EEF4FF] shadow-[0_10px_30px_-10px_rgba(30,86,227,0.12)] transition-all duration-300 hover:border-[#1E56E3]/40 hover:shadow-[0_14px_34px_-10px_rgba(30,86,227,0.18)]"
    >
      {/* Top 3px brand accent line */}
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#1E56E3] via-amber-400 to-emerald-400 z-20" />

      {/* Fixed slide navigation (always accessible, never jumps during swipe) */}
      <div className="absolute top-5 right-5 sm:top-6 sm:right-6 lg:right-[34.5%] z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveIndex((prev) => (prev - 1 + PROMO_SLIDES.length) % PROMO_SLIDES.length)}
          className="w-6 h-6 rounded-full border border-slate-200/90 bg-white/90 hover:bg-white text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer shadow-xs"
          aria-label="Previous promotion"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <div className="flex items-center gap-1 px-1">
          {PROMO_SLIDES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Show promotion ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeIndex ? 'w-5 bg-[#1E56E3]' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setActiveIndex((prev) => (prev + 1) % PROMO_SLIDES.length)}
          className="w-6 h-6 rounded-full border border-slate-200/90 bg-white/90 hover:bg-white text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer shadow-xs"
          aria-label="Next promotion"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Horizontal swipe track */}
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {PROMO_SLIDES.map((slide) => {
          const PrimaryIcon = slide.primaryTag.icon;
          const SecondaryIcon = slide.secondaryTag.icon;
          return (
            <div
              key={slide.id}
              className="w-full shrink-0 grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[168px] sm:min-h-[188px]"
            >
              {/* Left Content Column */}
              <div className="lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between gap-4 relative z-10">
                {/* Top bar: status tags */}
                <div className="flex items-center gap-2.5 flex-wrap pr-28 sm:pr-32">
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
                    <span>{slide.secondaryTag.label}</span>
                  </span>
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

                {/* Primary CTA */}
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleBookClick}
                    className="px-5 py-2.5 rounded-xl bg-[#1E56E3] hover:bg-[#1649CC] text-white font-bold text-xs sm:text-[13px] shadow-md shadow-blue-500/20 transition inline-flex items-center gap-2 active:scale-95 cursor-pointer"
                  >
                    <span>{slide.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Right Visual Artwork Column */}
              <div className="hidden lg:block lg:col-span-4 relative overflow-hidden bg-[#EFF6FF]">
                <img
                  src={slide.imageSrc}
                  alt={slide.imageAlt}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                {/* Soft light-surface left edge blend */}
                <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#F1F6FF] to-transparent" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
