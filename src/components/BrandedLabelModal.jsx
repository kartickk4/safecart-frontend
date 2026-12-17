import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  X, Printer, Sparkles, Palette, RefreshCw, ShieldCheck,
  Gift, Truck, Tag, LayoutGrid, Square
} from 'lucide-react';
import { useModalBackButton } from '../hooks/useModalBackButton';
import { formatCarrierName, formatAwbCode } from '../utils/formatters';

// 4 Vibrant Label Color Themes
const LABEL_THEMES = [
  {
    id: 'electric',
    name: 'SecureKaro Blue',
    primary: '#1E56E3',
    secondary: '#0EA5E9',
    softBg: '#EFF6FF',
    border: '#BFDBFE',
    badgeBg: '#DBEAFE',
    badgeText: '#1D4ED8'
  },
  {
    id: 'coral',
    name: 'Boutique Coral',
    primary: '#EA580C',
    secondary: '#F97316',
    softBg: '#FFF7ED',
    border: '#FED7AA',
    badgeBg: '#FFEDD5',
    badgeText: '#C2410C'
  },
  {
    id: 'mint',
    name: 'Fresh Mint',
    primary: '#059669',
    secondary: '#10B981',
    softBg: '#ECFDF5',
    border: '#A7F3D0',
    badgeBg: '#D1FAE5',
    badgeText: '#047857'
  },
  {
    id: 'plum',
    name: 'Festive Plum',
    primary: '#7C3AED',
    secondary: '#EC4899',
    softBg: '#F5F3FF',
    border: '#DDD6FE',
    badgeBg: '#EDE9FE',
    badgeText: '#6D28D9'
  },
  {
    id: 'gold',
    name: 'Sunshine Gold',
    primary: '#D97706',
    secondary: '#F59E0B',
    softBg: '#FFFBEB',
    border: '#FDE68A',
    badgeBg: '#FEF3C7',
    badgeText: '#B45309'
  },
  {
    id: 'berry',
    name: 'Berry Rose',
    primary: '#E11D48',
    secondary: '#FB7185',
    softBg: '#FFF1F2',
    border: '#FECDD3',
    badgeBg: '#FFE4E6',
    badgeText: '#BE123C'
  },
  {
    id: 'teal',
    name: 'Teal Ocean',
    primary: '#0D9488',
    secondary: '#06B6D4',
    softBg: '#F0FDFA',
    border: '#99F6E4',
    badgeBg: '#CCFBF1',
    badgeText: '#0F766E'
  },
  {
    id: 'noir',
    name: 'Midnight Noir',
    primary: '#0F172A',
    secondary: '#475569',
    softBg: '#F8FAFC',
    border: '#CBD5E1',
    badgeBg: '#E2E8F0',
    badgeText: '#0F172A'
  }
];

