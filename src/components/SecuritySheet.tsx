import { useState } from "react";
import type { AppLock } from "../lib/lock";
import { Field, Sheet } from "./Sheets";

const DELAYS: [number, string][] = [[0, "Langsung saat ditinggalkan"], [60, "Setelah 1 menit"], [300, "Setelah 5 menit"]];
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 6);

function PinInput({ value, onChange, label, autoFocus }: { value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean }) {
  return (
    <Field label={label}>
      <input type="password" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="4 sampai 6 digit" value={value} autoFocus={autoFocus} onChange={(e) => onChange(digits(e.target.value))} />
    </Field>
  );
}

export function SecuritySheet({ lock, onClose }: { lock: AppLock; onClose: () => void }) {
  const [view, setView] = useState<"menu" | "set" | "change" | "remove">(lock.enabled ? "menu" : "set");
  const [cur, setCur] = useState("");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const clear = () => { setCur(""); setP1(""); setP2(""); setMsg(""); };
  const go = (v: typeof view) => { clear(); setView(v); };
  const validNew = /^\d{4,6}$/.test(p1) && p1 === p2;

  const checkCurrent = async () => {
    const r = await lock.verify(cur);
    if (!r.ok) setMsg(r.wait ? `Terlalu banyak percobaan. Coba lagi dalam ${r.wait} detik.` : "PIN saat ini salah.");
    return r.ok;
  };

  const save = async () => {
    setBusy(true);
    if (view === "change" && !(await checkCurrent())) return setBusy(false);
    await lock.setPin(p1);
    setBusy(false);
    clear();
    setView("menu");
    setMsg("PIN disimpan.");
  };
  const remove = async () => {
    setBusy(true);
    if (!(await checkCurrent())) return setBusy(false);
    lock.removePin();
    setBusy(false);
    onClose();
  };

  if (!lock.supported) {
    return (
      <Sheet title="Keamanan" onClose={onClose}>
        <div className="msg">Kunci PIN membutuhkan koneksi aman (HTTPS atau localhost). Buka aplikasi lewat alamat HTTPS untuk mengaktifkannya.</div>
      </Sheet>
    );
  }

  return (
    <Sheet title="Keamanan" onClose={onClose}>
      {view === "menu" && (
        <>
          <Field label="Kunci otomatis">
            <select value={lock.delay} onChange={(e) => lock.setDelay(Number(e.target.value))}>
              {DELAYS.map(([s, l]) => <option key={s} value={s}>{l}</option>)}
            </select>
          </Field>
          <button className="go" onClick={() => { lock.lockNow(); onClose(); }}>Kunci sekarang</button>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="go alt" onClick={() => go("change")}>Ubah PIN</button>
            <button className="go alt" onClick={() => go("remove")}>Hapus PIN</button>
          </div>
        </>
      )}

      {(view === "set" || view === "change") && (
        <>
          {view === "change" && <PinInput label="PIN saat ini" value={cur} onChange={setCur} autoFocus />}
          <PinInput label={view === "set" ? "PIN baru" : "PIN baru"} value={p1} onChange={setP1} autoFocus={view === "set"} />
          <PinInput label="Ulangi PIN baru" value={p2} onChange={setP2} />
          <button className="go" disabled={busy || !validNew || (view === "change" && cur.length < 4)} onClick={save}>{busy ? "Menyimpan..." : "Simpan PIN"}</button>
          {p2 && p1 !== p2 && <div className="msg">PIN tidak sama.</div>}
          {view === "set" && (
            <div className="msg">
              PIN mengunci tampilan aplikasi di perangkat ini. Data tetap tersimpan di browser tanpa enkripsi, jadi PIN tidak melindungi dari orang yang mengakses alat pengembang browser. Jika lupa PIN, satu-satunya cara adalah menghapus semua data lalu impor backup.
            </div>
          )}
          {view === "change" && <button className="skip" onClick={() => go("menu")}>Batal</button>}
        </>
      )}

      {view === "remove" && (
        <>
          <PinInput label="Masukkan PIN untuk menghapus" value={cur} onChange={setCur} autoFocus />
          <button className="go danger" disabled={busy || cur.length < 4} onClick={remove}>{busy ? "Memeriksa..." : "Hapus PIN"}</button>
          <button className="skip" onClick={() => go("menu")}>Batal</button>
        </>
      )}

      {msg && <div className="msg">{msg}</div>}
    </Sheet>
  );
}
