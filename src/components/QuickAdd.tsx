import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Categories, LastUsed, Wallet } from "../types";
import { daysAgo, fmtDate, icon, rp, today } from "../lib/domain";
import { formatQuick, parseQuick, type QuickResult } from "../lib/quick";

const EXAMPLES = ["kopi 20rb", "bensin 50k kemarin", "gaji 5jt"];

export function QuickAdd({ cats, wallets, last, onAdd, onDetail }: {
  cats: Categories;
  wallets: Wallet[];
  last: LastUsed;
  onAdd: (r: QuickResult) => void;
  onDetail: (r: QuickResult) => void;
}) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null); // jumlah karakter non-titik sebelum kursor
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
  const r = useMemo(() => (text.trim() ? parseQuick(text, cats, wallets, last) : null), [text, cats, wallets, last]);
  const ok = !!r && r.amount > 0;
  const submit = () => {
    if (!r || !ok) return;
    onAdd(r);
    setText("");
  };
  const wName = (id?: number) => wallets.find((w) => w.id === id)?.name ?? wallets[0].name;
  const dateLabel = r ? (r.date === today() ? "" : r.date === daysAgo(1) ? "Kemarin" : fmtDate(r.date)) : "";

  return (
    <div className="quick glass">
      <div className="qrow">
        <input
          ref={inputRef}
          type="text"
          inputMode="text"
          enterKeyHint="done"
          placeholder="Catat cepat: makan siang 35rb"
          aria-label="Catat transaksi cepat"
          value={text}
          onChange={onType}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        />
        <button className="qgo" disabled={!ok} onClick={submit}>Catat</button>
      </div>
      {r ? (
        <div className="qprev">
          {ok ? (
            <>
              <span className={`qtag ${r.type === "income" ? "inc" : "exp"}`}>{r.type === "income" ? "+" : "−"}{rp(r.amount)}</span>
              <span className="qtag">{icon(cats, r.type, r.category)} {r.category}</span>
              {wallets.length > 1 && <span className="qtag">{wName(r.walletId)}</span>}
              {dateLabel && <span className="qtag">{dateLabel}</span>}
            </>
          ) : (
            <span className="lbl">Tambahkan nominal, misalnya 35rb, 1,5jt, atau 35.000</span>
          )}
          <button className="lnk" onClick={() => onDetail(r)}>Detail</button>
        </div>
      ) : (
        <div className="qhint">
          <span>Contoh:</span>
          {EXAMPLES.map((e) => (
            <button key={e} className="chip sm" onClick={() => setText(e)}>{e}</button>
          ))}
        </div>
      )}
    </div>
  );
}
