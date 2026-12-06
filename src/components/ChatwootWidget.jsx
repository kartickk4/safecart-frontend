import { useEffect } from 'react';
import { supportAPI } from '../services/api';

const CHATWOOT_TOKEN = (import.meta.env.VITE_CHATWOOT_WEBSITE_TOKEN || '').trim();
const CHATWOOT_BASE_URL = (import.meta.env.VITE_CHATWOOT_BASE_URL || 'https://app.chatwoot.com').trim().replace(/\/+$/, '');

export const isChatwootConfigured = () => Boolean(CHATWOOT_TOKEN);

export const openChatwootSupport = () => {
  if (typeof window !== 'undefined' && window.$chatwoot) {
    window.$chatwoot.toggle('open');
    return true;
  }
  return false;
};

export default function ChatwootWidget({ user }) {
  useEffect(() => {
    if (!CHATWOOT_TOKEN || typeof window === 'undefined') return undefined;

    window.chatwootSettings = {
      hideMessageBubble: true,
      position: 'right',
      locale: 'en',
      type: 'standard'
    };

    const syncUserIdentity = async () => {
      if (!window.$chatwoot) return;
      if (!user?._id) {
        window.$chatwoot.reset();
        return;
      }

      try {
        const res = await supportAPI.getChatwootIdentity();
        const data = res.data;
        if (data?.enabled && data?.identifier && data?.identifierHash) {
          window.$chatwoot.setUser(data.identifier, {
            name: data.name,
            email: data.email,
            phone_number: data.phone,
            identifier_hash: data.identifierHash
          });
          window.$chatwoot.setCustomAttributes({
            role: data.role,
            kycTier: data.kycTier
          });
        }
      } catch (err) {
        console.warn('Chatwoot identity sync skipped:', err.message);
      }
    };

    const handleReady = () => {
      syncUserIdentity();
    };

    window.addEventListener('chatwoot:ready', handleReady);

    const scriptId = 'chatwoot-sdk-script';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = `${CHATWOOT_BASE_URL}/packs/js/sdk.js`;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.chatwootSDK) {
          window.chatwootSDK.run({
            websiteToken: CHATWOOT_TOKEN,
            baseUrl: CHATWOOT_BASE_URL
          });
        }
      };
      document.body.appendChild(script);
    } else if (window.$chatwoot) {
      syncUserIdentity();
    }

    return () => {
      window.removeEventListener('chatwoot:ready', handleReady);
    };
  }, [user?._id]);

  return null;
}
