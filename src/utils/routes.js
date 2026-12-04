export const TAB_ROUTES = {
  'login': '/login',
  'register': '/register',
  'dashboard': '/dashboard',
  'shipments-list': '/orders',
  'create-shipment': '/create-shipment',
  'ai-agent': '/ai-agent',
  'track': '/track',
  'delivery-confirm': '/delivery-confirm',
  'wallet': '/wallet',
  'refer': '/refer',
  'notifications': '/notifications',
  'profile': '/profile',
  'support': '/support',
  'legal': '/legal',
  'contact': '/contact',
  'terms': '/terms',
  'privacy': '/privacy',
  'shipping': '/shipping',
  'refunds': '/refunds',
  'services': '/pricing',
  'rate-calculator': '/rate-calculator',
  'roi-calculator': '/roi-calculator',
  'return-orders': '/return-orders',
  'return-tracking': '/return-tracking',
  'admin': import.meta.env.VITE_ADMIN_PATH || '/sk-ops-console-9x'
};

export const ROUTE_TABS = {
  '': 'dashboard',
  '/': 'dashboard',
  '/login': 'login',
  '/signin': 'login',
  '/sign-in': 'login',
  '/auth': 'login',
  '/signup': 'register',
  '/register': 'register',
  '/create-account': 'register',
  '/dashboard': 'dashboard',
  '/orders': 'shipments-list',
  '/shipments': 'shipments-list',
  '/create-shipment': 'create-shipment',
  '/ship': 'create-shipment',
  '/ai-agent': 'ai-agent',
  '/track': 'track',
  '/tracking': 'track',
  '/delivery-confirm': 'delivery-confirm',
  '/sign-off': 'delivery-confirm',
  '/wallet': 'wallet',
  '/payouts': 'wallet',
  '/escrow': 'wallet',
  '/refer': 'refer',
  '/notifications': 'notifications',
  '/profile': 'profile',
  '/support': 'support',
  '/help': 'support',
  '/legal': 'legal',
  '/compliance': 'legal',
  '/contact': 'contact',
  '/contact-us': 'contact',
  '/terms': 'terms',
  '/terms-and-conditions': 'terms',
  '/terms-conditions': 'terms',
  '/privacy': 'privacy',
  '/privacy-policy': 'privacy',
  '/shipping': 'shipping',
  '/shipping-policy': 'shipping',
  '/shipping-and-delivery': 'shipping',
  '/refunds': 'refunds',
  '/refund-policy': 'refunds',
  '/cancellation': 'refunds',
  '/cancellation-and-refund': 'refunds',
  '/cancellation-policy': 'refunds',
  '/services': 'services',
  '/pricing': 'services',
  '/products-and-services': 'services',
  '/rate-calculator': 'rate-calculator',
  '/rates': 'rate-calculator',
  '/shipping-rate-calculator': 'rate-calculator',
  '/roi-calculator': 'roi-calculator',
  '/calculator': 'roi-calculator',
  '/return-orders': 'return-orders',
  '/return-tracking': 'return-tracking',
  [import.meta.env.VITE_ADMIN_PATH || '/sk-ops-console-9x']: 'admin'
};

export const TAB_TITLES = {
  'login': 'Sign In | SecureKaro — Logistics & Shipping Software',
  'register': 'Create Account | SecureKaro — Logistics & Shipping Software',
  'dashboard': 'Dashboard | SecureKaro — Logistics & Shipping Software',
  'shipments-list': 'Orders & Shipments | SecureKaro Courier Platform',
  'create-shipment': 'Book Courier Shipment | SecureKaro Shipping Software',
  'ai-agent': 'AI Shipping Agent | SecureKaro Automation',
  'track': 'Live Tracking & Journey | SecureKaro',
  'delivery-confirm': 'Delivery Sign-Off & Verification | SecureKaro',
  'wallet': 'Wallet History & Payouts | SecureKaro',
  'refer': 'Refer & Earn Ambassador Hub | SecureKaro',
  'notifications': 'Notification Center | SecureKaro',
  'profile': 'Profile & Bank Payout Settings | SecureKaro',
  'support': '24/7 Help & Support | SecureKaro',
  'legal': 'Legal & Merchant Compliance | SecureKaro',
  'contact': 'Contact Us | SecureKaro Logistics',
  'terms': 'Terms & Conditions of Service | SecureKaro',
  'privacy': 'Privacy Policy & Data Protection | SecureKaro',
  'shipping': 'Shipping & Delivery Policy | SecureKaro',
  'refunds': 'Refunds & Cancellation Policy | SecureKaro',
  'services': 'Products & Services (INR Pricing) | SecureKaro',
  'rate-calculator': 'Shipping Rate Calculator | SecureKaro — Courier Comparison',
  'roi-calculator': 'COD vs Shipping Savings Calculator | SecureKaro',
  'return-orders': 'Return Orders & Reverse Logistics | SecureKaro',
  'return-tracking': 'Return Package Tracking | SecureKaro',
  'admin': 'Executive Admin Console | SecureKaro',
  'not-found': 'Page Not Found (404) | SecureKaro'
};