// 10 Original Copyright-Free Cute Cartoon Mascots (rendered as crisp inline SVGs for print & screen)
const MASCOTS = [
  {
    id: 'bittu-box',
    name: 'Bittu Box',
    tagline: 'Happy Parcel Buddy',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#EFF6FF" />
        {/* Box body */}
        <rect x="20" y="28" width="40" height="34" rx="8" fill="#F59E0B" stroke="#92400E" strokeWidth="2.5" />
        {/* Tape */}
        <rect x="35" y="28" width="10" height="12" rx="2" fill="#FEF3C7" />
        {/* Cute Cap */}
        <path d="M22 28 C22 16, 58 16, 58 28 Z" fill="#1E56E3" stroke="#1E3A8A" strokeWidth="2" />
        <rect x="46" y="24" width="16" height="5" rx="2.5" fill="#1E56E3" stroke="#1E3A8A" strokeWidth="1.5" />
        {/* Eyes & rosy cheeks */}
        <circle cx="32" cy="45" r="3" fill="#1E293B" />
        <circle cx="48" cy="45" r="3" fill="#1E293B" />
        <circle cx="33" cy="44" r="1" fill="#FFFFFF" />
        <circle cx="49" cy="44" r="1" fill="#FFFFFF" />
        <circle cx="27" cy="49" r="3" fill="#FB7185" opacity="0.65" />
        <circle cx="53" cy="49" r="3" fill="#FB7185" opacity="0.65" />
        <path d="M35 50 Q40 55 45 50" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'mochi-bot',
    name: 'Mochi Bot',
    tagline: 'Future Delivery Helper',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#E0F2FE" />
        {/* Ears/Bell */}
        <line x1="40" y1="10" x2="40" y2="18" stroke="#0284C7" strokeWidth="2.5" />
        <circle cx="40" cy="9" r="4" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.5" />
        {/* Round head */}
        <circle cx="40" cy="44" r="24" fill="#38BDF8" stroke="#0369A1" strokeWidth="2.5" />
        <ellipse cx="40" cy="48" rx="18" ry="16" fill="#FFFFFF" />
        {/* Eyes */}
        <ellipse cx="34" cy="36" rx="4" ry="5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
        <ellipse cx="46" cy="36" rx="4" ry="5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
        <circle cx="35" cy="37" r="2" fill="#0F172A" />
        <circle cx="45" cy="37" r="2" fill="#0F172A" />
        {/* Red nose & smile */}
        <circle cx="40" cy="43" r="3.5" fill="#EF4444" />
        <path d="M31 51 Q40 59 49 51" fill="none" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
        {/* Collar + Bell */}
        <path d="M24 62 Q40 66 56 62" stroke="#EF4444" strokeWidth="4" strokeLinecap="round" />
        <circle cx="40" cy="65" r="4" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.5" />
      </svg>
    )
  },
  {
    id: 'cheeku-kid',
    name: 'Cheeku Kid',
    tagline: 'Playful Thumbs Up',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FEF3C7" />
        {/* Hair */}
        <path d="M20 34 C20 16, 60 16, 60 34 C56 26, 24 26, 20 34 Z" fill="#1E293B" />
        {/* Face */}
        <circle cx="40" cy="41" r="19" fill="#FDE68A" stroke="#92400E" strokeWidth="2" />
        {/* Thick expressive brows */}
        <path d="M28 33 Q33 30 37 33" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
        <path d="M43 33 Q47 30 52 33" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
        {/* Eyes */}
        <circle cx="33" cy="39" r="3" fill="#1E293B" />
        <circle cx="47" cy="39" r="3" fill="#1E293B" />
        <circle cx="34" cy="38" r="1" fill="#FFFFFF" />
        <circle cx="48" cy="38" r="1" fill="#FFFFFF" />
        {/* Rosy cheeks */}
        <circle cx="26" cy="45" r="4" fill="#FB7185" opacity="0.7" />
        <circle cx="54" cy="45" r="4" fill="#FB7185" opacity="0.7" />
        {/* Big grin */}
        <path d="M33 47 Q40 54 47 47 Z" fill="#EF4444" stroke="#1E293B" strokeWidth="1.5" />
        {/* Red tee */}
        <path d="M24 62 Q40 57 56 62 L58 72 L22 72 Z" fill="#EF4444" />
      </svg>
    )
  },
  {
    id: 'piku-panda',
    name: 'Piku Panda',
    tagline: 'Gift Lover',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#ECFDF5" />
        {/* Ears */}
        <circle cx="23" cy="23" r="8" fill="#1E293B" />
        <circle cx="57" cy="23" r="8" fill="#1E293B" />
        {/* Head */}
        <ellipse cx="40" cy="42" rx="22" ry="19" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
        {/* Eye patches */}
        <ellipse cx="31" cy="40" rx="6" ry="7" transform="rotate(-15 31 40)" fill="#1E293B" />
        <ellipse cx="49" cy="40" rx="6" ry="7" transform="rotate(15 49 40)" fill="#1E293B" />
        <circle cx="32" cy="39" r="2.2" fill="#FFFFFF" />
        <circle cx="48" cy="39" r="2.2" fill="#FFFFFF" />
        {/* Pink cheeks & nose */}
        <circle cx="25" cy="48" r="3.5" fill="#F472B6" opacity="0.65" />
        <circle cx="55" cy="48" r="3.5" fill="#F472B6" opacity="0.65" />
        <ellipse cx="40" cy="47" rx="3" ry="2" fill="#1E293B" />
        <path d="M36 51 Q40 55 44 51" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        {/* Little Heart */}
        <path d="M40 69 C33 64, 30 59, 34 56 C37 54, 40 57, 40 59 C40 57, 43 54, 46 56 C50 59, 47 64, 40 69 Z" fill="#EC4899" />
      </svg>
    )
  },
  {
    id: 'sheru-rocket',
    name: 'Sheru Cub',
    tagline: 'Superfast Express',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FFF7ED" />
        {/* Mane */}
        <circle cx="40" cy="42" r="25" fill="#EA580C" />
        {/* Ears */}
        <circle cx="22" cy="24" r="6" fill="#F59E0B" stroke="#9A3412" strokeWidth="2" />
        <circle cx="58" cy="24" r="6" fill="#F59E0B" stroke="#9A3412" strokeWidth="2" />
        {/* Face */}
        <circle cx="40" cy="43" r="18" fill="#FBBF24" stroke="#9A3412" strokeWidth="2" />
        <circle cx="33" cy="39" r="2.8" fill="#1E293B" />
        <circle cx="47" cy="39" r="2.8" fill="#1E293B" />
        <circle cx="34" cy="38" r="1" fill="#FFFFFF" />
        <circle cx="48" cy="38" r="1" fill="#FFFFFF" />
        <polygon points="37,45 43,45 40,49" fill="#9A3412" />
        <path d="M35 51 Q40 55 45 51" fill="none" stroke="#9A3412" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'mimi-kitty',
    name: 'Mimi Kitty',
    tagline: 'Thank You Star',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FDF2F8" />
        {/* Cat ears */}
        <polygon points="20,34 25,16 37,27" fill="#FFFFFF" stroke="#DB2777" strokeWidth="2.2" />
        <polygon points="60,34 55,16 43,27" fill="#FFFFFF" stroke="#DB2777" strokeWidth="2.2" />
        {/* Head */}
        <ellipse cx="40" cy="44" rx="22" ry="18" fill="#FFFFFF" stroke="#DB2777" strokeWidth="2.2" />
        {/* Cute Bow */}
        <circle cx="53" cy="24" r="4" fill="#EC4899" />
        <circle cx="59" cy="27" r="3.5" fill="#F472B6" />
        {/* Eyes & Whiskers */}
        <circle cx="32" cy="42" r="2.8" fill="#1E293B" />
        <circle cx="48" cy="42" r="2.8" fill="#1E293B" />
        <ellipse cx="40" cy="47" rx="2.5" ry="1.8" fill="#FACC15" />
        <line x1="16" y1="43" x2="25" y2="44" stroke="#9D174D" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="16" y1="48" x2="25" y2="48" stroke="#9D174D" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="55" y1="44" x2="64" y2="43" stroke="#9D174D" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="55" y1="48" x2="64" y2="48" stroke="#9D174D" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'coco-bunny',
    name: 'Coco Bunny',
    tagline: 'Sweet Surprise',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FCE7F3" />
        {/* Long floppy ears */}
        <ellipse cx="30" cy="22" rx="6" ry="14" transform="rotate(-10 30 22)" fill="#FFFFFF" stroke="#DB2777" strokeWidth="2" />
        <ellipse cx="50" cy="22" rx="6" ry="14" transform="rotate(10 50 22)" fill="#FFFFFF" stroke="#DB2777" strokeWidth="2" />
        <ellipse cx="30" cy="23" rx="3" ry="9" transform="rotate(-10 30 23)" fill="#F9A8D4" />
        <ellipse cx="50" cy="23" rx="3" ry="9" transform="rotate(10 50 23)" fill="#F9A8D4" />
        {/* Head */}
        <ellipse cx="40" cy="48" rx="20" ry="17" fill="#FFFFFF" stroke="#DB2777" strokeWidth="2.2" />
        <circle cx="33" cy="46" r="2.8" fill="#1E293B" />
        <circle cx="47" cy="46" r="2.8" fill="#1E293B" />
        <circle cx="34" cy="45" r="1" fill="#FFFFFF" />
        <circle cx="48" cy="45" r="1" fill="#FFFFFF" />
        <ellipse cx="40" cy="51" rx="3" ry="2" fill="#F472B6" />
        <path d="M36 55 Q40 59 44 55" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'foxy-flash',
    name: 'Foxy Flash',
    tagline: 'Speedy & Smart',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FFEDD5" />
        {/* Fox ears */}
        <polygon points="18,34 24,14 37,26" fill="#EA580C" stroke="#9A3412" strokeWidth="2" />
        <polygon points="62,34 56,14 43,26" fill="#EA580C" stroke="#9A3412" strokeWidth="2" />
        {/* Face */}
        <ellipse cx="40" cy="45" rx="22" ry="18" fill="#F97316" stroke="#9A3412" strokeWidth="2" />
        {/* White cheeks */}
        <path d="M19 46 Q29 42 40 58 Q25 60 19 46 Z" fill="#FFFFFF" />
        <path d="M61 46 Q51 42 40 58 Q55 60 61 46 Z" fill="#FFFFFF" />
        <circle cx="32" cy="42" r="2.8" fill="#1E293B" />
        <circle cx="48" cy="42" r="2.8" fill="#1E293B" />
        <circle cx="40" cy="52" r="3.2" fill="#1E293B" />
      </svg>
    )
  },
  {
    id: 'dino-dash',
    name: 'Dino Dash',
    tagline: 'Safe & Strong',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#DCFCE7" />
        {/* Spikes */}
        <polygon points="36,15 40,8 44,15" fill="#F59E0B" />
        <polygon points="48,18 54,12 55,21" fill="#F59E0B" />
        {/* Head */}
        <ellipse cx="40" cy="44" rx="21" ry="19" fill="#22C55E" stroke="#15803D" strokeWidth="2.2" />
        <ellipse cx="40" cy="51" rx="14" ry="10" fill="#BBF7D0" />
        <circle cx="32" cy="39" r="3" fill="#1E293B" />
        <circle cx="48" cy="39" r="3" fill="#1E293B" />
        <circle cx="33" cy="38" r="1" fill="#FFFFFF" />
        <circle cx="49" cy="38" r="1" fill="#FFFFFF" />
        <path d="M34 49 Q40 54 46 49" fill="none" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'ollie-owl',
    name: 'Ollie Owl',
    tagline: '24/7 Watchful Shield',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#EDE9FE" />
        {/* Body */}
        <ellipse cx="40" cy="44" rx="22" ry="21" fill="#8B5CF6" stroke="#5B21B6" strokeWidth="2.2" />
        <ellipse cx="40" cy="53" rx="13" ry="10" fill="#DDD6FE" />
        {/* Big glasses eyes */}
        <circle cx="31" cy="38" r="8" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.2" />
        <circle cx="49" cy="38" r="8" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.2" />
        <line x1="39" y1="38" x2="41" y2="38" stroke="#1E293B" strokeWidth="2.2" />
        <circle cx="31" cy="38" r="3" fill="#1E293B" />
        <circle cx="49" cy="38" r="3" fill="#1E293B" />
        {/* Beak */}
        <polygon points="37,44 43,44 40,50" fill="#F59E0B" />
      </svg>
    )
  }
];

