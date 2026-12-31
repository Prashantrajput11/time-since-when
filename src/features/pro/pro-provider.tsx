import { useSQLiteContext } from 'expo-sqlite';
import { createContext, use, useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { getProAccessSync, saveProAccess, useInstallKind } from '@/services/database';
import { getCustomerInfo, onCustomerInfo, purchasesSupported } from '@/services/purchases';

import { activeLimit, hasPro, type AccessState } from './access-policy';
import { PRO_LAUNCHED } from './config';
import { accessFromCustomerInfo, parseAccess } from './entitlement';

interface ProValue {
  access: AccessState;
  /** Pro is unlocked right now. */
  pro: boolean;
  /** The most active items allowed, or null for no limit: pass it to the database's create, duplicate and unarchive. */
  activeLimit: number | null;
  /** Hears the store's answer to a purchase or restore at once, before its listener does. Returns whether it unlocks Pro. */
  applyCustomerInfo: (info: Parameters<typeof accessFromCustomerInfo>[0]) => boolean;
  /** Ran Days Tracker before the limit (null: not decided yet). The paywall doesn't offer such a phone what it already has. */
  legacyUnlimited: boolean | null;
  /** Asks the store again. Resolves whether Pro is unlocked; false when it can't be asked. */
  refresh: () => Promise<boolean>;
}

const ProContext = createContext<ProValue | null>(null);

/**
 * Knows whether Pro is unlocked: what the store said last time at once, then
 * its fresh answer. Home never waits for it, and a failed check (offline, store
 * down) keeps the last answer rather than taking Pro away. Inside SQLiteProvider.
 */
export function ProProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const install = useInstallKind();
  const [access, setAccess] = useState<AccessState>(() => parseAccess(getProAccessSync(db)));
  // When access was last worked out: a subscription can run out while the app stays open.
  const [now, setNow] = useState(() => Date.now());

  const apply = (info: Parameters<typeof accessFromCustomerInfo>[0]) => {
    const next = accessFromCustomerInfo(info, Date.now());
    setAccess(next);
    setNow(Date.now());
    saveProAccess(db, next).catch((error: unknown) => console.warn('Could not remember Pro', error));
    return hasPro(next, Date.now());
  };

  const refresh = async () => {
    const info = await getCustomerInfo().catch(() => null);
    return info ? apply(info) : false;
  };

  const heard = useEffectEvent(apply);
  const tick = useEffectEvent(() => setNow(Date.now()));

  useEffect(() => {
    if (!purchasesSupported) return;
    let live = true;
    const check = () => {
      tick();
      getCustomerInfo()
        .then((info) => {
          if (live && info) heard(info);
        })
        .catch((error: unknown) => console.warn('Could not check Pro', error));
    };
    check();
    const stop = onCustomerInfo((info) => {
      if (live) heard(info);
    });
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      live = false;
      stop();
      foreground.remove();
    };
  }, []);

  const pro = hasPro(access, now);
  const legacyUnlimited = install?.legacyUnlimited ?? null;
  const value: ProValue = {
    access,
    pro,
    // Never a limit in a build that can't sell Pro (no store key): nobody could lift it.
    activeLimit: activeLimit({ limitEnabled: PRO_LAUNCHED && purchasesSupported, legacyUnlimited, pro }),
    applyCustomerInfo: apply,
    legacyUnlimited,
    refresh,
  };
  return <ProContext value={value}>{children}</ProContext>;
}

export function usePro(): ProValue {
  const value = use(ProContext);
  if (!value) throw new Error('usePro must be used inside ProProvider');
  return value;
}