export const TAB_DESCRIPTIONS = {
  'login': 'Sign in to your SecureKaro account to book B2C couriers, compare shipping rates, and verify parcel deliveries.',
  'register': 'Create a free SecureKaro merchant or receiver account for multi-carrier courier booking and delivery verification.',
  'dashboard': 'View real-time shipment analytics, COD payouts, active courier dispatches, and delivery verification metrics on SecureKaro.',
  'shipments-list': 'Manage, filter, and track all your B2C orders, AWB labels, and parcel shipments across integrated courier partners.',
  'create-shipment': 'Book a new courier shipment in seconds, compare carrier rates, generate shipping labels, and schedule doorstep pickups.',
  'ai-agent': 'Automate courier selection, NDR follow-ups, and shipping workflows with the SecureKaro AI Shipping Agent.',
  'track': 'Track any SecureKaro parcel in real time with live courier milestones, AWB status updates, and delivery confirmation.',
  'delivery-confirm': 'Verify parcel condition and complete secure digital delivery sign-off with OTP and photo proof on SecureKaro.',
  'wallet': 'Check your SecureKaro wallet balance, recharge shipping credits, and review COD settlement and payout history.',
  'refer': 'Invite D2C brands and sellers to SecureKaro and earn referral rewards on every verified shipment.',
  'notifications': 'Stay updated with instant alerts for shipment dispatches, delivery exceptions, wallet credits, and payouts.',
  'profile': 'Update your SecureKaro business profile, pickup addresses, KYC details, and bank payout settings.',
  'support': 'Get 24/7 customer support for courier pickups, AWB tracking, COD settlements, and delivery disputes on SecureKaro.',
  'legal': 'Review SecureKaro merchant compliance guidelines, prohibited items list, and statutory logistics disclosures.',
  'contact': 'Contact SecureKaro Logistics for enterprise shipping plans, API integrations, and parcel support across India.',
  'terms': 'Read the SecureKaro Terms and Conditions governing B2C courier aggregation, platform usage, and merchant obligations.',
  'privacy': 'Learn how SecureKaro protects your personal, shipment, and payment data under our Privacy Policy.',
  'shipping': 'Review SecureKaro shipping timelines, pickup SLAs, serviceable pin codes, and parcel delivery policies.',
  'refunds': 'Understand SecureKaro cancellation rules, wallet credit refunds, and dispute resolution timelines.',
  'services': 'Explore SecureKaro B2C shipping plans, transparent INR pricing, and multi-carrier logistics features.',
  'rate-calculator': 'Calculate and compare B2C courier shipping rates across leading Indian carriers by weight, pin code, and COD mode.',
  'roi-calculator': 'Estimate your monthly savings on RTO reduction, COD protection, and shipping rates with SecureKaro.',
  'return-orders': 'Manage customer return requests, reverse pickups, and quality checks from your SecureKaro return orders hub.',
  'return-tracking': 'Track reverse logistics shipments and monitor return parcel status from pickup to warehouse delivery.',
  'admin': 'SecureKaro executive operations console for platform monitoring, carrier routing, and merchant administration.',
  'not-found': 'The requested SecureKaro page could not be found. Return to tracking, rate calculator, or your shipping dashboard.'
};

const PUBLIC_TABS = [
  'login', 'register', 'track', 'delivery-confirm', 'support', 'legal', 'contact',
  'terms', 'privacy', 'shipping', 'refunds', 'services', 'rate-calculator', 'roi-calculator', 'not-found'
];

function resolveQueryOrHashTab(hasToken) {
  const searchParams = new URLSearchParams(window.location.search);
  const tabParam = searchParams.get('tab');
  if (tabParam && (TAB_ROUTES[tabParam] || ROUTE_TABS['/' + tabParam])) {
    const found = TAB_ROUTES[tabParam] ? tabParam : ROUTE_TABS['/' + tabParam];
    if (!hasToken && !PUBLIC_TABS.includes(found)) {
      return 'login';
    }
    return found;
  }

  const hash = window.location.hash.replace(/^#/, '');
  if (hash && ROUTE_TABS['/' + hash]) {
    const found = ROUTE_TABS['/' + hash];
    if (!hasToken && !PUBLIC_TABS.includes(found)) {
      return 'login';
    }
    return found;
  }

  return null;
}

export function getTabFromLocation() {
  if (typeof window === 'undefined') return 'dashboard';

  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const hasToken = Boolean(localStorage.getItem('securekaro_token'));
  const queryOrHashTab = resolveQueryOrHashTab(hasToken);

  // If user visits root '/' or empty path
  if (pathname === '' || pathname === '/') {
    if (queryOrHashTab) {
      return queryOrHashTab;
    }
    if (!hasToken) {
      return 'login';
    }
    try {
      const lastTab = localStorage.getItem('securekaro_last_tab');
      if (lastTab && lastTab !== 'login' && lastTab !== 'register' && TAB_ROUTES[lastTab]) {
        const savedRole = localStorage.getItem('securekaro_active_role');
        const isSupp = savedRole === 'Supplier';
        if (!isSupp && (lastTab === 'dashboard' || lastTab === 'create-shipment' || lastTab === 'return-orders' || lastTab === 'ai-agent')) {
          return 'shipments-list';
        }
        return lastTab;
      }
    } catch (_) { }
    const savedRole = localStorage.getItem('securekaro_active_role');
    return savedRole === 'Receiver' ? 'shipments-list' : 'dashboard';
  }

  if (ROUTE_TABS[pathname]) {
    const matchedTab = ROUTE_TABS[pathname];
    if (!hasToken && !PUBLIC_TABS.includes(matchedTab)) {
      return 'login';
    }
    return matchedTab;
  }

  if (queryOrHashTab) {
    return queryOrHashTab;
  }

  return 'not-found';
}
