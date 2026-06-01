"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const DECK_OPTIONS = [
  { value: "fibonacci", label: "Fibonacci", desc: "0, 1, 2, 3, 5, 8, 13, 20, 40, 100" },
  { value: "tshirt", label: "T-Shirt Sizes", desc: "XS, S, M, L, XL, XXL" },
  { value: "powers", label: "Powers of 2", desc: "1, 2, 4, 8, 16, 32, 64" },
  { value: "simple", label: "Simple", desc: "1, 2, 3, 5, 8, 13" },
];

export default function HomePage() {
  const router = useRouter();
  const [tab, setTab] = useState<"create" | "join">("create");

  const [roomName, setRoomName] = useState("");
  const [yourName, setYourName] = useState("");
  const [deck, setDeck] = useState("fibonacci");

  const [joinRoomId, setJoinRoomId] = useState("");
  const [joinName, setJoinName] = useState("");
  const [isSpectator, setIsSpectator] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
      router.push(`/room/${data.roomId}`);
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

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="text-6xl mb-4">🃏</div>
          <h1 className="text-4xl font-bold text-white mb-2">Poker Planning</h1>
          <p className="text-slate-400 text-lg">
            Agile story estimation — real-time, free, no account needed
          </p>
        </div>

        <div className="bg-slate-800/60 rounded-2xl border border-slate-700/50 overflow-hidden backdrop-blur-sm">
          <div className="flex border-b border-slate-700/50">
            <button
              onClick={() => setTab("create")}
              className={`flex-1 py-4 text-sm font-semibold transition-colors ${
                tab === "create"
                  ? "bg-violet-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Create Room
            </button>
            <button
              onClick={() => setTab("join")}
              className={`flex-1 py-4 text-sm font-semibold transition-colors ${
                tab === "join"
                  ? "bg-violet-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Join Room
            </button>
          </div>

          <div className="p-6">
            {error && (
              <div className="mb-4 px-4 py-3 bg-red-500/20 border border-red-500/40 rounded-lg text-red-400 text-sm">
                {error}
              </div>
            )}

            {tab === "create" && (
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Room Name
                  </label>
                  <input
                    type="text"
                    required
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Sprint 42 Planning"
                    className="w-full px-4 py-2.5 bg-slate-900/80 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={yourName}
                    onChange={(e) => setYourName(e.target.value)}
                    placeholder="Scrum Master"
                    className="w-full px-4 py-2.5 bg-slate-900/80 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Card Deck
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {DECK_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDeck(opt.value)}
                        className={`p-3 rounded-lg text-left border transition-all ${
                          deck === opt.value
                            ? "border-violet-500 bg-violet-500/20 text-white"
                            : "border-slate-600 text-slate-400 hover:border-slate-500"
                        }`}
                      >
                        <div className="font-medium text-sm">{opt.label}</div>
                        <div className="text-xs opacity-60 mt-0.5 truncate">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold rounded-lg transition-colors mt-2"
                >
                  {loading ? "Creating..." : "Create Room →"}
                </button>
              </form>
            )}

            {tab === "join" && (
              <form onSubmit={handleJoin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Room Code
                  </label>
                  <input
                    type="text"
                    required
                    value={joinRoomId}
                    onChange={(e) => setJoinRoomId(e.target.value)}
                    placeholder="abc12345"
                    className="w-full px-4 py-2.5 bg-slate-900/80 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder="Developer"
                    className="w-full px-4 py-2.5 bg-slate-900/80 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
                  />
                </div>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSpectator}
                    onChange={(e) => setIsSpectator(e.target.checked)}
                    className="w-4 h-4 accent-violet-500"
                  />
                  <span className="text-sm text-slate-400">
                    Join as spectator (won&apos;t vote)
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold rounded-lg transition-colors"
                >
                  {loading ? "Joining..." : "Join Room →"}
                </button>
              </form>
            )}
          </div>
        </div>

        <p className="text-center text-slate-500 text-sm mt-6">
          Share the room code with your team — no account needed
        </p>
      </div>
    </main>
  );
}
