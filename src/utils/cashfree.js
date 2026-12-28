const CASHFREE_SDK_URL = 'https://sdk.cashfree.com/js/v3/cashfree.js';

let sdkPromise = null;

export const loadCashfreeSdk = () => {
  if (typeof window !== 'undefined' && typeof window.Cashfree === 'function') {
    return Promise.resolve(window.Cashfree);
  }
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${CASHFREE_SDK_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Cashfree));
      existing.addEventListener('error', () => {
        sdkPromise = null;
        reject(new Error('Failed to load Cashfree Checkout SDK.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = CASHFREE_SDK_URL;
    script.async = true;
    script.onload = () => {
      if (typeof window.Cashfree === 'function') {
        resolve(window.Cashfree);
      } else {
        sdkPromise = null;
        reject(new Error('Cashfree SDK loaded without initializing.'));
      }
    };
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error('Failed to load Cashfree Checkout SDK. Check your connection.'));
    };
    document.head.appendChild(script);
  });

  return sdkPromise;
};

/**
 * Open the official Cashfree PG v3 Checkout modal
 * @returns {Promise<{ error?: any, redirect?: boolean, paymentDetails?: any }>}
 */
export const openCashfreeCheckout = async ({ paymentSessionId, environment = 'production' }) => {
  if (!paymentSessionId) {
    throw new Error('Missing Cashfree payment session ID from server.');
  }
  const CashfreeFactory = await loadCashfreeSdk();
  const mode = environment === 'sandbox' ? 'sandbox' : 'production';
  const cashfree = CashfreeFactory({ mode });
  return cashfree.checkout({
    paymentSessionId,
    redirectTarget: '_modal'
  });
};
