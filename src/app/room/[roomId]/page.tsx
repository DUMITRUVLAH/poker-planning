"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { createSupabase, DECKS, type Room, type Participant, type Vote } from "@/lib/supabase";

const supabase = createSupabase();

function getConsensus(values: string[]): string | null {
  const nums = values.filter((v) => !isNaN(Number(v))).map(Number);
  if (nums.length === 0) return null;
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  return avg.toFixed(1);
}

function VoteCard({
  value,
  selected,
  onClick,
}: {
  value: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        relative w-14 h-20 rounded-xl border-2 font-bold text-lg transition-all duration-150 select-none
        ${selected
          ? "border-violet-400 bg-violet-600 text-white shadow-lg shadow-violet-500/30 scale-110 -translate-y-1"
          : "border-slate-600 bg-slate-800 text-slate-300 hover:border-violet-500/60 hover:bg-slate-700 hover:scale-105"
        }
      `}
    >
      {value}
    </button>
  );
}

function ParticipantCard({
  participant,
  vote,
  revealed,
}: {
  participant: Participant;
  vote: Vote | undefined;
  revealed: boolean;
}) {
  const hasVoted = vote?.value !== undefined && vote?.value !== null;

  return (
    <div className="flex flex-col items-center gap-2 min-w-[72px]">
      <div
        className={`
          w-14 h-20 rounded-xl border-2 flex items-center justify-center font-bold text-lg transition-all duration-500
          ${participant.is_spectator
            ? "border-slate-700 bg-slate-800/30 text-slate-600"
            : revealed && hasVoted
            ? "border-green-500/60 bg-green-500/10 text-green-400"
            : hasVoted && !revealed
            ? "border-violet-500/60 bg-violet-500/10 text-violet-400"
            : "border-slate-700 bg-slate-800/50 text-slate-600"
          }
        `}
      >
        {participant.is_spectator ? (
          "👁️"
        ) : revealed && hasVoted ? (
          vote!.value
        ) : hasVoted ? (
          "✓"
        ) : (
          "?"
        )}
      </div>
      <span className="text-xs text-slate-400 text-center max-w-[80px] truncate">
        {participant.name}
      </span>
    </div>
  );
}

export default function RoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomId = params.roomId as string;

  const [room, setRoom] = useState<Room | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [myParticipantId, setMyParticipantId] = useState<string | null>(null);
  const [myVote, setMyVote] = useState<string | null>(null);
  const [storyInput, setStoryInput] = useState("");
  const [copyMsg, setCopyMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [storyIndex] = useState(0);

  const isFacilitator =
    myParticipantId !== null &&
    room !== null &&
    room.facilitator_id === myParticipantId;

  const myParticipant = participants.find((p) => p.id === myParticipantId);

  const loadData = useCallback(async () => {
    const [roomRes, participantsRes, votesRes] = await Promise.all([
      supabase.from("rooms").select("*").eq("id", roomId).single(),
      supabase.from("participants").select("*").eq("room_id", roomId),
      supabase.from("votes").select("*").eq("room_id", roomId).eq("story_index", storyIndex),
    ]);
    if (roomRes.data) setRoom(roomRes.data);
    if (participantsRes.data) setParticipants(participantsRes.data);
    if (votesRes.data) {
      setVotes(votesRes.data);
      const myId = sessionStorage.getItem(`participant_${roomId}`);
      const mine = votesRes.data.find((v: Vote) => v.participant_id === myId);
      if (mine) setMyVote(mine.value);
    }
  }, [roomId, storyIndex]);

  useEffect(() => {
    const pid = sessionStorage.getItem(`participant_${roomId}`);
    if (!pid) {
      router.push(`/?join=${roomId}`);
      return;
    }
    setMyParticipantId(pid);

    loadData().then(() => setLoading(false));

    // Realtime subscriptions
    const channel = supabase
      .channel(`room:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` }, (payload) => {
        setRoom(payload.new as Room);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "participants", filter: `room_id=eq.${roomId}` }, () => {
        supabase.from("participants").select("*").eq("room_id", roomId).then(({ data }) => {
          if (data) setParticipants(data);
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "votes", filter: `room_id=eq.${roomId}` }, () => {
        supabase.from("votes").select("*").eq("room_id", roomId).eq("story_index", storyIndex).then(({ data }) => {
          if (data) {
            setVotes(data);
            const myId = sessionStorage.getItem(`participant_${roomId}`);
            const mine = data.find((v: Vote) => v.participant_id === myId);
            setMyVote(mine?.value ?? null);
          }
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, router, loadData, storyIndex]);

  async function castVote(value: string) {
    if (!myParticipantId || room?.status === "revealed") return;
    const newVote = myVote === value ? null : value;
    setMyVote(newVote);
    await fetch(`/api/rooms/${roomId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ participantId: myParticipantId, value: newVote, storyIndex }),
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
    await fetch(`/api/rooms/${roomId}/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facilitatorId: myParticipantId, storyIndex }),
    });
  }

  async function handleSetStory(e: React.FormEvent) {
    e.preventDefault();
    if (!storyInput.trim()) return;
    await fetch(`/api/rooms/${roomId}/story`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ facilitatorId: myParticipantId, story: storyInput.trim() }),
    });
    setStoryInput("");
  }

  function copyRoomLink() {
    navigator.clipboard.writeText(`${window.location.origin}/room/${roomId}`);
    setCopyMsg("Copied!");
    setTimeout(() => setCopyMsg(""), 2000);
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-slate-400 text-lg animate-pulse">Loading room...</div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4">
        <div className="text-slate-400 text-lg">Room not found</div>
        <button onClick={() => router.push("/")} className="text-violet-400 hover:text-violet-300">
          ← Back to home
        </button>
      </div>
    );
  }

  const deck = DECKS[room.deck] || DECKS.fibonacci;
  const revealed = room.status === "revealed";
  const voters = participants.filter((p) => !p.is_spectator);
  const voteCount = votes.filter((v) => voters.some((p) => p.id === v.participant_id) && v.value !== null).length;
  const allVoted = voters.length > 0 && voteCount === voters.length;
  const revealedValues = revealed
    ? votes.filter((v) => v.value !== null).map((v) => v.value!)
    : [];
  const consensus = getConsensus(revealedValues);

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      {/* Header */}
      <header className="border-b border-slate-700/50 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-2xl">🃏</span>
            <div className="min-w-0">
              <h1 className="font-bold text-white truncate">{room.name}</h1>
              <p className="text-xs text-slate-500">
                {room.deck} deck · {participants.length} participants
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-slate-500 font-mono hidden sm:block">{roomId}</span>
            <button
              onClick={copyRoomLink}
              className="px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg transition-colors"
            >
              {copyMsg || "Copy Link"}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-5xl mx-auto w-full px-4 py-6 flex flex-col gap-6">
        {/* Current Story */}
        <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-4">
          {room.current_story ? (
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Estimating</p>
                <p className="text-white font-medium text-lg">{room.current_story}</p>
              </div>
              {isFacilitator && (
                <button
                  onClick={() => setStoryInput(room.current_story || "")}
                  className="text-xs text-slate-500 hover:text-slate-300 shrink-0"
                >
                  Edit
                </button>
              )}
            </div>
          ) : (
            <p className="text-slate-500 text-sm italic">
              {isFacilitator ? "Set a story below to start voting" : "Waiting for the facilitator to set a story..."}
            </p>
          )}
        </div>

        {/* Facilitator story input */}
        {isFacilitator && (
          <form onSubmit={handleSetStory} className="flex gap-2">
            <input
              type="text"
              value={storyInput}
              onChange={(e) => setStoryInput(e.target.value)}
              placeholder="Enter story title (e.g. 'As a user I want to login')"
              className="flex-1 px-4 py-2.5 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 text-sm focus:outline-none focus:border-violet-500"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded-lg transition-colors whitespace-nowrap"
            >
              Set Story
            </button>
          </form>
        )}

        {/* Participants board */}
        <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider">
              Participants
            </h2>
            <span className="text-sm text-slate-500">
              {voteCount} / {voters.length} voted
            </span>
          </div>
          <div className="flex flex-wrap gap-4">
            {participants.map((p) => (
              <ParticipantCard
                key={p.id}
                participant={p}
                vote={votes.find((v) => v.participant_id === p.id)}
                revealed={revealed}
              />
            ))}
          </div>
        </div>

        {/* Reveal results */}
        {revealed && (
          <div className="bg-gradient-to-br from-violet-900/40 to-slate-800/60 rounded-xl border border-violet-500/30 p-5">
            <h2 className="text-sm font-medium text-violet-300 uppercase tracking-wider mb-4">Results</h2>
            <div className="flex flex-wrap gap-3 mb-4">
              {votes
                .filter((v) => v.value !== null)
                .sort((a, b) => {
                  const na = Number(a.value);
                  const nb = Number(b.value);
                  if (!isNaN(na) && !isNaN(nb)) return na - nb;
                  return (a.value || "").localeCompare(b.value || "");
                })
                .map((v) => {
                  const p = participants.find((pt) => pt.id === v.participant_id);
                  return (
                    <div key={v.id} className="flex flex-col items-center gap-1">
                      <div className="w-14 h-20 rounded-xl border-2 border-violet-400/60 bg-violet-500/10 flex items-center justify-center font-bold text-xl text-violet-300">
                        {v.value}
                      </div>
                      <span className="text-xs text-slate-400 max-w-[64px] truncate text-center">
                        {p?.name}
                      </span>
                    </div>
                  );
                })}
            </div>
            {consensus && (
              <div className="flex items-center gap-3 pt-3 border-t border-violet-500/20">
                <span className="text-slate-400 text-sm">Average:</span>
                <span className="text-2xl font-bold text-violet-300">{consensus}</span>
                {revealedValues.length > 0 && (
                  <span className="text-slate-500 text-sm ml-auto">
                    Range: {Math.min(...revealedValues.filter((v) => !isNaN(Number(v))).map(Number))} →{" "}
                    {Math.max(...revealedValues.filter((v) => !isNaN(Number(v))).map(Number))}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Voting cards */}
        {!myParticipant?.is_spectator && (
          <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-5">
            <h2 className="text-sm font-medium text-slate-400 uppercase tracking-wider mb-4">
              Your Vote{" "}
              {myVote && (
                <span className="text-violet-400 normal-case font-normal">
                  — selected: {myVote}
                </span>
              )}
            </h2>
            <div className="flex flex-wrap gap-3">
              {deck.map((val) => (
                <VoteCard
                  key={val}
                  value={val}
                  selected={myVote === val}
                  onClick={() => castVote(val)}
                />
              ))}
            </div>
            {revealed && (
              <p className="text-xs text-slate-500 mt-3">
                Votes are revealed. Facilitator can reset for another round.
              </p>
            )}
          </div>
        )}

        {/* Facilitator controls */}
        {isFacilitator && (
          <div className="flex gap-3 pb-4">
            {!revealed ? (
              <button
                onClick={handleReveal}
                disabled={voteCount === 0}
                className={`flex-1 py-3 font-semibold rounded-xl transition-all ${
                  allVoted
                    ? "bg-green-500 hover:bg-green-400 text-white shadow-lg shadow-green-500/30"
                    : voteCount > 0
                    ? "bg-amber-500 hover:bg-amber-400 text-white"
                    : "bg-slate-700 text-slate-500 cursor-not-allowed"
                }`}
              >
                {allVoted ? "🎉 Reveal Votes" : voteCount > 0 ? `Reveal (${voteCount}/${voters.length})` : "Waiting for votes..."}
              </button>
            ) : (
              <button
                onClick={handleReset}
                className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-xl transition-colors"
              >
                🔄 New Round
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
