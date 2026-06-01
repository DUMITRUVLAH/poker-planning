"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { createSupabase, DECKS, type Room, type Participant, type Vote } from "@/lib/supabase";

const supabase = createSupabase();
const OFFLINE_THRESHOLD_MS = 90_000; // 90s without heartbeat = zombie

// ── Helpers ────────────────────────────────────────────────────────────────────

function getStats(values: string[]) {
  const nums = values.filter((v) => v !== "" && !isNaN(Number(v))).map(Number);
  if (nums.length === 0) return null;
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  const sorted = [...nums].sort((a, b) => a - b);
  const freq: Record<number, number> = {};
  nums.forEach((n) => { freq[n] = (freq[n] || 0) + 1; });
  const maxFreq = Math.max(...Object.values(freq));
  const mode = Object.keys(freq).filter((k) => freq[Number(k)] === maxFreq).map(Number);
  return {
    avg,
    sorted,
    mode,
    isConsensus: new Set(nums).size === 1,
    range: sorted[sorted.length - 1] - sorted[0],
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

function isOnline(p: Participant) {
  if (!p.last_seen) return true;
  return Date.now() - new Date(p.last_seen).getTime() < OFFLINE_THRESHOLD_MS;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

// ── Toast ──────────────────────────────────────────────────────────────────────

type ToastType = "info" | "success" | "warning";

function useToast() {
  const [toasts, setToasts] = useState<{ id: number; msg: string; type: ToastType }[]>([]);
  const counter = useRef(0);
  const show = useCallback((msg: string, type: ToastType = "info") => {
    const id = ++counter.current;
    setToasts((prev) => [...prev.slice(-3), { id, msg, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);
  return { toasts, show };
}

function ToastContainer({ toasts }: { toasts: { id: number; msg: string; type: ToastType }[] }) {
  const colors: Record<ToastType, string> = {
    success: "bg-[hsl(var(--success))] text-white border-transparent",
    warning: "bg-[hsl(var(--warning))] text-white border-transparent",
    info: "bg-[hsl(var(--card))] text-[hsl(var(--foreground))] border-[hsl(var(--border))]",
  };
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none max-w-xs">
      {toasts.map((t) => (
        <div key={t.id} className={`px-4 py-2.5 rounded-[var(--radius)] text-sm font-medium shadow-lg border animate-slide-in ${colors[t.type]}`}>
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
      aria-pressed={selected}
      aria-label={`Vote ${value}`}
      className={`relative w-11 h-16 sm:w-14 sm:h-20 rounded-[var(--radius)] border-2 font-bold text-sm sm:text-base transition-all duration-150 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] focus-visible:ring-offset-2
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

function ParticipantCard({ participant, vote, revealed, isMe, online }: {
  participant: Participant; vote: Vote | undefined; revealed: boolean; isMe: boolean; online: boolean;
}) {
  const hasVoted = vote?.value != null;
  return (
    <div className="flex flex-col items-center gap-1.5 min-w-[60px]">
      <div
        aria-label={`${participant.name}${hasVoted ? " voted" : " not voted"}${!online ? " offline" : ""}`}
        className={`relative w-11 h-16 sm:w-14 sm:h-20 rounded-[var(--radius)] border-2 flex items-center justify-center font-bold text-xs sm:text-sm transition-all duration-500
          ${!online ? "opacity-40" : ""}
          ${participant.is_spectator
            ? "border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]"
            : revealed && hasVoted
            ? "border-[hsl(var(--success)/0.6)] bg-[hsl(var(--success)/0.1)] text-[hsl(var(--success))]"
            : hasVoted
            ? "border-[hsl(var(--primary)/0.5)] bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))]"
            : "border-[hsl(var(--border))] bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]"
          }`}
      >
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
        {!online && (
          <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 text-[8px] bg-[hsl(var(--muted-foreground))] text-white rounded px-1 leading-3">
            away
          </span>
        )}
      </div>
      <span className="text-[11px] text-[hsl(var(--muted-foreground))] text-center max-w-[68px] truncate">
        {participant.name}
      </span>
    </div>
  );
}

// ── Results ────────────────────────────────────────────────────────────────────

function ResultsPanel({ votes, participants, onExport }: {
  votes: Vote[]; participants: Participant[]; onExport: () => void;
}) {
  const values = votes.filter((v) => v.value != null).map((v) => v.value!);
  const stats = getStats(values);
  const sorted = [...votes]
    .filter((v) => v.value != null)
    .sort((a, b) => {
      const na = Number(a.value), nb = Number(b.value);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      return (a.value || "").localeCompare(b.value || "");
    });

  return (
    <div className="rounded-[var(--radius)] border border-[hsl(var(--primary)/0.3)] p-5 animate-fade-in"
      style={{ background: "linear-gradient(135deg, hsl(228 76% 60% / 0.08), hsl(var(--card)))" }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <p className="text-xs text-[hsl(var(--primary))] uppercase tracking-wider font-semibold">Results</p>
          {stats?.isConsensus && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[hsl(var(--success)/0.15)] text-[hsl(var(--success))] border border-[hsl(var(--success)/0.3)]">
              ✓ Consensus
            </span>
          )}
          {stats && !stats.isConsensus && stats.range > 5 && (
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[hsl(var(--warning)/0.15)] text-[hsl(var(--warning))] border border-[hsl(var(--warning)/0.3)]">
              ⚠ High variance
            </span>
          )}
        </div>
        <button onClick={onExport}
          className="text-xs px-3 py-1.5 rounded-lg border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors">
          Export CSV
        </button>
      </div>

      <div className="flex flex-wrap gap-2 sm:gap-3 mb-5">
        {sorted.map((v) => {
          const p = participants.find((pt) => pt.id === v.participant_id);
          return (
            <div key={v.id} className="flex flex-col items-center gap-1">
              <div className="w-11 h-16 sm:w-14 sm:h-20 rounded-[var(--radius)] border-2 border-[hsl(var(--primary)/0.5)] flex items-center justify-center font-bold text-base sm:text-lg text-[hsl(var(--primary))]"
                style={{ background: "hsl(var(--primary) / 0.08)" }}>
                {v.value}
              </div>
              <span className="text-[11px] text-[hsl(var(--muted-foreground))] max-w-[56px] truncate text-center">{p?.name}</span>
            </div>
          );
        })}
      </div>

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

// ── Story Queue ────────────────────────────────────────────────────────────────

type StoryItem = { id: string; title: string; estimate: string | null };

function StoryQueue({ stories, currentIndex, onSelect, isFacilitator }: {
  stories: StoryItem[]; currentIndex: number; onSelect: (i: number) => void; isFacilitator: boolean;
}) {
  if (stories.length === 0) return null;
  return (
    <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4">
      <p className="text-xs font-semibold text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-3">
        Story Queue ({stories.length})
      </p>
      <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
        {stories.map((s, i) => (
          <button key={s.id} onClick={() => isFacilitator && onSelect(i)}
            className={`flex items-center justify-between px-3 py-2 rounded-lg text-left text-sm transition-colors ${
              i === currentIndex
                ? "bg-[hsl(var(--primary)/0.12)] border border-[hsl(var(--primary)/0.3)] text-[hsl(var(--foreground))]"
                : "hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]"
            } ${!isFacilitator ? "cursor-default" : ""}`}>
            <span className="truncate flex-1">{i + 1}. {s.title}</span>
            {s.estimate && (
              <span className="ml-2 shrink-0 text-xs font-bold px-1.5 py-0.5 rounded bg-[hsl(var(--success)/0.15)] text-[hsl(var(--success))]">
                {s.estimate}
              </span>
            )}
            {i === currentIndex && !s.estimate && (
              <span className="ml-2 shrink-0 text-xs font-medium px-1.5 py-0.5 rounded bg-[hsl(var(--primary)/0.15)] text-[hsl(var(--primary))]">
                active
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Timer ─────────────────────────────────────────────────────────────────────

function RoundTimer({ seconds, running, onToggle, onReset, isFacilitator }: {
  seconds: number; running: boolean; onToggle: () => void; onReset: () => void; isFacilitator: boolean;
}) {
  const urgent = seconds > 0 && seconds <= 30;
  return (
    <div className={`flex items-center gap-3 px-3 py-2 rounded-[var(--radius)] border transition-colors ${
      urgent ? "border-[hsl(var(--warning)/0.5)] bg-[hsl(var(--warning)/0.08)]" : "border-[hsl(var(--border))] bg-[hsl(var(--muted))]"
    }`}>
      <span className={`font-mono font-bold text-lg tabular-nums ${urgent ? "text-[hsl(var(--warning))]" : "text-[hsl(var(--foreground))]"}`}>
        {formatTime(seconds)}
      </span>
      {isFacilitator && (
        <div className="flex gap-1">
          <button onClick={onToggle} aria-label={running ? "Pause timer" : "Start timer"}
            className="text-xs px-2 py-1 rounded border border-[hsl(var(--border))] hover:bg-[hsl(var(--secondary))] transition-colors text-[hsl(var(--foreground))]">
            {running ? "⏸" : "▶"}
          </button>
          <button onClick={onReset} aria-label="Reset timer"
            className="text-xs px-2 py-1 rounded border border-[hsl(var(--border))] hover:bg-[hsl(var(--secondary))] transition-colors text-[hsl(var(--muted-foreground))]">
            ↺
          </button>
        </div>
      )}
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
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const storyInputRef = useRef<HTMLInputElement>(null);
  const prevVoteCount = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isFacilitator = !!(myParticipantId && room && room.facilitator_id === myParticipantId);
  const myParticipant = participants.find((p) => p.id === myParticipantId);
  const revealed = room?.status === "revealed";
  const onlineVoters = participants.filter((p) => !p.is_spectator && isOnline(p));
  const voteCount = votes.filter((v) => onlineVoters.some((p) => p.id === v.participant_id) && v.value != null).length;
  const allVoted = onlineVoters.length > 0 && voteCount === onlineVoters.length;

  // Timer
  useEffect(() => {
    if (timerRunning) {
      timerRef.current = setInterval(() => {
        setTimerSeconds((s) => {
          if (s <= 1) {
            setTimerRunning(false);
            showToast("Time's up!", "warning");
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [timerRunning, showToast]);

  // Auto-reveal
  useEffect(() => {
    if (autoReveal && allVoted && !revealed && isFacilitator && onlineVoters.length > 0) {
      handleReveal();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allVoted, autoReveal, revealed, isFacilitator]);

  const loadData = useCallback(async () => {
    const [roomRes, participantsRes, votesRes, storiesRes] = await Promise.all([
      supabase.from("rooms").select("*").eq("id", roomId).single(),
      supabase.from("participants").select("*").eq("room_id", roomId),
      supabase.from("votes").select("*").eq("room_id", roomId).eq("story_index", currentStoryIndex),
      supabase.from("stories").select("*").eq("room_id", roomId).order("index"),
    ]);
    if (roomRes.data) setRoom(roomRes.data);
    if (participantsRes.data) setParticipants(participantsRes.data);
    if (votesRes.data) {
      setVotes(votesRes.data);
      const myId = localStorage.getItem(`participant_${roomId}`);
      const mine = votesRes.data.find((v: Vote) => v.participant_id === myId);
      setMyVote(mine?.value ?? null);
    }
    if (storiesRes.data) {
      setStories(storiesRes.data.map((s) => ({ id: s.id, title: s.title, estimate: s.final_estimate })));
    }
  }, [roomId, currentStoryIndex]);

  // Heartbeat
  useEffect(() => {
    if (!myParticipantId) return;
    const interval = setInterval(() => {
      supabase.from("participants").update({ last_seen: new Date().toISOString() }).eq("id", myParticipantId);
    }, 30_000);
    return () => clearInterval(interval);
  }, [myParticipantId]);

  // Refresh participants periodically to detect zombies
  useEffect(() => {
    const interval = setInterval(() => {
      supabase.from("participants").select("*").eq("room_id", roomId).then(({ data }) => {
        if (data) setParticipants(data);
      });
    }, 45_000);
    return () => clearInterval(interval);
  }, [roomId]);

  useEffect(() => {
    async function init() {
      const stored = localStorage.getItem(`participant_${roomId}`);
      if (stored) {
        // Verify identity is still valid
        const res = await fetch(`/api/rooms/${roomId}/rejoin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ participantId: stored }),
        });
        const data = await res.json();
        if (data.valid) {
          setMyParticipantId(stored);
          await loadData();
          setLoading(false);
          return;
        }
        // Identity expired — remove and ask to rejoin
        localStorage.removeItem(`participant_${roomId}`);
      }
      router.push(`/?join=${roomId}`);
    }
    init();
  }, [roomId, router, loadData]);

  useEffect(() => {
    if (!myParticipantId) return;
    const channel = supabase
      .channel(`room:${roomId}:${myParticipantId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, (payload) => {
        const updated = payload.new as Room;
        setRoom(updated);
        if (updated.status === "revealed") {
          showToast("Votes revealed!", "success");
          setTimerRunning(false);
        }
        if (updated.status === "voting" && (payload.old as Room)?.status === "revealed") {
          setMyVote(null);
          setVotes([]);
          prevVoteCount.current = 0;
          showToast("New round started");
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "participants", filter: `room_id=eq.${roomId}` }, (payload) => {
        const newP = payload.new as Participant;
        if (newP.id !== myParticipantId) showToast(`${newP.name} joined`);
        supabase.from("participants").select("*").eq("room_id", roomId).then(({ data }) => {
          if (data) setParticipants(data);
        });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "participants", filter: `room_id=eq.${roomId}` }, () => {
        supabase.from("participants").select("*").eq("room_id", roomId).then(({ data }) => {
          if (data) setParticipants(data);
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "votes", filter: `room_id=eq.${roomId}` }, () => {
        supabase.from("votes").select("*").eq("room_id", roomId).eq("story_index", currentStoryIndex).then(({ data }) => {
          if (!data) return;
          const newCount = data.filter((v: Vote) => v.value != null).length;
          // Only show "X voted" as a count change, not timing — preserves vote confidentiality
          if (newCount !== prevVoteCount.current) {
            prevVoteCount.current = newCount;
          }
          setVotes(data);
          const myId = localStorage.getItem(`participant_${roomId}`);
          const mine = data.find((v: Vote) => v.participant_id === myId);
          setMyVote(mine?.value ?? null);
        });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [roomId, myParticipantId, currentStoryIndex, showToast]);

  async function castVote(value: string) {
    if (!myParticipantId || revealed) return;
    const prev = myVote;
    const newVote = myVote === value ? null : value;
    setMyVote(newVote); // optimistic
    const res = await fetch(`/api/rooms/${roomId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId: myParticipantId, value: newVote, storyIndex: currentStoryIndex }),
    });
    if (!res.ok) {
      setMyVote(prev); // rollback on error
      showToast("Failed to submit vote", "warning");
    }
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
    prevVoteCount.current = 0;
    setTimerSeconds(300);
    setTimerRunning(false);
    await fetch(`/api/rooms/${roomId}/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facilitatorId: myParticipantId, storyIndex: currentStoryIndex }),
    });
  }

  async function handleSetStory(e: React.FormEvent) {
    e.preventDefault();
    if (!storyInput.trim()) return;
    const title = storyInput.trim();

    // Save to stories table
    const newIndex = stories.length;
    const { data: newStory } = await supabase.from("stories").insert({
      room_id: roomId,
      title,
      index: newIndex,
    }).select().single();

    if (newStory) {
      setStories((prev) => [...prev, { id: newStory.id, title, estimate: null }]);
    }

    setMyVote(null);
    setVotes([]);
    prevVoteCount.current = 0;
    setCurrentStoryIndex(newIndex);

    await fetch(`/api/rooms/${roomId}/story`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facilitatorId: myParticipantId, story: title }),
    });
    setStoryInput("");
    showToast("Story set!", "success");
  }

  async function handleSelectStory(index: number) {
    if (!isFacilitator) return;
    const story = stories[index];
    if (!story) return;
    setCurrentStoryIndex(index);
    setMyVote(null);
    setVotes([]);
    prevVoteCount.current = 0;

    await fetch(`/api/rooms/${roomId}/story`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facilitatorId: myParticipantId, story: story.title }),
    });
  }

  async function handleSaveEstimate(estimate: string) {
    if (!isFacilitator) return;
    const story = stories[currentStoryIndex];
    if (!story) return;

    await supabase.from("stories").update({ final_estimate: estimate }).eq("id", story.id);
    setStories((prev) => prev.map((s, i) => i === currentStoryIndex ? { ...s, estimate } : s));
    showToast(`Saved: ${estimate} points`, "success");
  }

  function handleExportCSV() {
    window.open(`/api/rooms/${roomId}/export`, "_blank");
  }

  function copyRoomLink() {
    navigator.clipboard.writeText(`${window.location.origin}/room/${roomId}`).catch(() => {});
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
  const offlineVoters = participants.filter((p) => !p.is_spectator && !isOnline(p));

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
                {isFacilitator && <span className="ml-1 text-[hsl(var(--primary))] font-medium">· Facilitator</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <RoundTimer
              seconds={timerSeconds}
              running={timerRunning}
              onToggle={() => setTimerRunning((v) => !v)}
              onReset={() => { setTimerSeconds(300); setTimerRunning(false); }}
              isFacilitator={isFacilitator}
            />
            <button onClick={copyRoomLink}
              className="px-3 py-1.5 text-xs bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] text-[hsl(var(--secondary-foreground))] rounded-lg border border-[hsl(var(--border))] transition-colors hidden sm:block">
              {copyMsg || "Copy Link"}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-5xl mx-auto w-full px-4 py-6 flex flex-col gap-5">

        {/* Offline warning */}
        {offlineVoters.length > 0 && (
          <div className="px-4 py-2.5 rounded-[var(--radius)] bg-[hsl(var(--warning)/0.1)] border border-[hsl(var(--warning)/0.3)] text-[hsl(var(--warning))] text-sm flex items-center gap-2">
            <span>⚠</span>
            <span>{offlineVoters.map((p) => p.name).join(", ")} {offlineVoters.length === 1 ? "appears" : "appear"} offline and {offlineVoters.length === 1 ? "won't" : "won't"} block voting</span>
          </div>
        )}

        {/* Current Story */}
        <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 animate-fade-in">
          {room.current_story ? (
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[hsl(var(--muted-foreground))] uppercase tracking-wider mb-1 font-medium">
                  Estimating {stories.length > 0 && <span className="text-[hsl(var(--primary))]">({currentStoryIndex + 1}/{stories.length})</span>}
                </p>
                <p className="text-[hsl(var(--foreground))] font-semibold text-lg leading-snug truncate">{room.current_story}</p>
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
              {isFacilitator ? "Add a story below to start voting" : "Waiting for the facilitator to set a story…"}
            </p>
          )}
        </div>

        {/* Facilitator controls */}
        {isFacilitator && (
          <div className="flex flex-col gap-3 animate-slide-in">
            <form onSubmit={handleSetStory} className="flex gap-2">
              <input ref={storyInputRef} type="text" value={storyInput} onChange={(e) => setStoryInput(e.target.value)}
                placeholder="Add story, e.g. 'As a user I want to login via SSO'"
                className="flex-1 px-4 py-2.5 bg-[hsl(var(--muted))] border border-[hsl(var(--input))] rounded-[var(--radius)] text-[hsl(var(--foreground))] placeholder-[hsl(var(--muted-foreground))] text-sm outline-none focus:border-[hsl(var(--ring))] focus:ring-1 focus:ring-[hsl(var(--ring)/0.3)] transition-all" />
              <button type="submit"
                className="px-4 py-2.5 bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] border border-[hsl(var(--border))] text-[hsl(var(--secondary-foreground))] text-sm rounded-[var(--radius)] transition-colors whitespace-nowrap font-medium">
                Add Story
              </button>
            </form>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoReveal}
                  onClick={() => setAutoReveal((v) => !v)}
                  className={`w-8 h-4 rounded-full transition-colors relative focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] ${autoReveal ? "bg-[hsl(var(--primary))]" : "bg-[hsl(var(--border))]"}`}>
                  <div className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform ${autoReveal ? "translate-x-4" : "translate-x-0.5"}`} />
                </button>
                <span className="text-xs text-[hsl(var(--muted-foreground))]">Auto-reveal when all voted</span>
              </label>
            </div>
          </div>
        )}

        {/* Story Queue */}
        {stories.length > 0 && (
          <StoryQueue stories={stories} currentIndex={currentStoryIndex} onSelect={handleSelectStory} isFacilitator={isFacilitator} />
        )}

        {/* Participants */}
        <Section title="Participants" badge={`${voteCount} / ${onlineVoters.length} voted`}>
          <div className="flex flex-wrap gap-3 pt-1">
            {participants.map((p) => (
              <ParticipantCard key={p.id} participant={p}
                vote={votes.find((v) => v.participant_id === p.id)}
                revealed={revealed ?? false}
                isMe={p.id === myParticipantId}
                online={isOnline(p)} />
            ))}
          </div>
        </Section>

        {/* Progress bar */}
        {!revealed && onlineVoters.length > 0 && (
          <div className="h-1.5 rounded-full bg-[hsl(var(--border))] overflow-hidden -mt-2">
            <div className="h-full rounded-full transition-all duration-700 ease-out"
              style={{
                width: `${(voteCount / onlineVoters.length) * 100}%`,
                background: allVoted ? "hsl(var(--success))" : "var(--gradient-primary)"
              }} />
          </div>
        )}

        {/* Results */}
        {revealed && (
          <>
            <ResultsPanel votes={votes} participants={participants} onExport={handleExportCSV} />
            {isFacilitator && (
              <div className="flex gap-2 flex-wrap">
                {(DECKS[room.deck] || DECKS.fibonacci).filter((v) => !isNaN(Number(v))).map((v) => (
                  <button key={v} onClick={() => handleSaveEstimate(v)}
                    className={`px-3 py-1.5 text-sm rounded-lg border transition-colors font-medium ${
                      stories[currentStoryIndex]?.estimate === v
                        ? "bg-[hsl(var(--success)/0.15)] border-[hsl(var(--success)/0.4)] text-[hsl(var(--success))]"
                        : "border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--muted))]"
                    }`}>
                    {v}
                  </button>
                ))}
                <span className="text-xs text-[hsl(var(--muted-foreground))] self-center ml-1">← Save final estimate</span>
              </div>
            )}
          </>
        )}

        {/* Voting cards */}
        {!myParticipant?.is_spectator && (
          <Section title="Your Vote" badge={myVote ? `Selected: ${myVote}` : undefined} badgeHighlight>
            <div className="flex flex-wrap gap-2 sm:gap-3 pt-1" role="group" aria-label="Vote cards">
              {deck.map((val) => (
                <VoteCard key={val} value={val} selected={myVote === val}
                  disabled={revealed ?? false}
                  onClick={() => castVote(val)} />
              ))}
            </div>
            {revealed && (
              <p className="text-xs text-[hsl(var(--muted-foreground))] mt-3">
                Votes revealed — facilitator can start a new round or save the estimate above.
              </p>
            )}
          </Section>
        )}

        {myParticipant?.is_spectator && (
          <div className="rounded-[var(--radius)] border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-4 py-3 text-sm text-[hsl(var(--muted-foreground))] text-center">
            👁 Spectator mode — observing only
          </div>
        )}

        {/* Facilitator action */}
        {isFacilitator && (
          <div className="flex gap-3 pb-4">
            {!revealed ? (
              <button onClick={handleReveal} disabled={voteCount === 0}
                className={`flex-1 py-3 font-semibold rounded-[var(--radius)] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] ${voteCount === 0 ? "opacity-40 cursor-not-allowed" : ""}`}
                style={{
                  background: voteCount === 0 ? "hsl(var(--muted))" : allVoted ? "linear-gradient(135deg, hsl(142,71%,45%), hsl(142,71%,35%))" : "var(--gradient-primary)",
                  color: voteCount === 0 ? "hsl(var(--muted-foreground))" : "white",
                }}>
                {allVoted ? "🎉 Reveal Votes" : voteCount > 0 ? `Reveal (${voteCount}/${onlineVoters.length})` : "Waiting for votes…"}
              </button>
            ) : (
              <button onClick={handleReset}
                className="flex-1 py-3 bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--muted))] border border-[hsl(var(--border))] text-[hsl(var(--secondary-foreground))] font-semibold rounded-[var(--radius)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]">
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
