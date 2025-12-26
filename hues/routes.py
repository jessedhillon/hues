from uuid import UUID

from fastapi import APIRouter, HTTPException

from hues import storage
from hues.models import GuessRequest, JoinRequest, StartRequest, StatusResponse

router = APIRouter(prefix="/api/game")


@router.post("/new")
async def new_game() -> StatusResponse:
    """Create a new game and return its status."""
    game = await storage.create_game()
    return StatusResponse(game=storage.compute_winner(game))


@router.post("/{game_id}/join")
async def join_game(game_id: UUID, request: JoinRequest) -> StatusResponse:
    """Join a game as a player."""
    game = await storage.add_player(game_id, request.name)
    if game is None:
        raise HTTPException(status_code=400, detail="Cannot join game")
    return StatusResponse(game=storage.compute_winner(game))


@router.post("/{game_id}/start")
async def start_game(game_id: UUID, request: StartRequest) -> StatusResponse:
    """Start the game with a target color (leader only)."""
    game = await storage.start_game(game_id, request.target, request.total_rounds)
    if game is None:
        raise HTTPException(status_code=400, detail="Cannot start game")
    return StatusResponse(game=storage.compute_winner(game))


@router.post("/{game_id}/next-round")
async def next_round(game_id: UUID) -> StatusResponse:
    """Advance to the next round (leader only)."""
    game = await storage.advance_round(game_id)
    if game is None:
        raise HTTPException(status_code=400, detail="Cannot advance round")
    return StatusResponse(game=storage.compute_winner(game))


@router.post("/{game_id}/guess")
async def submit_guess(game_id: UUID, player: str, request: GuessRequest) -> StatusResponse:
    """Submit a color guess."""
    game = await storage.submit_guess(game_id, player, request.to_int())
    if game is None:
        raise HTTPException(status_code=400, detail="Cannot submit guess")
    return StatusResponse(game=storage.compute_winner(game))


@router.get("/{game_id}/status")
async def game_status(game_id: UUID) -> StatusResponse:
    """Get the current game status."""
    game = await storage.get_game(game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Game not found")
    return StatusResponse(game=storage.compute_winner(game))
