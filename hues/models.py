import typing as t
from uuid import UUID

import pydantic as p

# 4-bit per channel color (0-15 each) stored as int 0-4095
Color = t.Annotated[int, p.Field(ge=0, lt=4096)]


class Game(p.BaseModel):
    """Public game state returned by the API."""

    game_id: UUID
    open: bool
    current_round: int | None = None  # Current round (1-indexed), None if not started
    total_rounds: int = 1
    finished: bool
    players: list[str]
    guessed_players: list[str] = []  # Players who have submitted guesses in current round
    guesses: dict[str, Color] | None = None  # Revealed to leader when round is complete
    all_round_guesses: list[dict[str, Color]] | None = None  # All rounds when game finished
    winner: str | None = None
    winning_guess: Color | None = None
    winning_distance: float | None = None
    target: Color | None = None  # Only revealed when game is finished


class GameState(p.BaseModel):
    """Internal game state stored in Redis."""

    game_id: UUID
    open: bool
    current_round: int | None = None  # Current round (1-indexed), None if not started
    total_rounds: int = 1
    finished: bool
    leader: str | None = None  # First player to join becomes leader
    players: list[str]  # All players including leader
    guesses: dict[str, Color] = {}  # Current round: player_name -> color guess
    all_guesses: list[dict[str, Color]] = []  # All rounds' guesses for leader review
    target: Color | None = None

    @property
    def guessers(self) -> list[str]:
        """Players who need to guess (everyone except the leader)."""
        return [p for p in self.players if p != self.leader]

    @property
    def round_complete(self) -> bool:
        """Check if all guessers have submitted for the current round."""
        return len(self.guesses) == len(self.guessers)

    @property
    def is_final_round(self) -> bool:
        """Check if this is the final round."""
        return self.current_round is not None and self.current_round >= self.total_rounds


class JoinRequest(p.BaseModel):
    name: str = p.Field(min_length=1, max_length=50)


class StartRequest(p.BaseModel):
    target: Color
    total_rounds: int = p.Field(default=1, ge=1, le=3)


class GuessRequest(p.BaseModel):
    color: str = p.Field(pattern=r"^[0-9a-fA-F]{3}$")

    def to_int(self) -> int:
        return int(self.color, 16)


class StatusResponse(p.BaseModel):
    game: Game
