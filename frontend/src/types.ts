export interface Game {
  game_id: string;
  open: boolean;
  current_round: number | null;
  total_rounds: number;
  finished: boolean;
  players: string[];
  guessed_players: string[];
  guesses: Record<string, number> | null;
  all_round_guesses: Record<string, number>[] | null;
  winner: string | null;
  winning_guess: number | null;
  winning_distance: number | null;
  target: number | null;
}

export interface StatusResponse {
  game: Game;
}

export type GameScreen =
  | "inviting"
  | "guessing"
  | "waiting"
  | "result";

export type PlayerRole = "leader" | "guesser";
