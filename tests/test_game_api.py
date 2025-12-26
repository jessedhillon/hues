"""Tests for the game API endpoints."""

from httpx import AsyncClient


async def create_game(client: AsyncClient) -> str:
    """Helper to create a game and return its ID."""
    response = await client.post("/api/game/new")
    assert response.status_code == 200
    return response.json()["game"]["game_id"]


class TestNewGame:
    """Tests for POST /api/game/new endpoint."""

    async def test_new_game_returns_game(self, client: AsyncClient) -> None:
        """Creating a new game should return game state."""
        response = await client.post("/api/game/new")
        assert response.status_code == 200

        data = response.json()
        assert "game" in data
        assert "game_id" in data["game"]
        assert data["game"]["open"] is True
        assert data["game"]["finished"] is False
        assert data["game"]["players"] == []


class TestJoinGame:
    """Tests for POST /api/game/{game_id}/join endpoint."""

    async def test_join_game_success(self, client: AsyncClient) -> None:
        """A player can join an open game."""
        game_id = await create_game(client)

        response = await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})
        assert response.status_code == 200

        data = response.json()
        assert data["game"]["open"] is True
        assert data["game"]["finished"] is False
        assert "Alice" in data["game"]["players"]

    async def test_join_game_multiple_players(self, client: AsyncClient) -> None:
        """Multiple players can join the same game."""
        game_id = await create_game(client)

        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Bob"})
        response = await client.post(f"/api/game/{game_id}/join", json={"name": "Charlie"})

        data = response.json()
        assert len(data["game"]["players"]) == 3
        assert "Alice" in data["game"]["players"]
        assert "Bob" in data["game"]["players"]
        assert "Charlie" in data["game"]["players"]

    async def test_join_game_duplicate_name(self, client: AsyncClient) -> None:
        """Joining with the same name twice should be idempotent."""
        game_id = await create_game(client)

        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})
        response = await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})

        data = response.json()
        assert data["game"]["players"].count("Alice") == 1

    async def test_join_nonexistent_game(self, client: AsyncClient) -> None:
        """Joining a nonexistent game should fail."""
        response = await client.post(
            "/api/game/00000000-0000-0000-0000-000000000000/join",
            json={"name": "Alice"},
        )
        assert response.status_code == 400


class TestStartGame:
    """Tests for POST /api/game/{game_id}/start endpoint."""

    async def test_start_game_success(self, client: AsyncClient) -> None:
        """Starting a game should set the target and close it."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})

        response = await client.post(f"/api/game/{game_id}/start", json={"target": 0xABC})
        assert response.status_code == 200

        data = response.json()
        assert data["game"]["open"] is False
        assert data["game"]["finished"] is False
        # Target should not be revealed until game is finished
        assert data["game"]["target"] is None

    async def test_start_game_twice_fails(self, client: AsyncClient) -> None:
        """Starting a game that's already started should fail."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})

        await client.post(f"/api/game/{game_id}/start", json={"target": 0xABC})
        response = await client.post(f"/api/game/{game_id}/start", json={"target": 0x123})
        assert response.status_code == 400

    async def test_join_after_start_fails(self, client: AsyncClient) -> None:
        """Joining a game that's already started should fail."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})
        await client.post(f"/api/game/{game_id}/start", json={"target": 0xABC})

        response = await client.post(f"/api/game/{game_id}/join", json={"name": "Bob"})
        assert response.status_code == 400


class TestGuess:
    """Tests for POST /api/game/{game_id}/guess endpoint."""

    async def test_guess_success(self, client: AsyncClient) -> None:
        """A guesser (non-leader) can submit a guess."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Leader"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Bob"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Charlie"})
        await client.post(f"/api/game/{game_id}/start", json={"target": 0xABC})

        response = await client.post(
            f"/api/game/{game_id}/guess?player=Bob",
            json={"color": "abc"},
        )
        assert response.status_code == 200

        data = response.json()
        assert data["game"]["finished"] is False  # Charlie hasn't guessed yet

    async def test_leader_cannot_guess(self, client: AsyncClient) -> None:
        """The leader cannot submit a guess."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Leader"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Bob"})
        await client.post(f"/api/game/{game_id}/start", json={"target": 0xABC})

        response = await client.post(
            f"/api/game/{game_id}/guess?player=Leader",
            json={"color": "abc"},
        )
        assert response.status_code == 400

    async def test_guess_before_start_fails(self, client: AsyncClient) -> None:
        """Guessing before the game starts should fail."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})

        response = await client.post(
            f"/api/game/{game_id}/guess?player=Alice",
            json={"color": "abc"},
        )
        assert response.status_code == 400

    async def test_guess_non_player_fails(self, client: AsyncClient) -> None:
        """A non-player cannot submit a guess."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})
        await client.post(f"/api/game/{game_id}/start", json={"target": 0xABC})

        response = await client.post(
            f"/api/game/{game_id}/guess?player=Eve",
            json={"color": "abc"},
        )
        assert response.status_code == 400

    async def test_all_guesses_finishes_game(self, client: AsyncClient) -> None:
        """When all guessers guess, the game finishes."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Leader"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Bob"})
        await client.post(f"/api/game/{game_id}/start", json={"target": 0xABC})

        await client.post(f"/api/game/{game_id}/guess?player=Alice", json={"color": "abc"})
        response = await client.post(
            f"/api/game/{game_id}/guess?player=Bob",
            json={"color": "def"},
        )

        data = response.json()
        assert data["game"]["finished"] is True
        assert data["game"]["winner"] is not None
        assert data["game"]["target"] == 0xABC


