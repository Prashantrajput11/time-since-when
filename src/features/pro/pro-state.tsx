import { useRouter } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { usePreference } from '@/services/database';
import { checkPro, configurePurchases, onProChange, proPreview, purchasesSupported } from '@/services/purchases';

export interface ProState {
  /** Pro can be bought in this build, on this phone. */
  supported: boolean;
  /** Pro appears in this build: it can be bought, or it's previewed with sample prices (`proPreview`). */
  shown: boolean;
  /** This Google account owns Pro. */
  isPro: boolean;
  /** Google Play has answered at least once. Always true where Pro can't be bought. */
  checked: boolean;
  /** Test builds with sample prices only (`proPreview`): acts as if Pro were owned, until the app closes. */
  unlockPreview?: () => void;
}

const ProContext = createContext<ProState>({ supported: false, shown: false, isPro: false, checked: true });

/**
 * Who owns Pro. Only Google Play's answer, through RevenueCat, changes it: it's
 * granted once a purchase is confirmed, and a failed or offline check keeps what
 * RevenueCat last knew rather than taking Pro away.
 */
export function ProProvider({ children }: { children: ReactNode }) {
  const [isPro, setIsPro] = useState(false);
  const [checked, setChecked] = useState(!purchasesSupported);
  const [previewOwned, setPreviewOwned] = useState(false);

  useEffect(() => {
    if (!purchasesSupported) return;
    configurePurchases();
    let live = true;
    checkPro()
      .then((owned) => {
        if (!live) return;
        setIsPro(owned);
        setChecked(true);
      })
      .catch(() => {});
    const unsubscribe = onProChange((owned) => {
      if (!live) return;
      setIsPro(owned);
      setChecked(true);
    });
    return () => {
      live = false;
      unsubscribe();
    };
  }, []);

  const value: ProState = {
    supported: purchasesSupported,
    shown: purchasesSupported || proPreview,
    isPro: isPro || (proPreview && previewOwned),
    checked,
    unlockPreview: proPreview ? () => setPreviewOwned(true) : undefined,
  };
  return <ProContext value={value}>{children}</ProContext>;
}

export const usePro = () => useContext(ProContext);

/** How long the new day's own screen shows before Pro slides up over it. */
const OFFER_DELAY_MS = 700;

/**
 * Offers Pro once, after the first day or activity is saved: the user has just
 * made something, and the paywall shows it in the Pro designs. Call it after
 * saving a new item; it does nothing after the first time or for owners.
 */
export function useProOffer(): (itemKey: string) => void {
  const router = useRouter();
  const { shown, isPro } = usePro();
  const [offer, setOffer] = usePreference('proOffer');
  return (itemKey) => {
    // Preview builds offer it too, with the paywall's sample prices, so the flow can be tried.
    if (!shown || isPro || offer !== 'waiting') return;
    setOffer('shown');
    setTimeout(() => router.push({ pathname: '/pro', params: { item: itemKey, from: 'first' } }), OFFER_DELAY_MS);
  };
}