function getDefaultMascotIndex(shipmentId = '') {
  const str = String(shipmentId || 'SPL');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % MASCOTS.length;
  }
  return Math.abs(hash) % MASCOTS.length;
}

const STORAGE_KEY_NOTE = 'securekaro_brand_label_note';
const STORAGE_KEY_THEME = 'securekaro_brand_label_theme';

export default function BrandedLabelModal({ isOpen, onClose, shipment, user }) {
  useModalBackButton(isOpen, onClose, 'branded_label');

  const printAreaRef = useRef(null);
  const [labelStyle, setLabelStyle] = useState('sticker'); // 'sticker' | 'shipping'
  const [printLayout, setPrintLayout] = useState('single'); // 'single' | 'four-up'
  const [themeId, setThemeId] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_THEME) || 'electric';
    } catch (_) {
      return 'electric';
    }
  });
  const [customNote, setCustomNote] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_NOTE) || 'Scan to verify delivery & unlock rewards!';
    } catch (_) {
      return 'Scan to verify delivery & unlock rewards!';
    }
  });
  const [mascotOffset, setMascotOffset] = useState(0);

  if (!isOpen || !shipment) return null;

  const theme = LABEL_THEMES.find((t) => t.id === themeId) || LABEL_THEMES[0];
  const baseIdx = getDefaultMascotIndex(shipment.shipmentId);
  const mascot = MASCOTS[(baseIdx + mascotOffset) % MASCOTS.length];

  const storeName = (user?.businessName || user?.fullName || shipment.senderName || 'SecureKaro Seller').trim();
  const storeInitial = storeName.charAt(0).toUpperCase() || 'S';
  const qrUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://securekaro.in'}/qr-confirm/${shipment.shipmentId}`;
  const isCod = shipment.paymentMode === 'cod' || shipment.isCod;
  const amountText = new Intl.NumberFormat('en-IN').format(Number(shipment.amount) || 0);

  const handleSelectTheme = (id) => {
    setThemeId(id);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, id);
    } catch (_) {}
  };

  const handleNoteChange = (val) => {
    setCustomNote(val);
    try {
      localStorage.setItem(STORAGE_KEY_NOTE, val);
    } catch (_) {}
  };

  const handlePrint = () => {
    if (!printAreaRef.current) {
      window.print();
      return;
    }
    const cardHtml = printAreaRef.current.innerHTML;
    const copies = printLayout === 'four-up' ? 4 : 1;
    const printWin = window.open('', '_blank', 'width=860,height=720');
    if (!printWin) {
      window.print();
      return;
    }

    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');

    const gridClass =
      printLayout === 'four-up'
        ? 'display:grid;grid-template-columns:repeat(2,1fr);gap:14px;padding:16px;'
        : 'display:flex;justify-content:center;align-items:center;min-height:95vh;padding:16px;';

    const cardsMarkup = Array.from({ length: copies })
      .map(() => `<div style="break-inside:avoid;">${cardHtml}</div>`)
      .join('');

    printWin.document.write(`<!doctype html>
<html>
<head>
  <title>SecureKaro Branded Label - ${shipment.shipmentId}</title>
  ${styles}
  <style>
    @media print { body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }
    body { background: #fff; margin: 0; font-family: 'Plus Jakarta Sans', Inter, system-ui, sans-serif; }
  </style>
</head>
<body>
  <div style="${gridClass}">${cardsMarkup}</div>
  <script>setTimeout(function(){ window.print(); }, 350);</script>
</body>
</html>`);
    printWin.document.close();
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[105] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200/80 overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Studio Header */}
        <div className="px-5 py-3.5 border-b border-slate-200/70 flex items-center justify-between bg-[#F7F9FC]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#1E56E3] text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
                SecureKaro Label &amp; Mascot Studio
              </h3>
              <p className="text-[11px] text-slate-500">
                Colorful QR stickers with rotating cute mascots for {shipment.shipmentId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close label studio"
            className="p-2 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer btn-press"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 bg-[#F2F5FA]">
          {/* Controls Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Label Style Toggle */}
            <div className="bg-white p-1.5 rounded-full border border-slate-200/80 flex items-center gap-1 shadow-2xs">
              <button
                type="button"
                onClick={() => setLabelStyle('sticker')}
                className={`flex-1 py-2 px-3 rounded-full text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  labelStyle === 'sticker' ? 'bg-[#1E56E3] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Thank You QR Sticker</span>
              </button>
              <button
                type="button"
                onClick={() => setLabelStyle('shipping')}
                className={`flex-1 py-2 px-3 rounded-full text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  labelStyle === 'shipping' ? 'bg-[#1E56E3] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Full Box Label</span>
              </button>
            </div>

            {/* Print Layout + Mascot Rotate */}
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-white p-1 rounded-full border border-slate-200/80 flex items-center shadow-2xs">
                <button
                  type="button"
                  onClick={() => setPrintLayout('single')}
                  className={`flex-1 py-1.5 px-2.5 rounded-full text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1 ${
                    printLayout === 'single' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  <Square className="w-3 h-3" />
                  <span>1× 4×6</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintLayout('four-up')}
                  className={`flex-1 py-1.5 px-2.5 rounded-full text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1 ${
                    printLayout === 'four-up' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  <LayoutGrid className="w-3 h-3" />
                  <span>4× A4</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMascotOffset((prev) => prev + 1)}
                className="px-3.5 py-2 rounded-full bg-white border border-slate-200/85 text-xs font-bold text-slate-800 hover:bg-slate-50 shadow-2xs flex items-center gap-1.5 cursor-pointer btn-press shrink-0"
                title="Switch cute cartoon mascot"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#1E56E3]" />
                <span>Next Mascot</span>
              </button>
            </div>
          </div>

          {/* Theme Palette + Custom Note */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/75 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" />
                Color Theme
              </span>
              <div className="flex items-center gap-2">
                {LABEL_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTheme(t.id)}
                    title={t.name}
                    className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                      themeId === t.id ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 border-white' : 'border-white/80 hover:scale-105'
                    }`}
                    style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center gap-1.5">
                <Tag className="w-3 h-3" />
                Your Custom Hook / Offer Line
              </label>
              <input
                type="text"
                maxLength={65}
                value={customNote}
                onChange={(e) => handleNoteChange(e.target.value)}
                placeholder="e.g. Scan for ₹10 cashback & 10% off next order!"
                className="w-full px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
              />
            </div>
          </div>

          {/* LIVE PRINTABLE PREVIEW */}
          <div className="flex justify-center">
            <div ref={printAreaRef} className="w-full max-w-[440px]">
              {labelStyle === 'sticker' ? (
                /* ── THANK YOU & MASCOT QR STICKER (Inspired by "Har parcel pe yeh QR") ── */
                <div
                  className="bg-white rounded-[26px] p-4 sm:p-5 border-2 shadow-lg relative overflow-hidden"
                  style={{ borderColor: theme.border }}
                >
                  {/* Top colorful accent bar */}
                  <div
                    className="absolute top-0 left-0 right-0 h-2"
                    style={{ background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})` }}
                  />

                  <div className="flex items-center gap-4 pt-1">
                    {/* Left: Colorful Corner-Bracketed QR */}
                    <div
                      className="relative p-2.5 rounded-2xl shrink-0"
                      style={{ backgroundColor: theme.softBg }}
                    >
                      <span className="absolute top-1 left-1 w-3.5 h-3.5 border-t-[3px] border-l-[3px] rounded-tl-md" style={{ borderColor: theme.primary }} />
                      <span className="absolute top-1 right-1 w-3.5 h-3.5 border-t-[3px] border-r-[3px] rounded-tr-md" style={{ borderColor: theme.primary }} />
                      <span className="absolute bottom-1 left-1 w-3.5 h-3.5 border-b-[3px] border-l-[3px] rounded-bl-md" style={{ borderColor: theme.primary }} />
                      <span className="absolute bottom-1 right-1 w-3.5 h-3.5 border-b-[3px] border-r-[3px] rounded-br-md" style={{ borderColor: theme.primary }} />
                      <div className="bg-white p-1.5 rounded-xl">
                        <QRCodeSVG value={qrUrl} size={114} level="M" includeMargin={false} />
                      </div>
                    </div>

                    {/* Right: Store Brand + Thank You + Cute Mascot */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div
                            className="w-6 h-6 rounded-full text-white text-[11px] font-black flex items-center justify-center shrink-0"
                            style={{ backgroundColor: theme.primary }}
                          >
                            {storeInitial}
                          </div>
                          <span className="text-xs font-extrabold text-slate-900 truncate">{storeName}</span>
                        </div>
                        <div className="w-12 h-12 shrink-0 -mr-1 -mt-1">{mascot.render()}</div>
                      </div>

                      <div className="mt-1">
                        <h4
                          className="text-xl font-black tracking-tight leading-none"
                          style={{ color: theme.primary }}
                        >
                          Thank you!
                        </h4>
                        <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-snug">
                          {customNote || 'Scan to verify delivery & unlock rewards!'}
                        </p>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold tracking-wider"
                          style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                        >
                          {shipment.shipmentId}
                        </span>
                        <span className="text-[9.5px] font-bold text-slate-500 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" />
                          SecureKaro Shield
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* ── FULL SECUREKARO BRANDED SHIPPING BOX LABEL ── */
                <div
                  className="bg-white rounded-[24px] border-2 shadow-lg overflow-hidden"
                  style={{ borderColor: theme.primary }}
                >
                  {/* Header Strip */}
                  <div
                    className="px-4 py-3 text-white flex items-center justify-between"
                    style={{ background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})` }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-white text-slate-900 text-xs font-black flex items-center justify-center shrink-0">
                        {storeInitial}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{storeName}</p>
                        <p className="text-[9.5px] text-white/85 font-semibold">Protected by SecureKaro</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-xs text-[10px] font-black uppercase tracking-wider shrink-0">
                      {isCod ? `COD ₹${amountText}` : 'PREPAID'}
                    </span>
                  </div>

                  {/* Body: Receiver Address + Mascot + QR */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-dashed border-slate-200">
                      <div className="min-w-0">
                        <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">Deliver To</p>
                        <p className="text-sm font-black text-slate-900 truncate">{shipment.receiverName || 'Customer'}</p>
                        <p className="text-[11px] text-slate-600 leading-snug mt-0.5 line-clamp-2">
                          {shipment.deliveryAddress || 'Address on carrier manifest'}
                        </p>
                        <p className="text-[11px] font-bold text-slate-800 mt-1 font-mono">
                          PIN: {shipment.destinationPincode || '—'} · Ph: {shipment.receiverPhone ? `••••${String(shipment.receiverPhone).slice(-4)}` : '—'}
                        </p>
                      </div>
                      <div className="w-14 h-14 shrink-0">{mascot.render()}</div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-[10px] font-bold text-slate-500">
                          Courier: <span className="text-slate-900">{formatCarrierName(shipment.carrierSlug || shipment.pickupCarrier || 'Express')}</span>
                        </p>
                        <p className="text-[10px] font-bold text-slate-500 font-mono">
                          AWB: <span className="text-slate-900">{shipment.awbCode ? formatAwbCode(shipment.awbCode) : shipment.shipmentId}</span>
                        </p>
                        <p className="text-[10.5px] font-bold mt-1" style={{ color: theme.primary }}>
                          {customNote}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-xl border border-slate-200 bg-white shrink-0">
                        <QRCodeSVG value={qrUrl} size={74} level="M" includeMargin={false} />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <p className="text-center text-[11px] text-slate-500">
            Active Mascot: <span className="font-bold text-slate-800">{mascot.name}</span> ({mascot.tagline}) · Auto-rotates on every parcel
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200/80 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2.5 rounded-full bg-[#1E56E3] hover:bg-[#1649CC] text-white text-xs font-extrabold shadow-md shadow-blue-600/20 flex items-center gap-2 cursor-pointer btn-press"
          >
            <Printer className="w-4 h-4" />
            <span>{printLayout === 'four-up' ? 'Print 4-Stickers Sheet (A4)' : 'Print Branded Label'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