class TestWinnerDetermination:
    """Tests for winner calculation."""

    async def test_exact_match_wins(self, client: AsyncClient) -> None:
        """An exact match should win with distance 0."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Leader"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Bob"})
        # Target 0xABC
        await client.post(f"/api/game/{game_id}/start", json={"target": 0xABC})

        # Alice guesses exact match
        await client.post(f"/api/game/{game_id}/guess?player=Alice", json={"color": "abc"})
        response = await client.post(
            f"/api/game/{game_id}/guess?player=Bob",
            json={"color": "000"},
        )

        data = response.json()
        assert data["game"]["winner"] == "Alice"
        assert data["game"]["winning_guess"] == 0xABC
        assert data["game"]["winning_distance"] == 0.0

    async def test_closer_guess_wins(self, client: AsyncClient) -> None:
        """The closer guess should win."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Leader"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})
        await client.post(f"/api/game/{game_id}/join", json={"name": "Bob"})
        # Target 0x888 (R=8, G=8, B=8 - medium gray)
        target = 0x888
        await client.post(f"/api/game/{game_id}/start", json={"target": target})

        # Alice guesses 0x777 (R=7, G=7, B=7) - close
        await client.post(f"/api/game/{game_id}/guess?player=Alice", json={"color": "777"})
        # Bob guesses 0x000 (R=0, G=0, B=0) - far
        response = await client.post(
            f"/api/game/{game_id}/guess?player=Bob",
            json={"color": "000"},
        )

        data = response.json()
        assert data["game"]["winner"] == "Alice"


class TestGameStatus:
    """Tests for GET /api/game/{game_id}/status endpoint."""

    async def test_status_returns_game_state(self, client: AsyncClient) -> None:
        """Status should return the current game state."""
        game_id = await create_game(client)
        await client.post(f"/api/game/{game_id}/join", json={"name": "Alice"})

        response = await client.get(f"/api/game/{game_id}/status")
        assert response.status_code == 200

        data = response.json()
        assert data["game"]["game_id"] == game_id
        assert data["game"]["open"] is True
        assert "Alice" in data["game"]["players"]

    async def test_status_nonexistent_game(self, client: AsyncClient) -> None:
        """Status for nonexistent game should 404."""
        response = await client.get("/api/game/00000000-0000-0000-0000-000000000000/status")
        assert response.status_code == 404


class TestFullGameFlow:
    """End-to-end test of a complete game."""

    async def test_complete_game_flow(self, client: AsyncClient) -> None:
        """Test a complete game from creation to winner."""
        # 1. Create game
        new_response = await client.post("/api/game/new")
        assert new_response.status_code == 200
        game_id = new_response.json()["game"]["game_id"]

        # 2. Players join
        join1 = await client.post(f"/api/game/{game_id}/join", json={"name": "Leader"})
        assert join1.status_code == 200
        assert join1.json()["game"]["open"] is True

        join2 = await client.post(f"/api/game/{game_id}/join", json={"name": "Player2"})
        assert join2.status_code == 200

        join3 = await client.post(f"/api/game/{game_id}/join", json={"name": "Player3"})
        assert join3.status_code == 200
        assert len(join3.json()["game"]["players"]) == 3

        # 3. Leader starts game with target #F00 (red)
        target = 0xF00
        start = await client.post(f"/api/game/{game_id}/start", json={"target": target})
        assert start.status_code == 200
        assert start.json()["game"]["open"] is False
        assert start.json()["game"]["target"] is None  # Hidden until finished

        # 4. Players submit guesses
        # Player2 guesses #E00 - close to red
        guess2 = await client.post(
            f"/api/game/{game_id}/guess?player=Player2",
            json={"color": "e00"},
        )
        assert guess2.status_code == 200
        assert guess2.json()["game"]["finished"] is False

        # Player3 guesses #00F - blue, far from red
        guess3 = await client.post(
            f"/api/game/{game_id}/guess?player=Player3",
            json={"color": "00f"},
        )
        assert guess3.status_code == 200
        assert guess3.json()["game"]["finished"] is True

        # 5. Verify winner
        final = guess3.json()["game"]
        assert final["winner"] == "Player2"  # Closer to red
        assert final["target"] == target
        assert final["winning_guess"] == 0xE00

        # 6. Verify status endpoint shows same result
        status = await client.get(f"/api/game/{game_id}/status")
        assert status.json()["game"]["winner"] == "Player2"
