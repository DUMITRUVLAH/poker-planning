"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { createSupabase, DECKS, type Room, type Participant, type Vote } from "@/lib/supabase";

const supabase = createSupabase();

// ── Stats helpers ──────────────────────────────────────────────────────────────

function getStats(values: string[]) {
  const nums = values.filter((v) => !isNaN(Number(v)) && v !== "").map(Number);
  if (nums.length === 0) return null;
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  const sorted = [...nums].sort((a, b) => a - b);
  const freq: Record<number, number> = {};
  nums.forEach((n) => { freq[n] = (freq[n] || 0) + 1; });
  const maxFreq = Math.max(...Object.values(freq));
  const mode = Object.keys(freq).filter((k) => freq[Number(k)] === maxFreq).map(Number);
  const isConsensus = new Set(nums).size === 1;
  const range = sorted[sorted.length - 1] - sorted[0];
  return { avg, sorted, mode, isConsensus, range, min: sorted[0], max: sorted[sorted.length - 1] };
}

// ── Toast ──────────────────────────────────────────────────────────────────────

function useToast() {
  const [toasts, setToasts] = useState<{ id: number; msg: string; type: "info" | "success" }[]>([]);
  const counter = useRef(0);
  const show = useCallback((msg: string, type: "info" | "success" = "info") => {
    const id = ++counter.current;
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
  }, []);
  return { toasts, show };
}

function ToastContainer({ toasts }: { toasts: { id: number; msg: string; type: "info" | "success" }[] }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id}
          className={`px-4 py-2.5 rounded-[var(--radius)] text-sm font-medium shadow-lg animate-slide-in border ${
            t.type === "success"
              ? "bg-[hsl(var(--success))] text-white border-[hsl(var(--success))]"
              : "bg-[hsl(var(--card))] text-[hsl(var(--foreground))] border-[hsl(var(--border))]"
          }`}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ── VoteCard ───────────────────────────────────────────────────────────────────

