import { useEffect, useState } from "react";
import type { AppLock } from "../lib/lock";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

export function LockScreen({ lock }: { lock: AppLock }) {
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState("");
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [confirmWipe, setConfirmWipe] = useState(false);
  const waiting = Math.max(0, Math.ceil((lock.until - now) / 1000));

  useEffect(() => {
    setNow(Date.now());
    if (lock.until <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [lock.until]);

  const press = (k: string) => {
    if (busy || waiting > 0 || !k) return;
    if (k === "⌫") setPin((p) => p.slice(0, -1));
    else setPin((p) => (p.length < lock.len ? p + k : p));
  };

  // dukungan keyboard fisik
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("⌫");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (pin.length !== lock.len) return;
    let alive = true;
    setBusy(true);
    lock.verify(pin).then((r) => {
      if (!alive || r.ok) return;
      setBusy(false);
      setPin("");
      setShake(true);
      setTimeout(() => setShake(false), 400);
      setMsg(r.wait ? `Terlalu banyak percobaan. Coba lagi dalam ${r.wait} detik.` : `PIN salah. Sisa ${r.left} percobaan sebelum dijeda.`);
    });
    return () => { alive = false; };
  }, [pin]);

  return (
    <div className="lock" role="dialog" aria-modal="true" aria-label="Aplikasi terkunci">
      <div className="lockcard glass">
        <div className="lockicon" aria-hidden="true">🔒</div>
        <h2>Lucidly terkunci</h2>
        <p>{waiting > 0 ? `Coba lagi dalam ${waiting} detik` : "Masukkan PIN untuk membuka"}</p>
        <div className={`pindots${shake ? " shake" : ""}`} aria-label={`${pin.length} dari ${lock.len} digit`}>
          {Array.from({ length: lock.len }, (_, i) => <i key={i} className={i < pin.length ? "on" : ""} />)}
        </div>
        <div className="perr" role="alert">{waiting > 0 || msg ? msg : ""}</div>
        <div className="keypad">
          {KEYS.map((k, i) =>
            k === "" ? <span key={i} /> : <button key={i} aria-label={k === "⌫" ? "Hapus" : k} onClick={() => press(k)}>{k}</button>,
          )}
        </div>
        {!confirmWipe ? (
          <button className="skip" onClick={() => setConfirmWipe(true)}>Lupa PIN?</button>
        ) : (
          <div className="warn glass" style={{ marginTop: 14, textAlign: "left" }}>
            <div>PIN tidak bisa dipulihkan. Satu-satunya cara adalah menghapus semua data di perangkat ini, lalu impor file backup JSON.</div>
            <div className="chips">
              <button className="chip sm" onClick={() => setConfirmWipe(false)}>Batal</button>
              <button className="chip sm" style={{ background: "var(--exp)", color: "#fff" }} onClick={lock.wipe}>Hapus semua data</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
