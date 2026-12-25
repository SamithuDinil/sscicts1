"use client";

import { useState, type FormEvent } from "react";
import { arenas } from "@/lib/data";
import { dbReady, listRegistrations, removeRegistration, signIn, type Registration } from "@/lib/db";

const input = "w-full rounded-xl border border-line bg-panel px-4 py-3 text-base text-bone focus:border-visor focus:outline-none";
const button = "rounded-xl border border-line px-4 py-3 font-display text-sm font-semibold hover:border-visor disabled:opacity-60";
const label = (id: string) => {
  const arena = arenas.find((a) => a.id === id);
  return arena ? `${arena.short} (${arena.category})` : id;
};

export default function AdminPanel() {
  const [token, setToken] = useState("");
  const [rows, setRows] = useState<Registration[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [confirm, setConfirm] = useState("");

  const run = async (task: () => Promise<void>, message: string) => {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch {
      setError(message);
    }
    setBusy(false);
  };

  const login = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    run(async () => {
      const next = await signIn(String(data.get("email")), String(data.get("password")));
      setRows(await listRegistrations(next));
      setToken(next);
    }, "Could not sign in. Check the email, password and admin access.");
  };

  const shown = rows.filter(
    (r) =>
      (!filter || r.competition === filter) &&
      `${r.name} ${r.phone} ${r.school} ${r.grade} ${r.email}`.toLowerCase().includes(query.toLowerCase()),
  );

  const exportCsv = () => {
    const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const lines = [
      ["Name", "Mobile", "Email", "School", "Grade", "Competition", "Notes", "Registered"],
      ...shown.map((r) => [r.name, r.phone, r.email, r.school, r.grade, label(r.competition), r.notes, r.createdAt]),
    ];
    const url = URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "registrations.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!token)
    return (
      <main className="grid min-h-svh place-items-center px-5">
        <form onSubmit={login} className="grid w-full max-w-sm gap-4">
          <h1 className="font-display text-3xl font-bold">Admin sign in</h1>
          <input name="email" type="email" required autoComplete="username" placeholder="Email" aria-label="Email" className={input} />
          <input name="password" type="password" required autoComplete="current-password" placeholder="Password" aria-label="Password" className={input} />
          <button disabled={busy || !dbReady} className="rounded-xl bg-visor py-3.5 font-display font-semibold text-void disabled:opacity-60">
            {busy ? "Signing in" : "Sign in"}
          </button>
          <p role="alert" className="text-sm text-red-400">
            {dbReady ? error : "Database is not configured. Add the Firebase environment variables."}
          </p>
        </form>
      </main>
    );

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">
          Registrations <span className="text-visor">{rows.length}</span>
        </h1>
        <div className="flex gap-2">
          <button className={button} disabled={busy} onClick={() => run(async () => setRows(await listRegistrations(token)), "Could not refresh. Sign in again.")}>
            Refresh
          </button>
          <button className={button} onClick={() => { setToken(""); setRows([]); }}>
            Sign out
          </button>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {arenas.map((a) => (
          <button
            key={a.id}
            aria-pressed={filter === a.id}
            onClick={() => setFilter(filter === a.id ? "" : a.id)}
            className="rounded-xl border bg-panel p-3 text-left"
            style={{ borderColor: filter === a.id ? a.color : "var(--line)" }}
          >
            <span className="block font-display text-2xl font-bold" style={{ color: a.color }}>
              {rows.filter((r) => r.competition === a.id).length}
            </span>
            <span className="text-xs text-mute">{label(a.id)}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, mobile, school" aria-label="Search" className={input} />
        <button className={button} onClick={exportCsv} disabled={!shown.length}>
          CSV
        </button>
      </div>
      <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>

      <ul className="mt-2 grid gap-3 sm:grid-cols-2">
        {shown.map((r) => (
          <li key={r.id} className="rounded-2xl border border-line bg-panel p-4 [content-visibility:auto] [contain-intrinsic-size:auto_210px]">
            <p className="font-display text-lg font-semibold break-words">{r.name}</p>
            <p className="text-sm text-visor">{label(r.competition)}</p>
            <p className="mt-1 text-sm break-words text-mute">{r.school}, {r.grade}</p>
            <p className="text-sm break-all text-mute">{r.email}</p>
            {r.notes && <p className="mt-1 text-sm break-words">{r.notes}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <a className={button} href={`tel:${r.phone}`}>{r.phone}</a>
              <a className={button} href={`https://wa.me/${r.phone.replace(/^0/, "94").replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
              <button
                className={`${button} text-red-400`}
                disabled={busy}
                onClick={() =>
                  confirm === r.id
                    ? run(async () => {
                        await removeRegistration(token, r.id);
                        setRows((list) => list.filter((item) => item.id !== r.id));
                      }, "Could not delete. Sign in again.")
                    : setConfirm(r.id)
                }
              >
                {confirm === r.id ? "Confirm delete" : "Delete"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="mt-8 text-center text-mute">No registrations to show.</p>}
    </main>
  );
}