function VoteCard({ value, selected, disabled, onClick }: {
  value: string; selected: boolean; disabled: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative w-12 h-16 sm:w-14 sm:h-20 rounded-[var(--radius)] border-2 font-bold text-base sm:text-lg transition-all duration-150 select-none
        ${disabled ? "opacity-40 cursor-not-allowed" : ""}
        ${selected && !disabled
          ? "border-[hsl(var(--primary))] text-white shadow-lg scale-110 -translate-y-1.5"
          : !disabled
          ? "border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/0.5)] hover:text-[hsl(var(--foreground))] hover:scale-105 hover:-translate-y-0.5"
          : "border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]"
        }`}
      style={selected && !disabled ? { background: "var(--gradient-primary)" } : {}}
    >
      {value}
    </button>
  );
}

// ── ParticipantCard ────────────────────────────────────────────────────────────

function ParticipantCard({ participant, vote, revealed, isMe }: {
  participant: Participant; vote: Vote | undefined; revealed: boolean; isMe: boolean;
}) {
  const hasVoted = vote?.value != null;
  return (
    <div className="flex flex-col items-center gap-1.5 min-w-[60px]">
      <div className={`relative w-12 h-16 sm:w-14 sm:h-20 rounded-[var(--radius)] border-2 flex items-center justify-center font-bold text-sm sm:text-base transition-all duration-500
        ${participant.is_spectator
          ? "border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]"
          : revealed && hasVoted
          ? "border-[hsl(var(--success)/0.6)] bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]"
          : hasVoted
          ? "border-[hsl(var(--primary)/0.5)] bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]"
          : "border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]"
        }`}>
        {participant.is_spectator ? "👁" : revealed && hasVoted ? vote!.value : hasVoted ? (
          <svg width="14" height="10" viewBox="0 0 14 10" fill="none">
            <path d="M1.5 5L5 8.5L12.5 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : "?"}
        {isMe && (
          <span className="absolute -top-2 -right-1 text-[9px] font-bold bg-[hsl(var(--primary))] text-white rounded-full px-1 leading-4">
            You
          </span>
        )}
      </div>
      <span className="text-[11px] text-[hsl(var(--muted-foreground))] text-center max-w-[68px] truncate">
        {participant.name}
      </span>
    </div>
  );
}

// ── Results panel ──────────────────────────────────────────────────────────────

function ResultsPanel({ votes, participants }: { votes: Vote[]; participants: Participant[] }) {
  const values = votes.filter((v) => v.value != null).map((v) => v.value!);
  const stats = getStats(values);
  const sorted = [...votes].filter((v) => v.value != null).sort((a, b) => {
    const na = Number(a.value), nb = Number(b.value);
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return (a.value || "").localeCompare(b.value || "");
  });

  return (
    <div className="rounded-[var(--radius)] border border-[hsl(var(--primary)/0.3)] p-5 animate-fade-in"
      style={{ background: "linear-gradient(135deg, hsl(228 76% 60% / 0.08), hsl(var(--card)))" }}>
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs text-[hsl(var(--primary))] uppercase tracking-wider font-semibold">Results</p>
        {stats?.isConsensus && (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[hsl(var(--success)/0.15)] text-[hsl(var(--success))] border border-[hsl(var(--success)/0.3)]">
            ✓ Consensus!
          </span>
        )}
      </div>

      {/* Vote cards */}
      <div className="flex flex-wrap gap-3 mb-5">
        {sorted.map((v) => {
          const p = participants.find((pt) => pt.id === v.participant_id);
          return (
            <div key={v.id} className="flex flex-col items-center gap-1">
              <div className="w-12 h-16 sm:w-14 sm:h-20 rounded-[var(--radius)] border-2 border-[hsl(var(--primary)/0.5)] flex items-center justify-center font-bold text-lg text-[hsl(var(--primary))]"
                style={{ background: "hsl(var(--primary) / 0.08)" }}>
                {v.value}
              </div>
              <span className="text-[11px] text-[hsl(var(--muted-foreground))] max-w-[56px] truncate text-center">{p?.name}</span>
            </div>
          );
        })}
      </div>

      {/* Stats */}
      {stats && (
        <div className="border-t border-[hsl(var(--primary)/0.2)] pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Stat label="Average" value={stats.avg % 1 === 0 ? String(stats.avg) : stats.avg.toFixed(1)} highlight />
          <Stat label="Mode" value={stats.mode.join(", ")} />
          <Stat label="Range" value={stats.range === 0 ? "0" : `${stats.min} – ${stats.max}`} />
          <Stat label="Votes" value={String(values.length)} />
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="text-center">
      <p className="text-xs text-[hsl(var(--muted-foreground))] mb-0.5">{label}</p>
      <p className={`font-bold text-lg ${highlight ? "text-gradient" : "text-[hsl(var(--foreground))]"}`}>{value}</p>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function RoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomId = params.roomId as string;
  const { toasts, show: showToast } = useToast();

  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [myParticipantId, setMyParticipantId] = useState<string | null>(null);
  const [myVote, setMyVote] = useState<string | null>(null);
  const [storyInput, setStoryInput] = useState("");
  const [copyMsg, setCopyMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [autoReveal, setAutoReveal] = useState(false);
  const storyInputRef = useRef<HTMLInputElement>(null);
  const prevParticipantCount = useRef(0);
  const prevVoteCount = useRef(0);

  const isFacilitator = !!(myParticipantId && room && room.facilitator_id === myParticipantId);
  const myParticipant = participants.find((p) => p.id === myParticipantId);
  const revealed = room?.status === "revealed";
  const voters = participants.filter((p) => !p.is_spectator);
  const voteCount = votes.filter((v) => voters.some((p) => p.id === v.participant_id) && v.value != null).length;
  const allVoted = voters.length > 0 && voteCount === voters.length;

  const loadData = useCallback(async () => {
    const [roomRes, participantsRes, votesRes] = await Promise.all([
      supabase.from("rooms").select("*").eq("id", roomId).single(),
      supabase.from("participants").select("*").eq("room_id", roomId),
      supabase.from("votes").select("*").eq("room_id", roomId).eq("story_index", 0),
    ]);
    if (roomRes.data) setRoom(roomRes.data);
    if (participantsRes.data) {
      setParticipants(participantsRes.data);
      prevParticipantCount.current = participantsRes.data.length;
    }
    if (votesRes.data) {
      setVotes(votesRes.data);
      const myId = sessionStorage.getItem(`participant_${roomId}`);
      const mine = votesRes.data.find((v: Vote) => v.participant_id === myId);
      setMyVote(mine?.value ?? null);
    }
  }, [roomId]);

  // Heartbeat — update last_seen every 30s
  useEffect(() => {
    if (!myParticipantId) return;
    const interval = setInterval(() => {
      supabase.from("participants").update({ last_seen: new Date().toISOString() }).eq("id", myParticipantId);
    }, 30000);
    return () => clearInterval(interval);
  }, [myParticipantId]);

  // Auto-reveal when all voted
  useEffect(() => {
    if (autoReveal && allVoted && !revealed && isFacilitator && voters.length > 0) {
      handleReveal();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allVoted, autoReveal, revealed, isFacilitator]);

  useEffect(() => {
    const pid = sessionStorage.getItem(`participant_${roomId}`);
    if (!pid) {
      router.push(`/?join=${roomId}`);
      return;
    }
    setMyParticipantId(pid);
    loadData().then(() => setLoading(false));

    const channel = supabase
      .channel(`room:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, (payload) => {
        setRoom(payload.new as Room);
        if ((payload.new as Room).status === "revealed") showToast("Votes revealed!", "success");
        if ((payload.new as Room).status === "voting" && (payload.old as Room)?.status === "revealed") {
          setMyVote(null);
          setVotes([]);
          showToast("New round started");
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "participants", filter: `room_id=eq.${roomId}` }, () => {
        supabase.from("participants").select("*").eq("room_id", roomId).then(({ data }) => {
          if (!data) return;
          const prev = prevParticipantCount.current;
          if (data.length > prev) {
            const newP = data[data.length - 1];
            showToast(`${newP.name} joined`);
          }
          prevParticipantCount.current = data.length;
          setParticipants(data);
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "votes", filter: `room_id=eq.${roomId}` }, () => {
        supabase.from("votes").select("*").eq("room_id", roomId).eq("story_index", 0).then(({ data }) => {
          if (!data) return;
          const newCount = data.filter((v: Vote) => v.value != null).length;
          if (newCount > prevVoteCount.current) showToast("Someone voted");
          prevVoteCount.current = newCount;
          setVotes(data);
          const myId = sessionStorage.getItem(`participant_${roomId}`);
          const mine = data.find((v: Vote) => v.participant_id === myId);
          setMyVote(mine?.value ?? null);
        });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [roomId, router, loadData, showToast]);

  async function castVote(value: string) {
    if (!myParticipantId || revealed) return;
    const newVote = myVote === value ? null : value;
    setMyVote(newVote);
    await fetch(`/api/rooms/${roomId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId: myParticipantId, value: newVote, storyIndex: 0 }),
    });
  }

  async function handleReveal() {
    await fetch(`/api/rooms/${roomId}/reveal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facilitatorId: myParticipantId }),
    });
  }

  async function handleReset() {
    setMyVote(null);
    setVotes([]);
    await fetch(`/api/rooms/${roomId}/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facilitatorId: myParticipantId, storyIndex: 0 }),
    });
  }

  async function handleSetStory(e: React.FormEvent) {
    e.preventDefault();
    if (!storyInput.trim()) return;
    setMyVote(null);
    setVotes([]);
    await fetch(`/api/rooms/${roomId}/story`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facilitatorId: myParticipantId, story: storyInput.trim() }),
    });
    setStoryInput("");
    showToast("Story set!", "success");
  }

  function copyRoomLink() {
    navigator.clipboard.writeText(`${window.location.origin}/room/${roomId}`);
    setCopyMsg("Copied!");
    setTimeout(() => setCopyMsg(""), 2000);
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl animate-float"
            style={{ background: "var(--gradient-hero)" }}>🃏</div>
          <p className="text-[hsl(var(--muted-foreground))] animate-pulse-soft">Loading room…</p>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4">
        <p className="text-[hsl(var(--muted-foreground))]">Room not found</p>
        <button onClick={() => router.push("/")} className="text-[hsl(var(--primary))] hover:underline text-sm">← Back to home</button>
      </div>
    );
  }

  const deck = DECKS[room.deck] || DECKS.fibonacci;

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <ToastContainer toasts={toasts} />

      {/* Header */}
      <header className="glass border-b border-[hsl(var(--border))] sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-lg"
              style={{ background: "var(--gradient-primary)" }}>🃏</div>
            <div className="min-w-0">
              <h1 className="font-bold text-[hsl(var(--foreground))] truncate leading-tight">{room.name}</h1>
              <p className="text-xs text-[hsl(var(--muted-foreground))]">
                {room.deck} · {participants.length} participant{participants.length !== 1 ? "s" : ""}
                {isFacilitator && <span className="ml-1 text-[hsl(var(--primary))]">· You are facilitator</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <code className="text-xs text-[hsl(var(--muted-foreground))] hidden sm:block bg-[hsl(var(--muted))] px-2 py-1 rounded-md">{roomId}</code>
            <button onClick={copyRoomLink}
              className="px-3 py-1.5 text-xs bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] text-[hsl(var(--secondary-foreground))] rounded-lg border border-[hsl(var(--border))] transition-colors">
              {copyMsg || "Copy Link"}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-5xl mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* Current Story */}
        <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 animate-fade-in">
          {room.current_story ? (
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-1 font-medium">Estimating</p>
                <p className="text-[hsl(var(--foreground))] font-semibold text-lg leading-snug">{room.current_story}</p>
              </div>
              {isFacilitator && (
                <button onClick={() => { setStoryInput(room.current_story || ""); storyInputRef.current?.focus(); }}
                  className="text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] shrink-0 transition-colors border border-[hsl(var(--border))] px-2 py-1 rounded-md">
                  Edit
                </button>
              )}
            </div>
          ) : (
            <p className="text-[hsl(var(--muted-foreground))] text-sm italic">
              {isFacilitator ? "Set a story below to start voting" : "Waiting for the facilitator to set a story…"}
            </p>
          )}
        </div>

        {/* Facilitator controls */}
        {isFacilitator && (
          <div className="flex flex-col gap-3 animate-slide-in">
            <form onSubmit={handleSetStory} className="flex gap-2">
              <input ref={storyInputRef} type="text" value={storyInput} onChange={(e) => setStoryInput(e.target.value)}
                placeholder="Story title, e.g. 'As a user I want to login via SSO'"
                className="flex-1 px-4 py-2.5 bg-[hsl(var(--muted))] border border-[hsl(var(--input))] rounded-[var(--radius)] text-[hsl(var(--foreground))] placeholder-[hsl(var(--muted-foreground))] text-sm outline-none focus:border-[hsl(var(--ring))] focus:ring-1 focus:ring-[hsl(var(--ring)/0.3)] transition-all" />
              <button type="submit"
                className="px-4 py-2.5 bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] border border-[hsl(var(--border))] text-[hsl(var(--secondary-foreground))] text-sm rounded-[var(--radius)] transition-colors whitespace-nowrap font-medium">
                Set Story
              </button>
            </form>

            {/* Auto-reveal toggle */}
            <label className="flex items-center gap-2 cursor-pointer self-start">
              <div onClick={() => setAutoReveal((v) => !v)}
                className={`w-8 h-4 rounded-full transition-colors relative ${autoReveal ? "bg-[hsl(var(--primary))]" : "bg-[hsl(var(--border))]"}`}>
                <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${autoReveal ? "translate-x-4" : "translate-x-0.5"}`} />
              </div>
              <span className="text-xs text-[hsl(var(--muted-foreground))]">Auto-reveal when all voted</span>
            </label>
          </div>
        )}

        {/* Participants */}
        <Section title="Participants" badge={`${voteCount} / ${voters.length} voted`}>
          <div className="flex flex-wrap gap-3 pt-1">
            {participants.map((p) => (
              <ParticipantCard key={p.id} participant={p}
                vote={votes.find((v) => v.participant_id === p.id)}
                revealed={revealed ?? false}
                isMe={p.id === myParticipantId} />
            ))}
            {participants.length === 0 && (
              <p className="text-sm text-[hsl(var(--muted-foreground))] italic">No participants yet</p>
            )}
          </div>
        </Section>

        {/* Progress bar */}
        {!revealed && voters.length > 0 && (
          <div className="h-1 rounded-full bg-[hsl(var(--border))] overflow-hidden -mt-2">
            <div className="h-full rounded-full transition-all duration-500"
              style={{ width: `${(voteCount / voters.length) * 100}%`, background: allVoted ? "hsl(var(--success))" : "var(--gradient-primary)" }} />
          </div>
        )}

        {/* Results */}
        {revealed && <ResultsPanel votes={votes} participants={participants} />}

        {/* Voting cards */}
        {!myParticipant?.is_spectator && (
          <Section title="Your Vote" badge={myVote ? `Selected: ${myVote}` : undefined} badgeHighlight>
            <div className="flex flex-wrap gap-2 sm:gap-3 pt-1">
              {deck.map((val) => (
                <VoteCard key={val} value={val} selected={myVote === val}
                  disabled={revealed ?? false}
                  onClick={() => castVote(val)} />
              ))}
            </div>
            {revealed && (
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-3">
                Votes revealed — facilitator can start a new round.
              </p>
            )}
          </Section>
        )}

        {myParticipant?.is_spectator && (
          <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-4 py-3 text-sm text-[hsl(var(--muted-foreground))] text-center">
            👁 You are in spectator mode — observing only
          </div>
        )}

        {/* Facilitator action button */}
        {isFacilitator && (
          <div className="flex gap-3 pb-4">
            {!revealed ? (
              <button onClick={handleReveal} disabled={voteCount === 0}
                className={`flex-1 py-3 font-semibold rounded-[var(--radius)] transition-all text-white ${
                  voteCount === 0 ? "opacity-40 cursor-not-allowed" : ""}`}
                style={{
                  background: voteCount === 0
                    ? "hsl(var(--muted))"
                    : allVoted
                    ? "linear-gradient(135deg, hsl(142,71%,45%), hsl(142,71%,35%))"
                    : "var(--gradient-primary)",
                  color: voteCount === 0 ? "hsl(var(--muted-foreground))" : "white",
                }}>
                {allVoted ? "🎉 Reveal Votes" : voteCount > 0 ? `Reveal (${voteCount}/${voters.length})` : "Waiting for votes…"}
              </button>
            ) : (
              <button onClick={handleReset}
                className="flex-1 py-3 bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] border border-[hsl(var(--border))] text-[hsl(var(--secondary-foreground))] font-semibold rounded-[var(--radius)] transition-colors">
                🔄 New Round
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, badge, badgeHighlight, children }: {
  title: string; badge?: string; badgeHighlight?: boolean; children: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider">{title}</h2>
        {badge && (
          <span className={`text-xs font-medium ${badgeHighlight ? "text-[hsl(var(--primary))]" : "text-[hsl(var(--muted-foreground))]"}`}>
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
