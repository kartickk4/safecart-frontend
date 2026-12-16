import { useEffect, useRef } from 'react';

/**
 * Traps the browser/mobile hardware Back button while a modal, sheet, or drawer is open.
 * Pressing Back closes only the topmost overlay instead of navigating to a previous route.
 * Preserves parent history markers so nested modals (e.g. Camera inside KYC, Recharge inside Wallet)
 * pop one layer at a time.
 */
export function useModalBackButton(isOpen, onClose, modalKey = 'modal') {
  const markerKey = `__modal_${modalKey}`;
  const pushedRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (!isOpen) {
      if (pushedRef.current) {
        pushedRef.current = false;
        if (window.history.state?.[markerKey]) {
          window.history.back();
        }
      }
      return undefined;
    }

    if (!pushedRef.current) {
      window.history.pushState({ ...(window.history.state || {}), [markerKey]: true }, '');
      pushedRef.current = true;
    }

    const handlePopState = () => {
      if (!pushedRef.current) return;
      // Keep this modal open if a child modal on top of it was what popped
      if (window.history.state?.[markerKey]) return;
      pushedRef.current = false;
      onCloseRef.current?.();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isOpen, markerKey]);

  // Clean up pushed state if the modal unmounts directly while open (conditional rendering)
  useEffect(() => {
    return () => {
      if (pushedRef.current && typeof window !== 'undefined') {
        pushedRef.current = false;
        if (window.history.state?.[markerKey]) {
          window.history.back();
        }
      }
    };
  }, [markerKey]);
}
