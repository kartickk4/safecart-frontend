import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  X, Printer, Sparkles, Palette, RefreshCw, ShieldCheck,
  Gift, Truck, Tag, LayoutGrid, Square, ChevronLeft, ChevronRight, Upload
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
  },
  {
    id: 'teddy-heart',
    name: 'Teddy Heart',
    tagline: 'Packed with Love',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FFF1F2" />
        {/* Ears */}
        <circle cx="22" cy="23" r="8" fill="#B45309" stroke="#78350F" strokeWidth="2" />
        <circle cx="58" cy="23" r="8" fill="#B45309" stroke="#78350F" strokeWidth="2" />
        <circle cx="22" cy="23" r="4" fill="#FDE68A" />
        <circle cx="58" cy="23" r="4" fill="#FDE68A" />
        {/* Head */}
        <ellipse cx="40" cy="36" rx="20" ry="17" fill="#D97706" stroke="#78350F" strokeWidth="2" />
        <ellipse cx="40" cy="41" rx="8" ry="6" fill="#FEF3C7" />
        <circle cx="32" cy="33" r="2.6" fill="#1E293B" />
        <circle cx="48" cy="33" r="2.6" fill="#1E293B" />
        <ellipse cx="40" cy="39" rx="3" ry="2" fill="#78350F" />
        {/* Big Pink Heart */}
        <path d="M40 69 C28 60, 22 51, 29 45 C34 41, 40 46, 40 49 C40 46, 46 41, 51 45 C58 51, 52 60, 40 69 Z" fill="#F43F5E" stroke="#9F1239" strokeWidth="1.8" />
      </svg>
    )
  },
  {
    id: 'cool-duck',
    name: 'Cool Duck',
    tagline: 'Peace & Fast Delivery',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FEF9C3" />
        {/* Body + Head */}
        <ellipse cx="40" cy="54" rx="16" ry="14" fill="#FACC15" stroke="#A16207" strokeWidth="2" />
        <circle cx="40" cy="34" r="16" fill="#FDE047" stroke="#A16207" strokeWidth="2" />
        {/* Sunglasses */}
        <rect x="24" y="27" width="14" height="9" rx="3" fill="#0F172A" />
        <rect x="42" y="27" width="14" height="9" rx="3" fill="#0F172A" />
        <line x1="38" y1="30" x2="42" y2="30" stroke="#0F172A" strokeWidth="2.5" />
        {/* Beak */}
        <ellipse cx="40" cy="40" rx="6" ry="3.5" fill="#F97316" stroke="#9A3412" strokeWidth="1.5" />
        {/* Sparkles */}
        <path d="M18 20 L20 24 L24 26 L20 28 L18 32 L16 28 L12 26 L16 24 Z" fill="#F59E0B" />
      </svg>
    )
  },
  {
    id: 'happy-avocado',
    name: 'Happy Avo',
    tagline: 'Fresh & Safe',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#ECFDF5" />
        {/* Outer Avocado */}
        <path d="M40 13 C52 13, 60 32, 60 48 C60 61, 51 69, 40 69 C29 69, 20 61, 20 48 C20 32, 28 13, 40 13 Z" fill="#15803D" stroke="#14532D" strokeWidth="2" />
        <path d="M40 17 C49 17, 56 34, 56 48 C56 58, 49 65, 40 65 C31 65, 24 58, 24 48 C24 34, 31 17, 40 17 Z" fill="#BEF264" />
        {/* Pit */}
        <circle cx="40" cy="51" r="10" fill="#92400E" stroke="#78350F" strokeWidth="1.5" />
        {/* Cute face */}
        <circle cx="34" cy="32" r="2.5" fill="#1E293B" />
        <circle cx="46" cy="32" r="2.5" fill="#1E293B" />
        <path d="M36 36 Q40 40 44 36" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        {/* Hearts */}
        <circle cx="15" cy="36" r="3" fill="#FB7185" />
        <circle cx="65" cy="34" r="3" fill="#FB7185" />
      </svg>
    )
  },
  {
    id: 'cozy-cat',
    name: 'Cozy Cat',
    tagline: 'Stress-Free Shipping',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FDF2F8" />
        {/* Pink Pillow */}
        <ellipse cx="40" cy="56" rx="26" ry="12" fill="#F9A8D4" stroke="#DB2777" strokeWidth="2" />
        {/* White Kitty */}
        <polygon points="24,36 27,20 38,30" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
        <polygon points="56,36 53,20 42,30" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
        <ellipse cx="40" cy="44" rx="18" ry="14" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
        {/* Sleeping eyes */}
        <path d="M30 43 Q33 46 36 43" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        <path d="M44 43 Q47 46 50 43" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        <path d="M37 48 Q40 50 43 48" fill="none" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
        {/* Heart */}
        <path d="M40 22 C36 19, 34 15, 37 13 C39 12, 40 14, 40 15 C40 14, 41 12, 43 13 C46 15, 44 19, 40 22 Z" fill="#F43F5E" />
      </svg>
    )
  },
  {
    id: 'boba-pink',
    name: 'Boba Pink',
    tagline: 'Sweet Treat Inside',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FFF1F2" />
        {/* Straw */}
        <rect x="43" y="10" width="5" height="18" rx="2" transform="rotate(12 45 18)" fill="#FB7185" stroke="#9F1239" strokeWidth="1.5" />
        {/* Cup */}
        <polygon points="24,28 56,28 51,66 29,66" fill="#FBCFE8" stroke="#9D174D" strokeWidth="2" />
        <path d="M23 28 C23 19, 57 19, 57 28 Z" fill="#FFFFFF" stroke="#9D174D" strokeWidth="2" />
        {/* Pearls */}
        <circle cx="34" cy="59" r="3" fill="#1E293B" />
        <circle cx="41" cy="61" r="3" fill="#1E293B" />
        <circle cx="47" cy="58" r="3" fill="#1E293B" />
        {/* Cute face */}
        <circle cx="34" cy="41" r="2.2" fill="#1E293B" />
        <circle cx="46" cy="41" r="2.2" fill="#1E293B" />
        <path d="M37 45 Q40 48 43 45" fill="none" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'boba-panda',
    name: 'Boba Panda',
    tagline: 'Vibing with Your Order',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#F3E8FF" />
        {/* Rainbow Headphones Band */}
        <path d="M17 42 C17 18, 63 18, 63 42" fill="none" stroke="#6366F1" strokeWidth="4.5" strokeLinecap="round" />
        <rect x="13" y="34" width="7" height="14" rx="3.5" fill="#EC4899" stroke="#1E293B" strokeWidth="1.5" />
        <rect x="60" y="34" width="7" height="14" rx="3.5" fill="#06B6D4" stroke="#1E293B" strokeWidth="1.5" />
        {/* Panda Ears & Head */}
        <circle cx="24" cy="24" r="7" fill="#1E293B" />
        <circle cx="56" cy="24" r="7" fill="#1E293B" />
        <ellipse cx="40" cy="43" rx="20" ry="17" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.2" />
        {/* Wink & Eye */}
        <ellipse cx="32" cy="41" rx="5" ry="6" fill="#1E293B" />
        <circle cx="33" cy="40" r="2" fill="#FFFFFF" />
        <path d="M44 41 Q48 37 52 41" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        {/* Mini Boba Cup */}
        <rect x="33" y="51" width="14" height="16" rx="3" fill="#FDE68A" stroke="#78350F" strokeWidth="1.8" />
        <circle cx="37" cy="63" r="1.8" fill="#1E293B" />
        <circle cx="43" cy="63" r="1.8" fill="#1E293B" />
      </svg>
    )
  },
  {
    id: 'shiba-pup',
    name: 'Shiba Pup',
    tagline: 'Happy Bandana Buddy',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FFEDD5" />
        {/* Ears */}
        <polygon points="21,32 25,14 37,25" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
        <polygon points="59,32 55,14 43,25" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
        {/* Head */}
        <ellipse cx="40" cy="39" rx="20" ry="17" fill="#FB923C" stroke="#7C2D12" strokeWidth="2" />
        <ellipse cx="40" cy="44" rx="15" ry="11" fill="#FFFFFF" />
        {/* Happy squinting eyes */}
        <path d="M29 36 Q33 32 37 36" fill="none" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M43 36 Q47 32 51 36" fill="none" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="40" cy="42" r="2.8" fill="#1E293B" />
        <path d="M36 46 Q40 51 44 46 Z" fill="#F43F5E" />
        {/* Red Bandana */}
        <polygon points="25,53 55,53 40,68" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.8" />
        <circle cx="40" cy="59" r="2" fill="#FFFFFF" />
      </svg>
    )
  },
  {
    id: 'carrot-bunny',
    name: 'Carrot Bunny',
    tagline: 'Hopping to Your Door',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FFF7ED" />
        {/* Bunny Ears */}
        <ellipse cx="32" cy="20" rx="5.5" ry="13" transform="rotate(-8 32 20)" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
        <ellipse cx="48" cy="20" rx="5.5" ry="13" transform="rotate(8 48 20)" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
        <ellipse cx="32" cy="21" rx="2.8" ry="8" transform="rotate(-8 32 21)" fill="#FDA4AF" />
        <ellipse cx="48" cy="21" rx="2.8" ry="8" transform="rotate(8 48 21)" fill="#FDA4AF" />
        {/* Head */}
        <ellipse cx="40" cy="43" rx="18" ry="15" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2" />
        <path d="M31 41 Q34 38 37 41" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M43 41 Q46 38 49 41" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
        {/* Carrot */}
        <polygon points="34,53 46,53 40,70" fill="#F97316" stroke="#9A3412" strokeWidth="1.8" />
        <path d="M37 53 L35 48 M40 53 L40 47 M43 53 L45 48" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'star-unicorn',
    name: 'Star Unicorn',
    tagline: 'Magical Unboxing',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FDF4FF" />
        {/* Golden Horn */}
        <polygon points="36,24 40,9 44,24" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.8" />
        {/* Rainbow Mane */}
        <circle cx="24" cy="30" r="7" fill="#EC4899" />
        <circle cx="56" cy="30" r="7" fill="#38BDF8" />
        {/* Head */}
        <ellipse cx="40" cy="39" rx="18" ry="15" fill="#FFFFFF" stroke="#7E22CE" strokeWidth="2" />
        <circle cx="33" cy="37" r="2.8" fill="#1E293B" />
        <path d="M44 37 Q47 34 50 37" fill="none" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
        {/* Golden Star */}
        <polygon points="40,48 43,55 51,55 45,60 47,68 40,63 33,68 35,60 29,55 37,55" fill="#FDE047" stroke="#CA8A04" strokeWidth="1.6" />
      </svg>
    )
  },
  {
    id: 'king-frog',
    name: 'King Frog',
    tagline: 'Rain-Proof Protection',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#DCFCE7" />
        {/* Leaf Umbrella */}
        <path d="M16 26 C26 12, 54 12, 64 26 Q40 22 16 26 Z" fill="#22C55E" stroke="#15803D" strokeWidth="2" />
        {/* Gold Crown */}
        <polygon points="31,32 34,23 40,28 46,23 49,32" fill="#FACC15" stroke="#B45309" strokeWidth="1.6" />
        {/* Frog Head */}
        <circle cx="31" cy="39" r="6" fill="#4ADE80" stroke="#15803D" strokeWidth="2" />
        <circle cx="49" cy="39" r="6" fill="#4ADE80" stroke="#15803D" strokeWidth="2" />
        <ellipse cx="40" cy="49" rx="18" ry="13" fill="#4ADE80" stroke="#15803D" strokeWidth="2" />
        <circle cx="31" cy="39" r="2.8" fill="#1E293B" />
        <circle cx="49" cy="39" r="2.8" fill="#1E293B" />
        <path d="M35 51 Q40 55 45 51" fill="none" stroke="#15803D" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'sleepy-kitten',
    name: 'Sleepy Kitten',
    tagline: 'Dreamy Cloud Express',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#EFF6FF" />
        {/* Blue Starry Nightcap */}
        <path d="M24 34 C28 14, 56 14, 58 34 Z" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="2" />
        <circle cx="58" cy="20" r="4" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.5" />
        {/* Kitten Head */}
        <ellipse cx="40" cy="44" rx="18" ry="14" fill="#94A3B8" stroke="#334155" strokeWidth="2" />
        <ellipse cx="40" cy="47" rx="13" ry="9" fill="#FFFFFF" />
        <path d="M30 45 Q33 48 36 45" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        <path d="M44 45 Q47 48 50 45" fill="none" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        {/* Fluffy Cloud */}
        <ellipse cx="29" cy="61" rx="10" ry="7" fill="#DBEAFE" />
        <ellipse cx="40" cy="62" rx="13" ry="8" fill="#DBEAFE" />
        <ellipse cx="51" cy="61" rx="10" ry="7" fill="#DBEAFE" />
      </svg>
    )
  },
  {
    id: 'astro-drip',
    name: 'Astro Drip',
    tagline: 'Out-of-World Drop',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#0F172A" />
        {/* Stars */}
        <circle cx="16" cy="22" r="1.5" fill="#38BDF8" />
        <circle cx="64" cy="24" r="1.5" fill="#F472B6" />
        <circle cx="60" cy="60" r="1.2" fill="#FACC15" />
        {/* Helmet */}
        <circle cx="40" cy="42" r="22" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="2" />
        {/* Dark Visor */}
        <rect x="23" y="29" width="34" height="22" rx="11" fill="#020617" stroke="#38BDF8" strokeWidth="2" />
        {/* Neon reflection */}
        <path d="M28 35 Q34 32 39 35" fill="none" stroke="#22D3EE" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="49" cy="42" r="2.5" fill="#F472B6" />
        {/* Suit Collar */}
        <rect x="26" y="61" width="28" height="7" rx="3.5" fill="#6366F1" />
      </svg>
    )
  },
  {
    id: 'cyber-drip',
    name: 'Cyber Visor',
    tagline: 'Main Character Energy',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#1E1B4B" />
        {/* Hoodie */}
        <path d="M18 66 C18 48, 62 48, 62 66 Z" fill="#7C3AED" stroke="#C4B5FD" strokeWidth="1.8" />
        {/* Head */}
        <rect x="22" y="22" width="36" height="30" rx="12" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.2" />
        {/* Neon Visor Eyes */}
        <rect x="28" y="33" width="9" height="5" rx="2.5" fill="#22D3EE" />
        <rect x="43" y="33" width="9" height="5" rx="2.5" fill="#22D3EE" />
        <path d="M35 44 L45 44" stroke="#EC4899" strokeWidth="2.5" strokeLinecap="round" />
        {/* Antenna */}
        <line x1="40" y1="14" x2="40" y2="22" stroke="#22D3EE" strokeWidth="2.5" />
        <circle cx="40" cy="13" r="3" fill="#EC4899" />
      </svg>
    )
  },
  {
    id: 'kicks-hype',
    name: 'Hype Kicks',
    tagline: 'Fresh Drop Delivered',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FEF2F2" />
        {/* High-top Sneaker */}
        <path d="M22 28 L38 28 L42 42 L60 44 C64 45, 65 53, 62 56 L18 56 Z" fill="#EF4444" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
        {/* Sole */}
        <rect x="17" y="55" width="46" height="7" rx="3" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
        {/* Lightning Bolt */}
        <polygon points="35,34 29,45 34,45 31,53 41,42 36,42" fill="#FACC15" stroke="#0F172A" strokeWidth="1" />
        {/* Laces */}
        <line x1="40" y1="35" x2="45" y2="33" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="42" y1="40" x2="48" y2="38" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'matcha-chill',
    name: 'Matcha Chill',
    tagline: 'Zero Stress Aesthetic',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#ECFDF5" />
        {/* Metal Straw */}
        <rect x="44" y="10" width="4.5" height="19" rx="2" transform="rotate(14 45 18)" fill="#94A3B8" stroke="#334155" strokeWidth="1.5" />
        {/* Iced Matcha Cup */}
        <polygon points="24,28 56,28 51,66 29,66" fill="#86EFAC" stroke="#166534" strokeWidth="2.2" />
        {/* Milk Swirl */}
        <path d="M25 32 Q40 38 55 32 L56 28 L24 28 Z" fill="#FFFFFF" />
        {/* Chill Shades */}
        <rect x="27" y="39" width="11" height="7" rx="2.5" fill="#0F172A" />
        <rect x="42" y="39" width="11" height="7" rx="2.5" fill="#0F172A" />
        <line x1="38" y1="42" x2="42" y2="42" stroke="#0F172A" strokeWidth="2" />
        <path d="M36 52 Q40 55 44 52" fill="none" stroke="#166534" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  },
  {
    id: 'ghost-vibe',
    name: 'Street Ghost',
    tagline: 'Lowkey Iconic',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#F1F5F9" />
        {/* Ghost Body */}
        <path d="M22 64 L22 38 C22 22, 58 22, 58 38 L58 64 L51 58 L45 64 L40 58 L35 64 L29 58 Z" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.4" strokeLinejoin="round" />
        {/* Backward Cap */}
        <path d="M24 28 C26 17, 52 17, 54 28 Z" fill="#2563EB" stroke="#0F172A" strokeWidth="2" />
        <rect x="15" y="25" width="14" height="4.5" rx="2" fill="#1D4ED8" stroke="#0F172A" strokeWidth="1.5" />
        {/* Shades */}
        <rect x="27" y="35" width="11" height="7" rx="2" fill="#0F172A" />
        <rect x="42" y="35" width="11" height="7" rx="2" fill="#0F172A" />
        <line x1="38" y1="38" x2="42" y2="38" stroke="#0F172A" strokeWidth="2" />
      </svg>
    )
  },
  {
    id: 'tape-retro',
    name: 'Lo-Fi Tape',
    tagline: 'Retro Beat Drop',
    render: () => (
      <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
        <circle cx="40" cy="40" r="36" fill="#FEF3C7" />
        {/* Cassette */}
        <rect x="15" y="24" width="50" height="32" rx="5" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
        <rect x="20" y="28" width="40" height="17" rx="2.5" fill="#F43F5E" />
        <rect x="24" y="32" width="32" height="9" rx="4.5" fill="#0F172A" />
        {/* Reels */}
        <circle cx="31" cy="36.5" r="3.5" fill="#FDE047" />
        <circle cx="49" cy="36.5" r="3.5" fill="#FDE047" />
        {/* Bottom trapezoid */}
        <polygon points="24,56 56,56 52,49 28,49" fill="#475569" />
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
const STORAGE_KEY_CUSTOM_COLOR = 'securekaro_brand_label_custom_color';
const STORAGE_KEY_MASCOT_MODE = 'securekaro_brand_label_mascot_mode';
const STORAGE_KEY_STICKER = 'securekaro_brand_label_sticker';
const STORAGE_KEY_CUSTOM_MASCOT = 'securekaro_brand_label_custom_mascot';
const STORAGE_KEY_QR_MODE = 'securekaro_brand_label_qr_mode';
const STORAGE_KEY_CUSTOM_QR_URL = 'securekaro_brand_label_custom_qr_url';

function normalizeSafeQrUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch (_) {}
  return '';
}

const CUTE_STICKERS = [
  { id: 'boxy', name: 'Boxy', src: '/mascots/boxy.jpg' },
  { id: 'mochi', name: 'Mochi', src: '/mascots/mochi.jpg' },
  { id: 'boba', name: 'Boba', src: '/mascots/boba.jpg' },
  { id: 'sunny', name: 'Sunny', src: '/mascots/sunny.jpg' },
  { id: 'teddy', name: 'Teddy', src: '/mascots/teddy.jpg' },
  { id: 'bloom', name: 'Bloom', src: '/mascots/bloom.jpg' },
];

function mixHex(hex, targetHex, ratio) {
  const clean = (h) => String(h || '').replace('#', '');
  const a = clean(hex);
  const b = clean(targetHex);
  if (a.length !== 6 || b.length !== 6) return hex;
  const parse = (s, i) => parseInt(s.slice(i, i + 2), 16);
  const chan = (i) => Math.round(parse(a, i) * (1 - ratio) + parse(b, i) * ratio);
  return `#${[0, 2, 4].map((i) => chan(i).toString(16).padStart(2, '0')).join('')}`;
}

function buildCustomTheme(hex) {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : '#1E56E3';
  return {
    id: 'custom',
    name: `Custom (${safeHex})`,
    primary: safeHex,
    secondary: mixHex(safeHex, '#FFFFFF', 0.28),
    softBg: mixHex(safeHex, '#FFFFFF', 0.92),
    border: mixHex(safeHex, '#FFFFFF', 0.68),
    badgeBg: mixHex(safeHex, '#FFFFFF', 0.84),
    badgeText: mixHex(safeHex, '#000000', 0.25),
  };
}

function BrandedLabelCard({ item, user, theme, labelStyle, customNote, mascotOffset, customMascotUrl, qrMode = 'verify', customQrUrl = '' }) {
  const baseIdx = getDefaultMascotIndex(item.shipmentId);
  const mascot = MASCOTS[(baseIdx + mascotOffset) % MASCOTS.length];
  const storeName = (user?.businessName || user?.fullName || item.senderName || 'SecureKaro Seller').trim();
  const storeInitial = storeName.charAt(0).toUpperCase() || 'S';
  const qrToken = item.inboxQrToken || item.shipmentId;
  const verifyQrUrl = `https://buyer.securekaro.in/qr-confirm/${qrToken}`;
  const safeCustomUrl = normalizeSafeQrUrl(customQrUrl);
  const qrUrl = (qrMode !== 'verify' && safeCustomUrl) ? safeCustomUrl : verifyQrUrl;
  const isCod = item.paymentMode === 'cod' || item.isCod;
  const amountText = new Intl.NumberFormat('en-IN').format(Number(item.amount) || 0);
  const addressText = item.receiverAddress || item.deliveryAddress || item.city || 'Address on carrier manifest';
  const pincodeText = item.receiverPincode || item.destinationPincode || '—';

  if (labelStyle === 'sticker') {
    return (
      <div
        className="bg-white rounded-[26px] p-4 sm:p-5 border-2 shadow-lg relative overflow-hidden"
        style={{ borderColor: theme.border }}
      >
        <div
          className="absolute top-0 left-0 right-0 h-2"
          style={{ background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary})` }}
        />

        <div className="flex items-center gap-4 pt-1">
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
              <div className="w-10 h-10 shrink-0 rounded-full overflow-hidden ring-2 ring-white shadow-xs flex items-center justify-center" style={{ backgroundColor: theme.softBg }}>
                {customMascotUrl ? (
                  <img
                    src={customMascotUrl}
                    alt="Label mascot"
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-9 h-9 flex items-center justify-center">
                    {mascot.render()}
                  </div>
                )}
              </div>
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
                {item.shipmentId}
              </span>
              <span className="text-[9.5px] font-bold text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                SecureKaro Shield
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="bg-white rounded-[24px] border-2 shadow-lg overflow-hidden"
      style={{ borderColor: theme.primary }}
    >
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

      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-dashed border-slate-200">
          <div className="min-w-0">
            <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-slate-400">Deliver To</p>
            <p className="text-sm font-black text-slate-900 truncate">{item.receiverName || 'Customer'}</p>
            <p className="text-[11px] text-slate-600 leading-snug mt-0.5 line-clamp-2">
              {addressText}
            </p>
            <p className="text-[11px] font-bold text-slate-800 mt-1 font-mono">
              PIN: {pincodeText} · Ph: {item.receiverPhone ? `••••${String(item.receiverPhone).slice(-4)}` : '—'}
            </p>
          </div>
          <div className="w-12 h-12 shrink-0 rounded-full overflow-hidden ring-2 ring-white shadow-xs flex items-center justify-center" style={{ backgroundColor: theme.softBg }}>
            {customMascotUrl ? (
              <img
                src={customMascotUrl}
                alt="Label mascot"
                className="w-12 h-12 rounded-full object-cover"
              />
            ) : (
              <div className="w-11 h-11 flex items-center justify-center">
                {mascot.render()}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-[10px] font-bold text-slate-500">
              Courier: <span className="text-slate-900">{formatCarrierName(item.carrierSlug || item.pickupCarrier || 'Express')}</span>
            </p>
            <p className="text-[10px] font-bold text-slate-500 font-mono">
              AWB: <span className="text-slate-900">{item.awbCode ? formatAwbCode(item.awbCode) : item.shipmentId}</span>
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
  );
}

export default function BrandedLabelModal({ isOpen, onClose, shipment, shipments = [], user }) {
  useModalBackButton(isOpen, onClose, 'branded_label');

  const printAreaRef = useRef(null);
  const bulkPrintRef = useRef(null);
  const [labelStyle, setLabelStyle] = useState('sticker'); // 'sticker' | 'shipping'
  const [printLayout, setPrintLayout] = useState('single'); // 'single' | 'four-up'
  const [previewIdx, setPreviewIdx] = useState(0);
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
  const [customColor, setCustomColor] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CUSTOM_COLOR);
      return saved && /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : '#E11D48';
    } catch (_) {
      return '#E11D48';
    }
  });
  const [mascotMode, setMascotMode] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_MASCOT_MODE);
      return saved && saved !== 'dicebear' ? saved : 'stickers';
    } catch (_) {
      return 'stickers';
    }
  });
  const [selectedStickerId, setSelectedStickerId] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_STICKER) || 'boxy';
    } catch (_) {
      return 'boxy';
    }
  });
  const [customMascotData, setCustomMascotData] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_CUSTOM_MASCOT) || '';
    } catch (_) {
      return '';
    }
  });
  const [mascotError, setMascotError] = useState('');
  const [qrMode, setQrMode] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_QR_MODE);
      return ['verify', 'review', 'social'].includes(saved) ? saved : 'verify';
    } catch (_) {
      return 'verify';
    }
  });
  const [customQrUrl, setCustomQrUrl] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_CUSTOM_QR_URL) || '';
    } catch (_) {
      return '';
    }
  });
  const mascotFileRef = useRef(null);

  const targetList = shipments && shipments.length > 0 ? shipments : shipment ? [shipment] : [];
  const isBulk = targetList.length > 1;

  useEffect(() => {
    if (isOpen) {
      setPreviewIdx(0);
      if (isBulk) setPrintLayout('four-up');
    }
  }, [isOpen, isBulk]);

  const activeItem = targetList[Math.min(previewIdx, Math.max(targetList.length - 1, 0))] || null;
  if (!isOpen || !activeItem) return null;

  const theme = themeId === 'custom'
    ? buildCustomTheme(customColor)
    : (LABEL_THEMES.find((t) => t.id === themeId) || LABEL_THEMES[0]);
  const activeSticker = CUTE_STICKERS.find((s) => s.id === selectedStickerId) || CUTE_STICKERS[0];
  const activeCustomMascotUrl = mascotMode === 'stickers'
    ? activeSticker.src
    : mascotMode === 'upload' && customMascotData
      ? customMascotData
      : '';
  const baseIdx = getDefaultMascotIndex(activeItem.shipmentId);
  const mascot = MASCOTS[(baseIdx + mascotOffset) % MASCOTS.length];
  const activeMascotName = mascotMode === 'stickers'
    ? `${activeSticker.name} Sticker`
    : mascotMode === 'upload' && customMascotData
      ? 'Custom Uploaded Mascot'
      : `${mascot.name} (${mascot.tagline})`;
  const perPage = labelStyle === 'sticker' ? 8 : 6;
  const pageCount = Math.max(1, Math.ceil(targetList.length / perPage));
  const goPrevPreview = () => setPreviewIdx((i) => (i - 1 + targetList.length) % targetList.length);
  const goNextPreview = () => setPreviewIdx((i) => (i + 1) % targetList.length);

  const handleSelectTheme = (id) => {
    setThemeId(id);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, id);
    } catch (_) {}
  };

  const handleCustomColorChange = (hex) => {
    setCustomColor(hex);
    setThemeId('custom');
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM_COLOR, hex);
      localStorage.setItem(STORAGE_KEY_THEME, 'custom');
    } catch (_) {}
  };

  const handleMascotModeChange = (mode) => {
    setMascotMode(mode);
    setMascotError('');
    try {
      localStorage.setItem(STORAGE_KEY_MASCOT_MODE, mode);
    } catch (_) {}
  };

  const handleSelectSticker = (id) => {
    setSelectedStickerId(id);
    setMascotMode('stickers');
    setMascotError('');
    try {
      localStorage.setItem(STORAGE_KEY_STICKER, id);
      localStorage.setItem(STORAGE_KEY_MASCOT_MODE, 'stickers');
    } catch (_) {}
  };

  const handleUploadMascot = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMascotError('Please select a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setMascotError('Image must be under 1 MB for crisp printing.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setCustomMascotData(dataUrl);
      setMascotMode('upload');
      setMascotError('');
      try {
        localStorage.setItem(STORAGE_KEY_CUSTOM_MASCOT, dataUrl);
        localStorage.setItem(STORAGE_KEY_MASCOT_MODE, 'upload');
      } catch (_) {}
    };
    reader.readAsDataURL(file);
  };

  const handleNoteChange = (val) => {
    setCustomNote(val);
    try {
      localStorage.setItem(STORAGE_KEY_NOTE, val);
    } catch (_) {}
  };

  const handleQrModeChange = (mode) => {
    setQrMode(mode);
    try {
      localStorage.setItem(STORAGE_KEY_QR_MODE, mode);
    } catch (_) {}
    if (mode === 'review' && (!customNote || customNote.includes('verify delivery'))) {
      handleNoteChange('Loved your order? Scan to leave us a quick review! ⭐');
    } else if (mode === 'social' && (!customNote || customNote.includes('verify delivery'))) {
      handleNoteChange('Scan to follow us & see our latest drops! 💖');
    } else if (mode === 'verify' && (customNote.includes('leave us a quick review') || customNote.includes('follow us'))) {
      handleNoteChange('Scan to verify delivery & unlock rewards!');
    }
  };

  const handleCustomQrUrlChange = (val) => {
    setCustomQrUrl(val);
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM_QR_URL, val);
    } catch (_) {}
  };

  const handlePrint = () => {
    if (!printAreaRef.current && !bulkPrintRef.current) {
      window.print();
      return;
    }
    const useBulkPages = isBulk && bulkPrintRef.current;
    const isA4Full = useBulkPages || printLayout === 'four-up';
    const rows = labelStyle === 'sticker' ? 4 : 3;
    const printWin = window.open('', '_blank', 'width=920,height=780');
    if (!printWin) {
      window.print();
      return;
    }

    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');

    const pageCss = isA4Full
      ? `@page { size: A4 portrait; margin: 6mm; }
         .a4-grid { display: grid; grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(${rows}, 1fr); gap: 5mm; width: 100%; height: calc(297mm - 12mm); box-sizing: border-box; align-items: stretch; }
         .a4-cell { break-inside: avoid; border: 1px dashed #cbd5e1; border-radius: 18px; padding: 2mm; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
         .a4-cell > * { width: 100% !important; max-width: 100% !important; }`
      : `@page { margin: 4mm; }
         .single-wrap { display: flex; justify-content: center; align-items: center; min-height: 95vh; padding: 8px; }`;

    let bodyMarkup = '';
    if (useBulkPages) {
      const cells = Array.from(bulkPrintRef.current.children).map((el) => `<div class="a4-cell">${el.innerHTML}</div>`);
      const pages = [];
      for (let i = 0; i < cells.length; i += perPage) {
        pages.push(cells.slice(i, i + perPage));
      }
      bodyMarkup = pages
        .map((page, idx) => `<div class="a4-grid" style="${idx < pages.length - 1 ? 'page-break-after: always;' : ''}">${page.join('')}</div>`)
        .join('');
    } else {
      const cardHtml = printAreaRef.current.innerHTML;
      const copies = isA4Full ? perPage : 1;
      const cardsMarkup = Array.from({ length: copies })
        .map(() => (isA4Full ? `<div class="a4-cell">${cardHtml}</div>` : `<div style="break-inside:avoid;">${cardHtml}</div>`))
        .join('');
      bodyMarkup = `<div class="${isA4Full ? 'a4-grid' : 'single-wrap'}">${cardsMarkup}</div>`;
    }

    printWin.document.write(`<!doctype html>
<html>
<head>
  <title>SecureKaro Branded Labels - ${isBulk ? `${targetList.length} Orders` : activeItem.shipmentId}</title>
  ${styles}
  <style>
    @media print { body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }
    body { background: #fff; margin: 0; font-family: 'Plus Jakarta Sans', Inter, system-ui, sans-serif; }
    ${pageCss}
  </style>
</head>
<body>
  ${bodyMarkup}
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
                {isBulk
                  ? `${targetList.length} customers selected · ${pageCount} Full A4 sheet${pageCount > 1 ? 's' : ''} (${perPage}/page)`
                  : `Colorful QR stickers with rotating cute mascots for ${activeItem.shipmentId}`}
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
                  <span>{labelStyle === 'sticker' ? '8× Full A4' : '6× Full A4'}</span>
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
              <div className="flex items-center gap-2 flex-wrap">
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
                {/* Unlimited Custom Color Picker */}
                <label
                  title="Pick any custom brand color"
                  className={`relative w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer overflow-hidden transition-transform ${
                    themeId === 'custom' ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 border-white' : 'border-slate-200 hover:scale-105'
                  }`}
                  style={{
                    background: themeId === 'custom'
                      ? customColor
                      : 'conic-gradient(#ef4444, #f59e0b, #10b981, #0ea5e9, #6366f1, #ec4899, #ef4444)'
                  }}
                >
                  <input
                    type="color"
                    aria-label="Choose unlimited custom label color"
                    value={customColor}
                    onChange={(e) => handleCustomColorChange(e.target.value)}
                    className="sr-only"
                  />
                </label>
                {themeId === 'custom' && (
                  <span className="text-[10px] font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                    {customColor.toUpperCase()}
                  </span>
                )}
              </div>
            </div>

            {/* Unlimited Mascot Source Controls */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Mascot Style
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-full text-[11px] font-bold">
                  {[
                    { id: 'stickers', label: 'Cute Stickers' },
                    { id: 'builtin', label: 'Built-in' },
                    { id: 'upload', label: 'Upload' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleMascotModeChange(m.id)}
                      className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                        mascotMode === m.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {mascotMode === 'stickers' && (
                <div className="flex items-center gap-2 flex-wrap pt-0.5">
                  {CUTE_STICKERS.map((st) => {
                    const active = selectedStickerId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleSelectSticker(st.id)}
                        title={st.name}
                        className={`flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border text-[11px] font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-blue-50 border-[#1E56E3] text-[#1E56E3] shadow-2xs ring-2 ring-blue-500/15'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        <img
                          src={st.src}
                          alt={st.name}
                          className="w-7 h-7 rounded-full object-cover bg-white border border-slate-200/80"
                        />
                        <span>{st.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {mascotMode === 'upload' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    ref={mascotFileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadMascot}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => mascotFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{customMascotData ? 'Change Mascot Image' : 'Upload PNG / JPG / WebP'}</span>
                  </button>
                  <span className="text-[10px] text-slate-500">Max 1 MB · Prints crisp &amp; offline</span>
                </div>
              )}

              {mascotError && (
                <p className="text-[11px] font-semibold text-rose-600">{mascotError}</p>
              )}
            </div>

            {/* QR Code Destination (Verify/Return, Review, or Social Link) */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  QR Destination
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-full text-[11px] font-bold flex-wrap">
                  {[
                    { id: 'verify', label: 'Verify / Return' },
                    { id: 'review', label: 'Review Link' },
                    { id: 'social', label: 'Social / Custom' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleQrModeChange(opt.id)}
                      className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                        qrMode === opt.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {qrMode !== 'verify' && (
                <div className="space-y-1">
                  <input
                    type="url"
                    aria-label={qrMode === 'review' ? 'Review page URL for QR code' : 'Social media or custom URL for QR code'}
                    value={customQrUrl}
                    onChange={(e) => handleCustomQrUrlChange(e.target.value)}
                    placeholder={
                      qrMode === 'review'
                        ? 'https://g.page/r/your-store/review or Trustpilot URL'
                        : 'https://instagram.com/yourbrand or WhatsApp link'
                    }
                    className="w-full px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
                  />
                  {!normalizeSafeQrUrl(customQrUrl) && (
                    <p className="text-[10px] text-amber-700 font-medium">
                      Enter a valid link above — until then, the QR defaults to your delivery/return link.
                    </p>
                  )}
                </div>
              )}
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
                placeholder="e.g. Scan to verify delivery & get 10% off next order!"
                className="w-full px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#1E56E3]"
              />
            </div>
          </div>

          {/* LIVE PRINTABLE PREVIEW */}
          <div className="flex flex-col items-center">
            {isBulk && (
              <div className="hidden sm:flex items-center justify-between gap-2 mb-3 px-3 py-1.5 rounded-full bg-white border border-slate-200/80 shadow-2xs text-xs font-bold text-slate-700 w-full max-w-[440px]">
                <button
                  type="button"
                  onClick={goPrevPreview}
                  className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
                  aria-label="Previous customer label"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="truncate">
                  Preview {previewIdx + 1} of {targetList.length}: {activeItem.receiverName || activeItem.shipmentId}
                </span>
                <button
                  type="button"
                  onClick={goNextPreview}
                  className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
                  aria-label="Next customer label"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="relative w-full max-w-[440px]">
              {isBulk && (
                <>
                  <button
                    type="button"
                    onClick={goPrevPreview}
                    aria-label="Previous customer label"
                    className="sm:hidden absolute -left-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/95 border border-slate-200 shadow-md flex items-center justify-center text-slate-700 active:scale-95 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextPreview}
                    aria-label="Next customer label"
                    className="sm:hidden absolute -right-2 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/95 border border-slate-200 shadow-md flex items-center justify-center text-slate-700 active:scale-95 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
              <div ref={printAreaRef} className="w-full">
                <BrandedLabelCard
                  item={activeItem}
                  user={user}
                  theme={theme}
                  labelStyle={labelStyle}
                  customNote={customNote}
                  mascotOffset={mascotOffset}
                  customMascotUrl={activeCustomMascotUrl}
                  qrMode={qrMode}
                  customQrUrl={customQrUrl}
                />
              </div>
            </div>
            {isBulk && (
              <div ref={bulkPrintRef} className="hidden" aria-hidden="true">
                {targetList.map((item) => (
                  <div key={item.shipmentId}>
                    <BrandedLabelCard
                      item={item}
                      user={user}
                      theme={theme}
                      labelStyle={labelStyle}
                      customNote={customNote}
                      mascotOffset={mascotOffset}
                      customMascotUrl={activeCustomMascotUrl}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-500">
            Active Mascot: <span className="font-bold text-slate-800">{activeMascotName}</span>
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
            <span>
              {isBulk
                ? `Print ${targetList.length} Labels (${pageCount} A4 Page${pageCount > 1 ? 's' : ''})`
                : printLayout === 'four-up'
                ? `Print Full A4 Sheet (${labelStyle === 'sticker' ? '8 Stickers' : '6 Labels'})`
                : 'Print Branded Label'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
