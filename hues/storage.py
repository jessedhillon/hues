import math
from uuid import UUID, uuid4

from hues import redis as redis_client
from hues.models import Color, Game, GameState


def _game_key(game_id: UUID) -> str:
    return f"game:{game_id}"


def color_to_rgb(color: Color) -> tuple[int, int, int]:
    """Convert a 12-bit color (as int) to RGB components (0-15 each)."""
    r = (color >> 8) & 0xF
    g = (color >> 4) & 0xF
    b = color & 0xF
    return (r, g, b)


def euclidean_distance(c1: Color, c2: Color) -> float:
    """Calculate Euclidean distance between two colors in RGB space."""
    r1, g1, b1 = color_to_rgb(c1)
    r2, g2, b2 = color_to_rgb(c2)
    return math.sqrt((r2 - r1) ** 2 + (g2 - g1) ** 2 + (b2 - b1) ** 2)


async def create_game() -> GameState:
    """Create a new game and store it in Redis."""
    game = GameState(
        game_id=uuid4(),
        open=True,
        finished=False,
        players=[],
        guesses={},
        target=None,
    )
    async with redis_client.get_client() as r:
        await r.set(_game_key(game.game_id), game.model_dump_json())  # type: ignore[misc]
    return game


async def get_game(game_id: UUID) -> GameState | None:
    """Retrieve a game from Redis."""
    async with redis_client.get_client() as r:
        data = await r.get(_game_key(game_id))  # type: ignore[misc]
        if data is None:
            return None
        return GameState.model_validate_json(data)


async def save_game(game: GameState) -> None:
    """Save game state to Redis."""
    async with redis_client.get_client() as r:
        await r.set(_game_key(game.game_id), game.model_dump_json())  # type: ignore[misc]


async def add_player(game_id: UUID, name: str) -> GameState | None:
    """Add a player to a game. Returns None if game not found or not open."""
    game = await get_game(game_id)
    if game is None or not game.open:
        return None
    if name in game.players:
        return game  # Already joined
    game.players.append(name)
    # First player to join becomes the leader
    if game.leader is None:
        game.leader = name
    await save_game(game)
    return game


async def start_game(game_id: UUID, target: Color, total_rounds: int = 1) -> GameState | None:
    """Start a game by setting the target color and closing it to new players."""
    game = await get_game(game_id)
    if game is None or not game.open:
        return None
    game.open = False
    game.target = target
    game.total_rounds = total_rounds
    game.current_round = 1
    await save_game(game)
    return game


async def submit_guess(game_id: UUID, player: str, color: Color) -> GameState | None:
    """Submit a guess for a player. Returns None if invalid."""
    game = await get_game(game_id)
    if game is None:
        return None
    if game.open or game.finished:
        return None
    if game.current_round is None:
        return None  # Game hasn't started
    # Only guessers can submit guesses, not the leader
    if player not in game.guessers:
        return None
    if player in game.guesses:
        return game  # Already guessed this round

    game.guesses[player] = color

    # Check if all guessers have guessed this round
    if game.round_complete:
        # If this is the final round, finish the game
        if game.is_final_round:
            game.finished = True

    await save_game(game)
    return game


async def advance_round(game_id: UUID) -> GameState | None:
    """Advance to the next round. Returns None if invalid."""
    game = await get_game(game_id)
    if game is None:
        return None
    if game.open or game.finished:
        return None
    if game.current_round is None:
        return None
    if not game.round_complete:
        return None  # Can't advance until all guesses are in
    if game.is_final_round:
        return None  # Can't advance past final round

    # Store current round's guesses
    game.all_guesses.append(dict(game.guesses))
    # Clear guesses for next round
    game.guesses = {}
    # Advance round counter
    game.current_round += 1

    await save_game(game)
    return game


def compute_winner(game: GameState) -> Game:
    """Convert internal GameState to public Game, computing winner if finished."""
    winner: str | None = None
    winning_guess: Color | None = None
    winning_distance: float | None = None
    target_for_response: Color | None = None
    guesses_for_response: dict[str, Color] | None = None
    all_round_guesses: list[dict[str, Color]] | None = None

    if game.finished and game.target is not None:
        target_for_response = game.target
        min_distance = float("inf")

        # Use final round guesses to determine winner
        for player, guess in game.guesses.items():
            distance = euclidean_distance(guess, game.target)
            if distance < min_distance:
                min_distance = distance
                winner = player
                winning_guess = guess
                winning_distance = distance

        # Combine all previous rounds with the final round
        all_round_guesses = [dict(g) for g in game.all_guesses] + [dict(game.guesses)]

    # Reveal guesses to leader when round is complete but game not finished
    if game.round_complete and not game.finished:
        guesses_for_response = dict(game.guesses)

    return Game(
        game_id=game.game_id,
        open=game.open,
        current_round=game.current_round,
        total_rounds=game.total_rounds,
        finished=game.finished,
        players=game.players,
        guessed_players=list(game.guesses.keys()),
        guesses=guesses_for_response,
        all_round_guesses=all_round_guesses,
        winner=winner,
        winning_guess=winning_guess,
        winning_distance=winning_distance,
        target=target_for_response,
    )
