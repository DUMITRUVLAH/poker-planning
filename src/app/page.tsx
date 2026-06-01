"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

const DECK_OPTIONS = [
  { value: "fibonacci", label: "Fibonacci", desc: "0, 1, 2, 3, 5, 8, 13…" },
  { value: "tshirt", label: "T-Shirt", desc: "XS, S, M, L, XL, XXL" },
  { value: "powers", label: "Powers of 2", desc: "1, 2, 4, 8, 16, 32…" },
  { value: "simple", label: "Simple", desc: "1, 2, 3, 5, 8, 13" },
];

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<"create" | "join">("create");

  const [roomName, setRoomName] = useState("");
  const [yourName, setYourName] = useState("");
  const [deck, setDeck] = useState("fibonacci");

  const [joinRoomId, setJoinRoomId] = useState("");
  const [joinName, setJoinName] = useState("");
  const [isSpectator, setIsSpectator] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [createdRoom, setCreatedRoom] = useState<{ roomId: string; name: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const join = searchParams.get("join");
    if (join) {
      setTab("join");
      setJoinRoomId(join);
    }
  }, [searchParams]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: roomName, facilitatorName: yourName, deck }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      sessionStorage.setItem(`participant_${data.roomId}`, data.participantId);
      sessionStorage.setItem(`facilitator_${data.roomId}`, data.participantId);
      setCreatedRoom({ roomId: data.roomId, name: roomName });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const roomId = joinRoomId.trim().toLowerCase();
    setLoading(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: joinName, isSpectator }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      sessionStorage.setItem(`participant_${roomId}`, data.participantId);
      router.push(`/room/${roomId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function copyLink() {
    if (!createdRoom) return;
    navigator.clipboard.writeText(`${window.location.origin}/room/${createdRoom.roomId}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (createdRoom) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 relative overflow-hidden">
        <div className="absolute inset-0 grid-pattern radial-mask pointer-events-none opacity-30" aria-hidden="true" />
        <div className="relative w-full max-w-md animate-fade-in">
          <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-xl p-8 text-center">
            <div className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center text-3xl"
              style={{ background: "var(--gradient-hero)" }}>
              🎉
            </div>
            <h2 className="text-2xl font-bold text-gradient mb-1">Room Created!</h2>
            <p className="text-[hsl(var(--muted-foreground))] mb-6">{createdRoom.name}</p>

            <div className="bg-[hsl(var(--muted))] rounded-[var(--radius)] px-4 py-3 mb-4 flex items-center justify-between gap-3">
              <div className="text-left">
                <p className="text-xs text-[hsl(var(--muted-foreground))] mb-0.5">Room Code</p>
                <p className="font-mono font-bold text-lg text-[hsl(var(--foreground))]">{createdRoom.roomId}</p>
              </div>
              <button
                onClick={copyLink}
                className="shrink-0 px-3 py-2 text-sm font-medium rounded-[calc(var(--radius)-4px)] border border-[hsl(var(--border))] hover:bg-[hsl(var(--secondary))] transition-colors"
              >
                {copied ? "✓ Copied!" : "Copy Link"}
              </button>
            </div>

            <p className="text-sm text-[hsl(var(--muted-foreground))] mb-6">
              Share this code with your team — they can join at any time
            </p>

            <button
              onClick={() => router.push(`/room/${createdRoom.roomId}`)}
              className="w-full py-3 text-[hsl(var(--primary-foreground))] font-semibold rounded-[var(--radius)] transition-opacity"
              style={{ background: "var(--gradient-primary)" }}
            >
              Enter Room →
            </button>
          </div>
        </div>
        <style>{inputStyle}</style>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 relative overflow-hidden">
      <div className="absolute inset-0 grid-pattern radial-mask pointer-events-none opacity-30" aria-hidden="true" />
      <div
        className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{ background: "radial-gradient(circle, hsl(228 76% 60% / 0.12) 0%, transparent 70%)" }}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md animate-fade-in">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-5 animate-float"
            style={{ background: "var(--gradient-hero)" }}>
            <span className="text-3xl">🃏</span>
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-gradient mb-3">Poker Planning</h1>
          <p className="text-[hsl(var(--muted-foreground))] text-lg">
            Agile story estimation — real-time, free, no account needed
          </p>
        </div>

        <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden" style={{ boxShadow: "0 4px 6px -1px hsl(222 47% 11% / 0.06), 0 2px 4px -2px hsl(222 47% 11% / 0.04), 0 0 0 1px hsl(var(--border))" }}>
          <div className="flex border-b border-[hsl(var(--border))]">
            {(["create", "join"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-4 text-sm font-semibold transition-colors ${
                  tab === t
                    ? "text-[hsl(var(--primary-foreground))]"
                    : "text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                }`}
                style={tab === t ? { background: "var(--gradient-primary)" } : {}}
              >
                {t === "create" ? "Create Room" : "Join Room"}
              </button>
            ))}
          </div>

          <div className="p-6">
            {error && (
              <div className="mb-4 px-4 py-3 bg-[hsl(var(--destructive)/0.12)] border border-[hsl(var(--destructive)/0.3)] rounded-[var(--radius)] text-[hsl(var(--destructive))] text-sm animate-slide-in">
                {error}
              </div>
            )}

            {tab === "create" && (
              <form onSubmit={handleCreate} className="space-y-4">
                <Field label="Room Name">
                  <input type="text" required value={roomName} onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Sprint 42 Planning" className="input-base" />
                </Field>
                <Field label="Your Name">
                  <input type="text" required value={yourName} onChange={(e) => setYourName(e.target.value)}
                    placeholder="Scrum Master" className="input-base" />
                </Field>
                <Field label="Card Deck">
                  <div className="grid grid-cols-2 gap-2">
                    {DECK_OPTIONS.map((opt) => (
                      <button key={opt.value} type="button" onClick={() => setDeck(opt.value)}
                        className={`p-3 rounded-[calc(var(--radius)-2px)] text-left border transition-all ${
                          deck === opt.value
                            ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--foreground))]"
                            : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/0.4)] hover:bg-[hsl(var(--muted))]"
                        }`}>
                        <div className="font-semibold text-sm">{opt.label}</div>
                        <div className="text-xs opacity-60 mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </Field>
                <PrimaryButton loading={loading} label="Create Room" loadingLabel="Creating..." />
              </form>
            )}

            {tab === "join" && (
              <form onSubmit={handleJoin} className="space-y-4">
                <Field label="Room Code">
                  <input type="text" required value={joinRoomId} onChange={(e) => setJoinRoomId(e.target.value)}
                    placeholder="abc12345" className="input-base font-mono" />
                </Field>
                <Field label="Your Name">
                  <input type="text" required value={joinName} onChange={(e) => setJoinName(e.target.value)}
                    placeholder="Developer" className="input-base" />
                </Field>
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className={`w-5 h-5 rounded-[4px] border-2 flex items-center justify-center transition-all ${
                    isSpectator ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]" : "border-[hsl(var(--border))] group-hover:border-[hsl(var(--primary)/0.5)]"
                  }`}>
                    {isSpectator && (
                      <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                        <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                  <input type="checkbox" checked={isSpectator} onChange={(e) => setIsSpectator(e.target.checked)} className="sr-only" />
                  <span className="text-sm text-[hsl(var(--muted-foreground))] group-hover:text-[hsl(var(--foreground))] transition-colors">
                    Join as spectator <span className="opacity-60">(won&apos;t vote)</span>
                  </span>
                </label>
                <PrimaryButton loading={loading} label="Join Room" loadingLabel="Joining..." />
              </form>
            )}
          </div>
        </div>

        <p className="text-center text-[hsl(var(--muted-foreground))] text-sm mt-6">
          Share the room code with your team — no account needed
        </p>
      </div>
      <style>{inputStyle}</style>
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense>
      <HomeContent />
    </Suspense>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function PrimaryButton({ loading, label, loadingLabel }: { loading: boolean; label: string; loadingLabel: string }) {
  return (
    <button type="submit" disabled={loading}
      className="w-full py-3 text-[hsl(var(--primary-foreground))] font-semibold rounded-[var(--radius)] transition-opacity disabled:opacity-50 mt-1"
      style={{ background: "var(--gradient-primary)" }}>
      {loading ? loadingLabel : `${label} →`}
    </button>
  );
}

const inputStyle = `
  .input-base {
    width: 100%;
    padding: 0.625rem 1rem;
    background: hsl(0 0% 100%);
    border: 1.5px solid hsl(var(--border));
    border-radius: calc(var(--radius) - 2px);
    color: hsl(var(--foreground));
    font-size: 0.875rem;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .input-base::placeholder { color: hsl(var(--muted-foreground)); }
  .input-base:focus {
    border-color: hsl(var(--ring));
    box-shadow: 0 0 0 3px hsl(var(--ring) / 0.15);
  }
`;
