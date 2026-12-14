import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Categories, LastUsed, Wallet } from "../types";
import { daysAgo, fmtDate, icon, rp, today } from "../lib/domain";
import { formatQuick, parseQuick, type QuickResult } from "../lib/quick";
import { mergeReceipt, type ReceiptInfo } from "../lib/receipt";
import { readReceipt } from "../lib/ocr";
import { Lightbox, Thumb, useProofs } from "./Proof";

const EXAMPLES = ["kopi 20rb", "bensin 50k kemarin", "gaji 5jt"];

export function QuickAdd({ cats, wallets, last, onAdd, onDetail, ocrEnabled }: {
  cats: Categories;
  wallets: Wallet[];
  last: LastUsed;
  onAdd: (r: QuickResult, proofs: string[]) => void;
  onDetail: (r: QuickResult, proofs: string[]) => void;
  ocrEnabled: boolean;
}) {
  const [text, setText] = useState("");
  const [proofs, setProofs] = useState<string[]>([]);
  const [view, setView] = useState<number | null>(null);
  const [ocrById, setOcrById] = useState<Record<string, ReceiptInfo>>({});
  const [reading, setReading] = useState({ n: 0, progress: 0 });
  const [ocrErr, setOcrErr] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null); // jumlah karakter non-titik sebelum kursor

  // Gambar yang baru dilampirkan dibaca otomatis (nominal, tanggal, keterangan) di perangkat
  const onAdded = (file: File, id: string) => {
    if (!ocrEnabled || !file.type.startsWith("image/")) return;
    setOcrErr("");
    setReading((r) => ({ n: r.n + 1, progress: 0 }));
    readReceipt(file, (p) => setReading((r) => ({ ...r, progress: p })))
      .then((info) => setOcrById((m) => ({ ...m, [id]: info })))
      .catch((e) => setOcrErr(e instanceof Error ? e.message : "Gagal membaca bukti."))
      .finally(() => setReading((r) => ({ n: Math.max(0, r.n - 1), progress: 0 })));
  };
  const { busy, err, warn, add } = useProofs(proofs, setProofs, 3, onAdded);

  const onType = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    caret.current = raw.slice(0, e.target.selectionStart ?? raw.length).replace(/\./g, "").length;
    setText(formatQuick(raw));
  };
  // setelah titik ditambah/dihapus, kembalikan kursor ke posisi yang sama
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (caret.current === null || !el) return;
    let count = 0;
    let i = 0;
    while (i < el.value.length && count < caret.current) {
      if (el.value[i] !== ".") count++;
      i++;
    }
    el.setSelectionRange(i, i);
    caret.current = null;
  }, [text]);

  const base = useMemo(() => parseQuick(text, cats, wallets, last), [text, cats, wallets, last]);
  const receipt = proofs.map((id) => ocrById[id]).find((x) => x?.amount);
  const eff = useMemo(() => mergeReceipt(base, receipt, cats), [base, receipt, cats]);
  const fromReceipt = !!receipt && base.amount <= 0 && eff.amount > 0;
  const ok = eff.amount > 0;
  const hasInput = text.trim().length > 0 || proofs.length > 0;
  const hasImage = proofs.some((id) => id in ocrById) || reading.n > 0;

  const reset = () => {
    setText("");
    setProofs([]);
    setOcrById({});
    setOcrErr("");
  };
  const submit = () => {
    if (!ok) return;
    onAdd(eff, proofs);
    reset();
  };
  const detail = () => {
    onDetail(eff, proofs);
    reset();
  };
  const wName = (id?: number) => wallets.find((w) => w.id === id)?.name ?? wallets[0].name;
  const dateLabel = eff.date === today() ? "" : eff.date === daysAgo(1) ? "Kemarin" : fmtDate(eff.date);

  return (
    <div className="quick glass">
      <div className="qrow">
        <button className="qattach" type="button" aria-label="Lampirkan bukti atau file" title="Lampirkan bukti (gambar atau PDF)" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? "⏳" : "📎"}
          {proofs.length > 0 && <b>{proofs.length}</b>}
        </button>
        <input
          ref={inputRef}
          type="text"
          inputMode="text"
          enterKeyHint="done"
          placeholder={proofs.length ? "Keterangan (opsional)" : "Catat cepat: makan siang 35rb"}
          aria-label="Catat transaksi cepat"
          value={text}
          onChange={onType}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        />
        <button className="qgo" disabled={!ok} onClick={submit}>Catat</button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        hidden
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />

      {proofs.length > 0 && (
        <div className="qproofs">
          {proofs.map((id, i) => (
            <Thumb key={id} id={id} small onOpen={() => setView(i)} onRemove={() => setProofs((p) => p.filter((x) => x !== id))} />
          ))}
        </div>
      )}
      {err && <div className="msg" style={{ color: "var(--exp)" }}>{err}</div>}
      {ocrErr && <div className="msg" style={{ color: "var(--exp)" }}>{ocrErr}</div>}
      {warn && <div className="warnmsg">{warn}</div>}

      {hasInput ? (
        <div className="qprev">
          {ok ? (
            <>
              <span className={`qtag ${eff.type === "income" ? "inc" : "exp"}`}>{eff.type === "income" ? "+" : "−"}{rp(eff.amount)}</span>
              <span className="qtag">{icon(cats, eff.type, eff.category)} {eff.category}</span>
              {wallets.length > 1 && <span className="qtag">{wName(eff.walletId)}</span>}
              {dateLabel && <span className="qtag">{dateLabel}</span>}
              {eff.note && <span className="qtag">{eff.note}</span>}
              {proofs.length > 0 && <span className="qtag">📎 {proofs.length}</span>}
              {fromReceipt && <span className="qtag">🔍 dari bukti</span>}
              {reading.n > 0 && <span className="lbl">Membaca bukti…</span>}
            </>
          ) : reading.n > 0 ? (
            <span className="lbl">🔍 Membaca bukti… {Math.round(reading.progress * 100)}%</span>
          ) : hasImage && ocrEnabled ? (
            <span className="lbl">Nominal tidak terbaca dari bukti. Ketik nominalnya, misalnya 350rb.</span>
          ) : (
            <span className="lbl">Tambahkan nominal, misalnya 35rb, 1,5jt, atau 35.000</span>
          )}
          <button className="lnk" onClick={detail}>Detail</button>
        </div>
      ) : (
        <div className="qhint">
          <span>Contoh:</span>
          {EXAMPLES.map((e) => (
            <button key={e} className="chip sm" onClick={() => setText(e)}>{e}</button>
          ))}
        </div>
      )}
      {ok && fromReceipt && receipt?.topup && (
        <div className="msg">Terdeteksi top up. Jika ini memindahkan saldo antar dompet kamu sendiri, lebih tepat dicatat lewat Transfer (Beranda &gt; Dompet).</div>
      )}
      {view !== null && <Lightbox ids={proofs} index={view} onClose={() => setView(null)} />}
    </div>
  );
}
