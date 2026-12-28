import axios from 'axios';
import { Capacitor } from '@capacitor/core';

const LIVE_BACKEND_URL = 'https://safecart-backend-1.onrender.com/api/v1';

const isDomainOrSubdomain = (hostname, rootDomain) =>
  typeof hostname === 'string' && (hostname === rootDomain || hostname.endsWith(`.${rootDomain}`));

const isSafeDirectLabelUrl = (directUrl) => {
  if (!directUrl || typeof directUrl !== 'string') return false;
  try {
    const parsed = new URL(directUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.pathname.includes('dummy.pdf') || parsed.pathname.includes('/api/v1/shipments')) return false;
    if (parsed.searchParams.has('X-Amz-Expires')) return false;
    if (isDomainOrSubdomain(parsed.hostname, 'files.nimbuspost.com')) return false;
    if (isDomainOrSubdomain(parsed.hostname, 'dale.shadowfax.in')) return false;
    return true;
  } catch (_) {
    return false;
  }
};

const getBaseUrl = () => {
  // 1. Mobile Native App Check (Capacitor Android & iOS)
  // Inside the APK, origin is https://localhost or capacitor://localhost with no local backend on phone.
  if (typeof window !== 'undefined') {
    const isCapacitorNative =
      Capacitor.isNativePlatform() ||
      Boolean(window.Capacitor?.isNativePlatform?.()) ||
      window.location.protocol === 'capacitor:' ||
      (window.location.origin === 'https://localhost' && (!window.location.port || window.location.port === ''));

    if (isCapacitorNative) {
      return LIVE_BACKEND_URL;
    }
  }

  // 2. Explicit Environment Variable
  let url = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL;
  if (url) {
    url = url.trim().replace(/\/+$/, '');
    if (!url.endsWith('/api/v1')) {
      url = `${url}/api/v1`;
    }
    // Prevent using localhost URL if accessing from production domains
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      if (hostname !== 'localhost' && hostname !== '127.0.0.1' && url.includes('localhost')) {
        return LIVE_BACKEND_URL;
      }
    }
    return url;
  }

  // 3. Web Domain Detection
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      if (isDomainOrSubdomain(hostname, 'onrender.com')) {
        const backendHost = hostname.replace('-frontend', '-backend');
        return `${window.location.protocol}//${backendHost}/api/v1`;
      }
      if (isDomainOrSubdomain(hostname, 'securekaro.in') || isDomainOrSubdomain(hostname, 'pages.dev')) {
        return LIVE_BACKEND_URL;
      }
      // Any remote domain (e.g. preview branch, custom domain) points to live backend
      return LIVE_BACKEND_URL;
    }
  }

  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/v1`;
  }
  return 'http://localhost:5001/api/v1';
};

export const API_BASE_URL = getBaseUrl();

export const getLabelDownloadUrl = (shipmentId, directUrl) => {
  const base = API_BASE_URL || LIVE_BACKEND_URL;

  // Non-expiring external label URL (exclude temporary 15-minute S3 signed links like NimbusPost)
  if (isSafeDirectLabelUrl(directUrl)) {
    return directUrl;
  }

  // Never embed JWT bearer tokens in URL query strings
  return `${base.replace(/\/+$/, '')}/shipments/${shipmentId}/label?format=pdf`;
};

const triggerPdfBlobDownload = (data, contentType, filename, { openForPrint = false } = {}) => {
  const blob = new Blob([data], { type: contentType || 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  if (openForPrint) {
    const printWin = window.open(blobUrl, '_blank', 'noopener,noreferrer');
    if (printWin) {
      setTimeout(() => {
        try {
          printWin.focus();
          printWin.print();
        } catch (_) {}
      }, 700);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      return;
    }
  }

  const link = document.createElement('a');
  link.href = blobUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
};

export const downloadShippingLabel = async (shipmentId, directUrl) => {
  if (isSafeDirectLabelUrl(directUrl)) {
    const printWin = window.open(directUrl, '_blank', 'noopener,noreferrer');
    if (printWin) {
      setTimeout(() => {
        try {
          printWin.focus();
          printWin.print();
        } catch (_) {}
      }, 800);
      return;
    }
    const link = document.createElement('a');
    link.href = directUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  const res = await api.get(`/shipments/${shipmentId}/label?format=pdf`, {
    responseType: 'blob'
  });
  triggerPdfBlobDownload(res.data, res.headers?.['content-type'], `shipping-label-${shipmentId}.pdf`, { openForPrint: true });
};

export const downloadTaxInvoice = async (shipmentId) => {
  const res = await api.get(`/shipments/${shipmentId}/invoice`, {
    responseType: 'blob'
  });
  triggerPdfBlobDownload(res.data, res.headers?.['content-type'], `receipt-${shipmentId}.pdf`, { openForPrint: true });
};

export const downloadManifestPdf = async (shipmentId) => {
  const res = await api.get(`/shipments/${shipmentId}/manifest`, {
    responseType: 'blob'
  });
  triggerPdfBlobDownload(res.data, res.headers?.['content-type'], `manifest-${shipmentId}.pdf`, { openForPrint: true });
};

export const downloadBulkManifestPdf = async (shipmentIds) => {
  const res = await api.post('/shipments/manifest', { shipmentIds }, {
    responseType: 'blob'
  });
  triggerPdfBlobDownload(res.data, res.headers?.['content-type'], 'courier-manifest-bulk.pdf', { openForPrint: true });
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30s timeout so requests never hang infinitely
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT bearer token & active role header ONLY to our own backend origin
api.interceptors.request.use((config) => {
  const reqUrl = String(config.url || '');
  const isAbsoluteUrl = /^https?:\/\//i.test(reqUrl);
  let isTrustedOrigin = !isAbsoluteUrl;
  if (isAbsoluteUrl) {
    try {
      const targetOrigin = new URL(reqUrl).origin;
      const apiOrigin = /^https?:\/\//i.test(String(config.baseURL || ''))
        ? new URL(config.baseURL).origin
        : (typeof window !== 'undefined' ? window.location.origin : '');
      const liveOrigin = new URL(LIVE_BACKEND_URL).origin;
      isTrustedOrigin = targetOrigin === apiOrigin || targetOrigin === liveOrigin;
    } catch (_) {
      isTrustedOrigin = false;
    }
  }
  if (!isTrustedOrigin) {
    return config;
  }

  const token = localStorage.getItem('securekaro_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const activeRole = localStorage.getItem('securekaro_active_role');
  if (activeRole) {
    config.headers['X-Active-Role'] = activeRole;
  }
  const twoFAToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('securekaro_admin_2fa_token') : null;
  if (twoFAToken) {
    config.headers['X-2FA-Token'] = twoFAToken;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // If a network error occurs in native mobile or deployed domains, auto-retry on live backend
    if (
      (error.code === 'ERR_NETWORK' || !error.response) &&
      typeof window !== 'undefined'
    ) {
      const isMobileApp =
        Capacitor.isNativePlatform() ||
        Boolean(window.Capacitor?.isNativePlatform?.()) ||
        window.location.protocol === 'capacitor:' ||
        (window.location.origin === 'https://localhost' && (!window.location.port || window.location.port === ''));

      const isLiveDomain =
        isDomainOrSubdomain(window.location.hostname, 'onrender.com') ||
        isDomainOrSubdomain(window.location.hostname, 'securekaro.in');

      const reqMethod = String(error.config?.method || 'get').toLowerCase();
      if ((isMobileApp || isLiveDomain) && error.config && error.config.baseURL !== LIVE_BACKEND_URL && (reqMethod === 'get' || reqMethod === 'head' || reqMethod === 'options')) {
        console.warn(`[Capacitor/Web] Network fallback: redirecting request to ${LIVE_BACKEND_URL}`);
        api.defaults.baseURL = LIVE_BACKEND_URL;
        const retryConfig = { ...error.config, baseURL: LIVE_BACKEND_URL };
        return axios(retryConfig);
      }
    }

    // Auto-retry safe requests (GET or /ai/) on Render cold-start / 502 / 503 / 504 / ERR_NETWORK
    const cfg = error.config;
    const status = error.response?.status;
    const isTransientWakeError =
      !error.response ||
      error.code === 'ERR_NETWORK' ||
      status === 502 ||
      status === 503 ||
      status === 504;
    const method = String(cfg?.method || 'get').toLowerCase();
    const isSafeToRetry = method === 'get' || method === 'head' || method === 'options';

    if (cfg && isTransientWakeError && isSafeToRetry) {
      cfg.__retryCount = cfg.__retryCount || 0;
      if (cfg.__retryCount < 2) {
        cfg.__retryCount += 1;
        const delayMs = cfg.__retryCount === 1 ? 2500 : 5000;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return api(cfg);
      }
    }

    return Promise.reject(error);
  }
);



// ── SWR (STALE-WHILE-REVALIDATE) CLIENT CACHE + IN-FLIGHT DEDUPLICATION ──
const getResponseCache = new Map();
const inFlightGetRequests = new Map();
const rawGet = api.get.bind(api);

const SWR_FRESH_MS = 30000;  // 30s: instant return from cache, no network wait
const SWR_STALE_MS = 180000; // 3 mins: instant return from cache, silent background refresh

export const clearApiCache = (urlFilter = '') => {
  if (!urlFilter) {
    getResponseCache.clear();
  } else {
    for (const key of getResponseCache.keys()) {
      if (key.includes(urlFilter)) getResponseCache.delete(key);
    }
  }
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem('securekaro_dashboard_shipments');
      sessionStorage.removeItem('securekaro_dashboard_shipments_Supplier');
      sessionStorage.removeItem('securekaro_dashboard_shipments_Receiver');
    } catch (_) { }
  }
};

// Automatic cache invalidation on mutations (POST, PUT, DELETE, PATCH)
['post', 'put', 'delete', 'patch'].forEach((method) => {
  const rawMethod = api[method].bind(api);
  api[method] = async function (...args) {
    const res = await rawMethod(...args);
    // Clear GET cache when data is modified so UI reflects updates immediately
    getResponseCache.clear();
    return res;
  };
});

api.get = function (url, config) {
  if (config && (config.noCache || config.noDeduplicate)) {
    return rawGet(url, config);
  }

  const token = typeof window !== 'undefined' ? (localStorage.getItem('securekaro_token') || '').slice(-16) : '';
  const paramKey = config && config.params ? JSON.stringify(config.params) : '';
  const cacheKey = `${url}::${paramKey}::${token}`;
  const now = Date.now();

  const cached = getResponseCache.get(cacheKey);

  // 1. If fresh in memory cache, return immediately (0ms delay!)
  if (cached && (now - cached.timestamp < SWR_FRESH_MS)) {
    return Promise.resolve(cached.response);
  }

  // 2. If identical request is already in-flight, return the shared promise or stale data
  if (inFlightGetRequests.has(cacheKey)) {
    if (cached && (now - cached.timestamp < SWR_STALE_MS)) {
      return Promise.resolve(cached.response);
    }
    return inFlightGetRequests.get(cacheKey);
  }

  // 3. Initiate fetch and populate cache
  const fetchPromise = rawGet(url, config)
    .then((res) => {
      getResponseCache.set(cacheKey, {
        response: res,
        timestamp: Date.now()
      });
      return res;
    })
    .finally(() => {
      inFlightGetRequests.delete(cacheKey);
    });

  inFlightGetRequests.set(cacheKey, fetchPromise);

  // Stale-While-Revalidate: Return stale cached data instantly while background network fetch updates the cache
  if (cached && (now - cached.timestamp < SWR_STALE_MS)) {
    return Promise.resolve(cached.response);
  }

  return fetchPromise;
};

export const authAPI = {
  login: (credentials, role) => api.post('/auth/login', typeof credentials === 'object' ? { ...credentials, role: credentials.role || role || 'Receiver' } : { email: credentials, password: role, role }),
  demoLogin: () => api.post('/auth/demo-login'),
  signup: (userData) => api.post('/auth/signup', userData),
  sendOtp: (data, role) => api.post('/auth/send-otp', typeof data === 'object' ? { ...data, role: data.role || role || 'Receiver' } : { phone: data, role: role || 'Receiver' }),
  verifyOtp: (phone, code, role) => api.post('/auth/verify-otp', typeof phone === 'object' ? { ...phone, role: phone.role || role || 'Receiver' } : { phone, code, role: role || 'Receiver' }),
  sendEmailOtp: (email, role) => api.post('/auth/send-email-otp', typeof email === 'object' ? { ...email, role: email.role || role || 'Receiver' } : { email, role: role || 'Receiver' }),
  verifyEmailOtp: (email, code, role) => api.post('/auth/verify-email-otp', typeof email === 'object' ? { ...email, role: email.role || role || 'Receiver' } : { email, code, role: role || 'Receiver' }),
  forgotPassword: (email, role) => api.post('/auth/forgot-password', typeof email === 'object' ? { ...email, role: email.role || role || 'Receiver' } : { email, role: role || 'Receiver' }),
  resetPassword: (email, code, newPassword, role) => api.post('/auth/reset-password', typeof email === 'object' ? { ...email, role: email.role || role || 'Receiver' } : { email, code, newPassword, role: role || 'Receiver' }),
  googleLogin: (data, config = {}) => api.post('/auth/google', data, { timeout: 90000, ...config }),
  googleAuth: (data, config = {}) => api.post('/auth/google', data, { timeout: 90000, ...config }),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  switchRole: (targetRole) => { clearApiCache(); return api.post('/auth/switch-role', { targetRole }); },
};


export const profileAPI = {
  getProfile: (config) => api.get('/profile', config),
  updateProfile: (data) => api.put('/profile', data),
  upgradeProPlan: () => api.post('/profile/upgrade-pro'),
  getReferralStats: () => api.get('/profile/referral-stats'),
  applyReferralCode: (code) => api.post('/profile/apply-referral', { code }),
  sendPhoneOtp: (phone, isOldPhoneStep = false) => api.post('/profile/send-phone-otp', { phone, isOldPhoneStep }),
  verifyPhoneOtp: (phone, otp, isOldPhoneStep = false, oldPhoneToken = null) => api.post('/profile/verify-phone-otp', { phone, otp, isOldPhoneStep, ...(oldPhoneToken ? { oldPhoneToken } : {}) }),
  sendEmailOtp: (email, isOldEmailStep = false) => api.post('/profile/send-email-otp', { email, isOldEmailStep }),
  verifyEmailOtp: (email, otp, isOldEmailStep = false, oldEmailToken = null) => api.post('/profile/verify-email-otp', { email, otp, isOldEmailStep, ...(oldEmailToken ? { oldEmailToken } : {}) }),
  changePassword: (payload) => api.put('/profile/change-password', payload),
  requestPasswordChangeLink: (payload) => api.post('/profile/request-password-change', payload),
  verifyPasswordChangeToken: (token) => api.post('/profile/verify-password-change-token', { token }),
  confirmPasswordChange: (payload) => api.post('/profile/confirm-password-change', payload),
  sendBankOtp: (method) => api.post('/profile/send-bank-otp', { method }),
  verifyBankOtp: (method, otp) => api.post('/profile/verify-bank-otp', { method, otp }),
  exportData: () => api.get('/profile/export'),
  deleteAccount: (reason) => api.delete('/profile/account', { data: { reason } }),
  getKycStatus: () => api.get('/profile/kyc/status'),
  verifyKyc: (payload) => api.post('/profile/kyc/verify', payload, { timeout: 60000 }),
  submitFullKyc: (payload) => api.post('/profile/kyc/full', payload, { timeout: 60000 }),
  precheckPan: (payload) => api.post('/profile/kyc/precheck-pan', payload, { timeout: 45000 }),
  precheckAadhaar: (payload) => api.post('/profile/kyc/precheck-aadhaar', payload, { timeout: 45000 }),
};

export const shipmentAPI = {
  getShipments: (roleOrParams, options = {}) => {
    if (typeof roleOrParams === 'object' && roleOrParams !== null) {
      return api.get('/shipments', { params: roleOrParams, ...options });
    }
    return api.get('/shipments', { params: roleOrParams ? { role: roleOrParams } : {}, ...options });
  },
  getShipmentById: (id) => api.get(`/shipments/${id}`),
  getTrackingByAwb: (awb) => api.get(`/tracking/${awb}`),
  getPublicTracking: (trackingId, phone) => api.post('/tracking/public', { trackingId, phone }),
  createShipment: (data) => api.post('/shipments', data),
  fundEscrow: (id, data) => api.post(`/shipments/${id}/fund`, data),
  dispatchShipment: (id, data) => api.put(`/shipments/${id}/dispatch`, data),
  releaseEscrow: (id) => api.put(`/shipments/${id}/release`),
  confirmDelivery: (id, choice) => api.put(`/shipments/${id}/confirm-delivery`, { choice }),
  cancelShipment: (id, reason) => api.put(`/shipments/${id}/cancel`, { reason }),
  refundUndelivered: (id, reason) => api.put(`/shipments/${id}/undelivered`, { reason }),
  sendReturnOtp: (id) => api.post(`/shipments/${id}/return-otp/send`),
  requestReturn: (id, payload) => api.put(`/shipments/${id}/return-request`, typeof payload === 'string' ? { reason: payload } : (payload || {})),
  closeReturnRequest: (id) => api.put(`/shipments/${id}/return-close`),
  closeReturnWindow: (id) => api.put(`/shipments/${id}/return-window-close`),
  approveReturn: (id, courierData) => api.put(`/shipments/${id}/return-approve`, courierData || {}),
  confirmReturnReceived: (id) => api.put(`/shipments/${id}/return-confirm`),
  offerDiscount: (id, discountAmount) => api.put(`/shipments/${id}/return-offer-discount`, { discountAmount }),
  respondDiscount: (id, accepted) => api.put(`/shipments/${id}/return-respond-discount`, { accepted }),
  approveReplacement: (id, courierData) => api.put(`/shipments/${id}/return-approve-replacement`, courierData || {}),
  rejectReplacement: (id, reason) => api.put(`/shipments/${id}/return-reject-replacement`, { reason }),
  dispatchReplacement: (id, courierData) => api.put(`/shipments/${id}/return-dispatch-replacement`, courierData || {}),
  confirmReplacementDelivery: (id) => api.put(`/shipments/${id}/return-confirm-replacement`),
  simulateDelivered: (id) => api.put(`/shipments/${id}/simulate-delivered`),
  generatePaymentLink: (id) => api.post(`/shipments/${id}/payment-link`),
  toggleReturnAllowed: (id, returnAllowed) => api.put(`/shipments/${id}/toggle-return`, { returnAllowed }),
  getSupplierReturnOrders: () => api.get('/shipments/returns/supplier'),
  getReceiverReturnOrders: () => api.get('/shipments/returns/receiver'),
  getGatewayFeeStatus: () => api.get('/shipments/gateway-fee-status'),
  optInPhotoReview: (id) => api.post(`/shipments/${id}/photo-review-pay`),
  refusePhotoReview: (id) => api.post(`/shipments/${id}/photo-review-refuse`),
  uploadParcelPhoto: (id, parcelPhotoUrl) => api.put(`/shipments/${id}/parcel-photo`, { parcelPhotoUrl }),
  getQrLabel: (id) => api.get(`/shipments/${id}/qr-label`),
  getReplacementQrLabel: (id) => api.get(`/shipments/${id}/replacement-qr-label`),
  publicQrGetInfo: (token) => api.get(`/shipments/public/qr-info/${token}`),
  publicQrSendOtp: (token, payload) => api.post(`/shipments/public/send-otp/${token}`, payload || {}),
  publicQrConfirm: (token, payload) => api.post(`/shipments/public/qr-confirm/${token}`, payload || {}),
  publicPay: (id, data) => api.post(`/shipments/public/pay/${id}`, data || {}),
  getNetworkInfo: () => api.get('/network-info'),
  exportTaxStatementCSV: () => api.get('/shipments/export?format=csv', { responseType: 'blob' }),
  exportTaxStatementJSON: () => api.get('/shipments/export?format=json'),
  quoteCodFees: (data) => api.post('/shipments/quote-cod', data),
  getNdrShipments: () => api.get('/shipments/ndr/active'),
  triggerNdrAlert: (id, ndrReason) => api.post(`/shipments/${id}/trigger-ndr`, { ndrReason }),
  submitNdrAction: (id, payload) => api.post(`/shipments/${id}/ndr-action`, payload),
  publicNdrResolve: (id, payload) => api.post(`/shipments/public/ndr-resolve/${id}`, payload),
  predictRto: (payload) => api.post('/shipments/predict-rto', payload),
};

export const claimAPI = {
  fileClaim: (data) => api.post('/claims', data),
  getClaimByShipment: (shipmentId) => api.get(`/claims/${shipmentId}`),
  getMyClaimsCount: () => api.get('/claims/my-count'),
  getMyClaims: () => api.get('/claims/my'),
};

export const supportAPI = {
  createTicket: (data) => api.post('/support', data),
  getMyTickets: () => api.get('/support/my'),
  getChatwootIdentity: () => api.get('/support/chatwoot-identity'),
};

export const notificationAPI = {
  getNotifications: () => api.get('/notifications'),
  getUnreadCount: () => api.get('/notifications/unread-count'),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
};

export const rewardAPI = {
  getRewardWallet: () => api.get('/rewards/wallet'),
  getOffers: () => api.get('/rewards/offers'),
  claimMilestone100: () => api.post('/rewards/offers/claim-milestone-100'),
};

export const walletAPI = {
  getBalance: () => api.get('/wallet/balance'),
  getTransactions: (params) => api.get('/wallet/transactions', { params }),
  createRechargeOrder: (data) => api.post('/wallet/create-order', data),
  verifyPayment: (data) => api.post('/wallet/verify', data),
};

export const agentAPI = {
  sendMessage: (data) => api.post('/agent/chat', data),
  sendChat: (data) => api.post('/agent/chat', data, { timeout: 60000 }),
  deleteSession: (sessionId) => api.delete(`/agent/session/${sessionId}`),
  uploadBulkExcel: (formData) => api.post('/agent/bulk-upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  confirmBulkBooking: (data) => api.post('/agent/bulk-confirm', data),
  getBulkStatus: (jobId) => api.get(`/agent/bulk-status/${jobId}`),
  // Download the completed booking result as an Excel report
  getBulkReportUrl: (jobId) => `${api.defaults.baseURL}/agent/bulk-report/${jobId}`,
  getCarrierRates: (data) => api.post('/agent/carrier-rates', data),
  getSession: (sessionId) => api.get(`/agent/session/${sessionId}`),
};

const ADMIN_API_PREFIX = import.meta.env.VITE_ADMIN_API_PREFIX || '/sk-ops-console-9x';
const ADMIN_2FA_PREFIX = import.meta.env.VITE_ADMIN_2FA_PREFIX || '/auth/sk-ops-console-9x/2fa';

export const adminAPI = {
  getAnalytics: () => api.get(`${ADMIN_API_PREFIX}/analytics`),
  getUsers: (params) => api.get(`${ADMIN_API_PREFIX}/users`, { params }),
  getUserById: (id) => api.get(`${ADMIN_API_PREFIX}/users/${id}`),
  suspendUser: (id, reason) => api.put(`${ADMIN_API_PREFIX}/users/${id}/suspend`, { reason }),
  unsuspendUser: (id) => api.put(`${ADMIN_API_PREFIX}/users/${id}/unsuspend`),
  updateUserRole: (id, data) => api.put(`${ADMIN_API_PREFIX}/users/${id}/role`, data),
  deleteUser: (id) => api.delete(`${ADMIN_API_PREFIX}/users/${id}`),
  toggleUserVerification: (id, data) => api.put(`${ADMIN_API_PREFIX}/users/${id}/verify`, data),
  updateUserProfile: (id, data) => api.put(`${ADMIN_API_PREFIX}/users/${id}/profile`, data),
  sendDirectNotification: (id, data) => api.post(`${ADMIN_API_PREFIX}/users/${id}/notify`, data),
  adjustUserBalances: (id, data) => api.post(`${ADMIN_API_PREFIX}/users/${id}/adjust-balance`, data),
  getUserTransactions: (id) => api.get(`${ADMIN_API_PREFIX}/users/${id}/transactions`),

  getShipments: (params) => api.get(`${ADMIN_API_PREFIX}/shipments`, { params }),
  getShipmentById: (id) => api.get(`${ADMIN_API_PREFIX}/shipments/${id}`),
  overrideShipmentStatus: (id, data) => api.put(`${ADMIN_API_PREFIX}/shipments/${id}/override-status`, data),
  cancelShipment: (id, reason) => api.put(`${ADMIN_API_PREFIX}/shipments/${id}/cancel`, { reason }),
  confirmDeliveryManually: (id, notes) => api.put(`${ADMIN_API_PREFIX}/shipments/${id}/confirm-delivery`, { notes }),
  toggleShipmentLock: (id, data) => api.put(`${ADMIN_API_PREFIX}/shipments/${id}/lock`, data),
  editShipmentDetails: (id, data) => api.put(`${ADMIN_API_PREFIX}/shipments/${id}/edit-details`, data),
  manageInboxQr: (id, action) => api.put(`${ADMIN_API_PREFIX}/shipments/${id}/inbox-qr`, { action }),
  forceReleaseEscrow: (id, reason) => api.post(`${ADMIN_API_PREFIX}/shipments/${id}/force-release`, { reason }),
  forceRefundEscrow: (id, reason) => api.post(`${ADMIN_API_PREFIX}/shipments/${id}/force-refund`, { reason }),

  getReturns: (params) => api.get(`${ADMIN_API_PREFIX}/returns`, { params }),
  overrideReturnStatus: (id, data) => api.put(`${ADMIN_API_PREFIX}/shipments/${id}/return-status`, data),
  forceApproveReturn: (id, data) => api.post(`${ADMIN_API_PREFIX}/shipments/${id}/return-approve`, data),
  forceRejectReturn: (id, reason) => api.post(`${ADMIN_API_PREFIX}/shipments/${id}/return-reject`, { reason }),
  setReturnAwb: (id, data) => api.post(`${ADMIN_API_PREFIX}/shipments/${id}/set-return-awb`, data),
  setReplacementAwb: (id, data) => api.post(`${ADMIN_API_PREFIX}/shipments/${id}/set-replacement-awb`, data),

  getDisputes: (params) => api.get(`${ADMIN_API_PREFIX}/disputes`, { params }),
  resolveDispute: (id, data) => api.post(`${ADMIN_API_PREFIX}/disputes/${id}/resolve`, data),

  getSupportTickets: (params) => api.get(`${ADMIN_API_PREFIX}/support-tickets`, { params }),
  updateSupportTicket: (id, data) => api.put(`${ADMIN_API_PREFIX}/support-tickets/${id}`, data),

  getFinancialSummary: () => api.get(`${ADMIN_API_PREFIX}/finance/summary`),
  getLiveEscrow: () => api.get(`${ADMIN_API_PREFIX}/finance/escrow-live`),
  getWithdrawals: () => api.get(`${ADMIN_API_PREFIX}/finance/withdrawals`),
  processWithdrawal: (id, data) => api.post(`${ADMIN_API_PREFIX}/finance/withdrawals/${id}`, data),
  getBankRefunds: (params) => api.get(`${ADMIN_API_PREFIX}/finance/bank-refunds`, { params }),
  processBankRefund: (id, data) => api.post(`${ADMIN_API_PREFIX}/finance/bank-refunds/${id}`, data),
  adjustWallet: (data) => api.post(`${ADMIN_API_PREFIX}/wallet/adjust`, data),
  reconcileWallet: (params) => api.get(`${ADMIN_API_PREFIX}/wallet/reconcile`, { params }),

  getSystemConfig: () => api.get(`${ADMIN_API_PREFIX}/system/config`),
  updateSystemConfig: (data) => api.put(`${ADMIN_API_PREFIX}/system/config`, data),
  getBulkJobs: () => api.get(`${ADMIN_API_PREFIX}/system/bulk-jobs`),

  broadcastNotification: (data) => api.post(`${ADMIN_API_PREFIX}/broadcast`, data),
  getAuditLogs: (params) => api.get(`${ADMIN_API_PREFIX}/audit-logs`, { params }),
  exportData: (type) => api.get(`${ADMIN_API_PREFIX}/export/${type}`),
  exportDataCSV: (type) => api.get(`${ADMIN_API_PREFIX}/export/${type}?format=csv`, { responseType: 'blob' }),

  // Admin TOTP Authenticator 2FA
  get2FAStatus: () => api.get(`${ADMIN_2FA_PREFIX}/status`),
  setup2FA: () => api.post(`${ADMIN_2FA_PREFIX}/setup`),
  enable2FA: (token) => api.post(`${ADMIN_2FA_PREFIX}/enable`, { token }),
  verify2FA: (token) => api.post(`${ADMIN_2FA_PREFIX}/verify`, { token }),
  disable2FA: (token) => api.post(`${ADMIN_2FA_PREFIX}/disable`, { token }),

  // Full KYC 24h Admin Review
  getPendingKycReviews: () => api.get(`${ADMIN_API_PREFIX}/kyc/pending`),
  getKycReviewDocBlob: (userId, docField) => api.get(`${ADMIN_API_PREFIX}/kyc/doc/${userId}/${docField}`, { responseType: 'blob' }),
  reviewFullKyc: (userId, data) => api.post(`${ADMIN_API_PREFIX}/kyc/${userId}/review`, data),
  revokeUserKyc: (userId, reason) => api.post(`${ADMIN_API_PREFIX}/kyc/${userId}/revoke`, { reason }),
};

export const uploadAPI = {
  uploadFile: (file, folder = 'parcels') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folder);
    return api.post('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  uploadBase64: (dataUri, folder = 'parcels') => {
    return api.post('/upload', { dataUri, folder });
  },
};

export default api;

