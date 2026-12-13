const STORAGE_PREFIX = 'securekaro_copied_shipment_form_';

function getStorageKey(user) {
  const uid = user?._id || user?.id || 'default';
  return `${STORAGE_PREFIX}${uid}`;
}

export function getCopiedShipmentForm(user) {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(getStorageKey(user));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCopiedShipmentForm(user, payload) {
  if (typeof window === 'undefined' || !payload || typeof payload !== 'object') return false;
  try {
    localStorage.setItem(
      getStorageKey(user),
      JSON.stringify({
        ...payload,
        copiedAt: Date.now()
      })
    );
    window.dispatchEvent(new Event('securekaro_shipment_form_copied'));
    return true;
  } catch {
    return false;
  }
}
