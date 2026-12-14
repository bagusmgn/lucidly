import { useEffect, useRef, useState } from "react";
import { createStore } from "./storage";
import { wipeImages } from "./images";
import { cryptoSupported, hashPin, newSalt, safeEqual } from "./pincrypto";

export interface LockConfig {
  salt: string;
  hash: string;
  len: number; // panjang PIN (4-6)
  delay: number; // detik di latar belakang sebelum terkunci (0 = langsung)
  fails: number; // salah berturut-turut
  until: number; // jeda setelah terlalu banyak salah (ms epoch)
}

export interface VerifyResult {
  ok: boolean;
  wait?: number; // detik jeda
  left?: number; // sisa percobaan sebelum dijeda
}

export interface AppLock {
  supported: boolean;
  enabled: boolean;
  locked: boolean;
  len: number;
  delay: number;
  until: number;
  verify: (pin: string) => Promise<VerifyResult>;
  setPin: (pin: string) => Promise<void>;
  setDelay: (seconds: number) => void;
  removePin: () => void;
  lockNow: () => void;
  wipe: () => void;
}

const lockStorage = createStore<LockConfig | null>("glass-finance:lock:v1", () => null, (v) => v === null || (!!v && typeof v === "object"));

function sanitize(c: LockConfig | null): LockConfig | null {
  if (!c || typeof c.salt !== "string" || typeof c.hash !== "string") return null;
  const len = Number(c.len);
  if (!(len >= 4 && len <= 6)) return null;
  return { salt: c.salt, hash: c.hash, len, delay: Number(c.delay) >= 0 ? Number(c.delay) : 60, fails: Number(c.fails) || 0, until: Number(c.until) || 0 };
}

export function useAppLock(): AppLock {
  const [cfg, setCfg] = useState<LockConfig | null>(() => sanitize(lockStorage.load()));
  const [locked, setLocked] = useState(() => cfg !== null);
  const hiddenAt = useRef<number | null>(null);
  const enabled = cfg !== null;
  const delay = cfg?.delay ?? 60;

  const commit = (c: LockConfig | null) => {
    setCfg(c);
    lockStorage.save(c);
  };

  // Kunci otomatis saat aplikasi ditinggalkan (berpindah tab/aplikasi)
  useEffect(() => {
    if (!enabled) return;
    const onVis = () => {
      if (document.hidden) {
        if (delay === 0) setLocked(true);
        else hiddenAt.current = Date.now();
      } else if (hiddenAt.current !== null) {
        if (Date.now() - hiddenAt.current >= delay * 1000) setLocked(true);
        hiddenAt.current = null;
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [enabled, delay]);

  const verify = async (pin: string): Promise<VerifyResult> => {
    if (!cfg) return { ok: true };
    const now = Date.now();
    if (now < cfg.until) return { ok: false, wait: Math.ceil((cfg.until - now) / 1000) };
    const h = await hashPin(pin, cfg.salt);
    if (safeEqual(h, cfg.hash)) {
      commit({ ...cfg, fails: 0, until: 0 });
      setLocked(false);
      return { ok: true };
    }
    const fails = cfg.fails + 1;
    const until = fails % 5 === 0 ? now + 30_000 * (fails / 5) : 0; // jeda 30 dtk, 60 dtk, ... setiap 5 kali salah
    commit({ ...cfg, fails, until });
    return { ok: false, wait: until ? Math.ceil((until - now) / 1000) : undefined, left: 5 - (fails % 5) };
  };

  const setPin = async (pin: string) => {
    const salt = newSalt();
    commit({ salt, hash: await hashPin(pin, salt), len: pin.length, delay: cfg?.delay ?? 60, fails: 0, until: 0 });
  };

  const wipe = async () => {
    Object.keys(localStorage).filter((k) => k.startsWith("glass-finance:")).forEach((k) => localStorage.removeItem(k));
    await wipeImages().catch(() => {});
    window.location.reload();
  };

  return {
    supported: cryptoSupported(),
    enabled,
    locked,
    len: cfg?.len ?? 4,
    delay,
    until: cfg?.until ?? 0,
    verify,
    setPin,
    setDelay: (seconds) => cfg && commit({ ...cfg, delay: seconds }),
    removePin: () => commit(null),
    lockNow: () => cfg && setLocked(true),
    wipe,
  };
}
