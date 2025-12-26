import type { StatusResponse } from "./types";

export async function createGame(): Promise<StatusResponse> {
  const res = await fetch("/api/game/new", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error("Failed to create game");
  return res.json();
}

export async function joinGame(
  gameId: string,
  name: string
): Promise<StatusResponse> {
  const res = await fetch(`/api/game/${gameId}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error("Failed to join game");
  return res.json();
}

export async function startGame(
  gameId: string,
  target: number,
  totalRounds: number = 1
): Promise<StatusResponse> {
  const res = await fetch(`/api/game/${gameId}/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target, total_rounds: totalRounds }),
  });
  if (!res.ok) throw new Error("Failed to start game");
  return res.json();
}

export async function nextRound(gameId: string): Promise<StatusResponse> {
  const res = await fetch(`/api/game/${gameId}/next-round`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error("Failed to advance round");
  return res.json();
}

export async function submitGuess(
  gameId: string,
  player: string,
  color: string
): Promise<StatusResponse> {
  const res = await fetch(`/api/game/${gameId}/guess?player=${encodeURIComponent(player)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ color }),
  });
  if (!res.ok) throw new Error("Failed to submit guess");
  return res.json();
}

export async function getGameStatus(gameId: string): Promise<StatusResponse> {
  const res = await fetch(`/api/game/${gameId}/status`);
  if (!res.ok) throw new Error("Failed to get game status");
  return res.json();
}
