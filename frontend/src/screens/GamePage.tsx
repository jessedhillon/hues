import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import type { Game, PlayerRole } from "../types";
import { getGameStatus, joinGame, startGame, submitGuess, nextRound } from "../api";
import { PlayerList } from "../components/PlayerList";
import { ColorSwatch, colorToHex } from "../components/ColorSwatch";
import { ColorPicker } from "../components/ColorPicker";
import { colorToDisplayString, colorToCss as libColorToCss } from "../lib/colors";
import styles from "./GamePage.module.css";

interface PlayerInfo {
  name: string;
  role: PlayerRole;
  targetColor?: number; // Only for leaders
}

function getStoredPlayer(gameId: string): PlayerInfo | null {
  const stored = sessionStorage.getItem(`hues:${gameId}`);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

function storePlayer(gameId: string, info: PlayerInfo): void {
  sessionStorage.setItem(`hues:${gameId}`, JSON.stringify(info));
}

// Join screen for guessers
function JoinScreen({
  gameId,
  onJoined,
}: {
  gameId: string;
  onJoined: (name: string) => void;
}) {
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!name.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await joinGame(gameId, name.trim());
      onJoined(name.trim());
    } catch {
      setError("Failed to join game");
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.screen}>
      <h1 className={styles.title}>Join Game</h1>

      <form onSubmit={handleSubmit} className={styles.form}>
        <input
          type="text"
          placeholder="Enter your name"
          value={name}
          onChange={(ev) => setName(ev.target.value)}
          disabled={isSubmitting}
          autoFocus
          maxLength={50}
        />
        <button
          type="submit"
          className={styles.primaryButton}
          disabled={!name.trim() || isSubmitting}
        >
          {isSubmitting ? "Joining..." : "Join"}
        </button>
      </form>

      {error && <p className={styles.errorText}>{error}</p>}
    </div>
  );
}

// Generate a random color in the 0-4095 range (4 bits per channel)
function generateRandomColor(): number {
  return Math.floor(Math.random() * 4096);
}

// Leader's inviting screen
function InvitingScreen({
  game,
  targetColor,
  onGameStarted,
}: {
  game: Game;
  targetColor: number;
  onGameStarted: () => void;
}) {
  const [isStarting, setIsStarting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [totalRounds, setTotalRounds] = useState(1);

  const joinUrl = `${window.location.origin}/game/${game.game_id}/join`;
  const hasGuessers = game.players.length > 1;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const input = document.createElement("input");
      input.value = joinUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleStart = async () => {
    if (isStarting || !hasGuessers) return;
    setIsStarting(true);
    try {
      await startGame(game.game_id, targetColor, totalRounds);
      onGameStarted();
    } catch {
      setIsStarting(false);
    }
  };

  return (
    <div className={styles.screen}>
      <h1 className={styles.title}>Your Color</h1>

      <div className={styles.targetDisplay}>
        <ColorSwatch color={targetColor} size="large" />
        <p className={styles.colorCode}>{colorToHex(targetColor)}</p>
      </div>

      <p className={styles.hint}>
        Remember this color! Give hints to help others guess it.
      </p>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Invite Players</h2>
        <div className={styles.linkBox}>
          <input
            type="text"
            value={joinUrl}
            readOnly
            onClick={(ev) => ev.currentTarget.select()}
          />
          <button onClick={handleCopyLink} className={styles.copyButton}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Number of Rounds</h2>
        <div className={styles.roundSelector}>
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              className={`${styles.roundButton} ${totalRounds === n ? styles.roundButtonSelected : ""}`}
              onClick={() => setTotalRounds(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>
          Players ({game.players.length})
        </h2>
        <PlayerList players={game.players} />
      </div>

      <div className={styles.bottomAction}>
        <button
          onClick={handleStart}
          className={styles.primaryButton}
          disabled={!hasGuessers || isStarting}
        >
          {isStarting
            ? "Starting..."
            : hasGuessers
              ? "Start Game"
              : "Waiting for players..."}
        </button>
      </div>
    </div>
  );
}

// Leader waiting for guesses
function LeaderGuessingScreen({
  game,
  targetColor,
  onNextRound,
}: {
  game: Game;
  targetColor: number;
  onNextRound: () => void;
}) {
  const [isAdvancing, setIsAdvancing] = useState(false);
  const guessersCount = game.players.length - 1; // Exclude leader
  const guessedCount = game.guessed_players.length;
  const roundComplete = guessedCount === guessersCount;
  const isFinalRound = game.current_round === game.total_rounds;

  const handleNextRound = async () => {
    if (isAdvancing) return;
    setIsAdvancing(true);
    try {
      await nextRound(game.game_id);
      onNextRound();
    } catch {
      setIsAdvancing(false);
    }
  };

  return (
    <div className={styles.screen}>
      <h1 className={styles.title}>
        {roundComplete ? "Round Complete" : "Waiting for Guesses"}
      </h1>

      <p className={styles.roundIndicator}>
        Round {game.current_round} of {game.total_rounds}
      </p>

      <div className={styles.targetDisplay}>
        <ColorSwatch color={targetColor} size="large" />
        <p className={styles.colorCode}>{colorToHex(targetColor)}</p>
      </div>

      {!roundComplete && (
        <p className={styles.hint}>
          Give verbal hints to help players guess this color!
        </p>
      )}

      <div className={styles.progressSection}>
        <p className={styles.progressText}>
          {guessedCount} of {guessersCount} players have guessed
        </p>
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${(guessedCount / guessersCount) * 100}%` }}
          />
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Players</h2>
        <PlayerList
          players={game.players}
          guessedPlayers={game.guessed_players}
          guesses={game.guesses}
        />
      </div>

      {roundComplete && !isFinalRound && (
        <div className={styles.bottomAction}>
          <p className={styles.hint}>
            Review guesses and give refined hints for the next round.
          </p>
          <button
            onClick={handleNextRound}
            className={styles.primaryButton}
            disabled={isAdvancing}
          >
            {isAdvancing ? "Starting..." : "Start Next Round"}
          </button>
        </div>
      )}
    </div>
  );
}

// Guesser waiting for game to start
function GuesserWaitingScreen({ game }: { game: Game }) {
  return (
    <div className={styles.screen}>
      <h1 className={styles.title}>Waiting to Start</h1>

      <p className={styles.waitingText}>
        The leader is inviting players...
      </p>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>
          Players ({game.players.length})
        </h2>
        <PlayerList players={game.players} />
      </div>
    </div>
  );
}

// Guesser selecting a color
function GuesserGuessingScreen({
  game,
  playerName,
  onGuessSubmitted,
}: {
  game: Game;
  playerName: string;
  onGuessSubmitted: () => void;
}) {
  const [selectedColor, setSelectedColor] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (selectedColor === null || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const hex = selectedColor.toString(16).padStart(3, "0");
      await submitGuess(game.game_id, playerName, hex);
      onGuessSubmitted();
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.screen}>
      <h1 className={styles.title}>Pick a Color</h1>

      {game.total_rounds > 1 && (
        <p className={styles.roundIndicator}>
          Round {game.current_round} of {game.total_rounds}
        </p>
      )}

      <div className={styles.pickerContainer}>
        <ColorPicker
          selectedColor={selectedColor}
          onColorSelect={setSelectedColor}
        />
      </div>

      <div className={styles.submitBar}>
        <button
          onClick={handleSubmit}
          className={styles.submitButton}
          disabled={selectedColor === null || isSubmitting}
          style={
            selectedColor !== null
              ? { backgroundColor: libColorToCss(selectedColor) }
              : undefined
          }
        >
          {isSubmitting
            ? "Submitting..."
            : selectedColor !== null
              ? `Submit ${colorToDisplayString(selectedColor)}`
              : "Select a color"}
        </button>
      </div>
    </div>
  );
}

// Guesser waiting for others
function GuesserSubmittedScreen({ game }: { game: Game }) {
  const guessersCount = game.players.length - 1;
  const guessedCount = game.guessed_players.length;
  const roundComplete = guessedCount === guessersCount;
  const isFinalRound = game.current_round === game.total_rounds;

  return (
    <div className={styles.screen}>
      <h1 className={styles.title}>
        {roundComplete ? "Round Complete" : "Guess Submitted!"}
      </h1>

      {game.total_rounds > 1 && (
        <p className={styles.roundIndicator}>
          Round {game.current_round} of {game.total_rounds}
        </p>
      )}

      <p className={styles.waitingText}>
        {roundComplete
          ? isFinalRound
            ? "Waiting for results..."
            : "Waiting for next round..."
          : "Waiting for other players..."}
      </p>

      <div className={styles.progressSection}>
        <p className={styles.progressText}>
          {guessedCount} of {guessersCount} players have guessed
        </p>
        <div className={styles.progressBar}>
          <div
            className={styles.progressFill}
            style={{ width: `${(guessedCount / guessersCount) * 100}%` }}
          />
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Players</h2>
        <PlayerList
          players={game.players}
          guessedPlayers={game.guessed_players}
        />
      </div>
    </div>
  );
}

// Result screen for everyone
function ResultScreen({
  game,
  playerName,
  onNewGame,
}: {
  game: Game;
  playerName: string;
  onNewGame: () => void;
}) {
  const isWinner = game.winner === playerName;

  // Get this player's guesses from all rounds
  const playerGuesses: number[] = [];
  if (game.all_round_guesses) {
    for (const roundGuesses of game.all_round_guesses) {
      if (roundGuesses[playerName] !== undefined) {
        playerGuesses.push(roundGuesses[playerName]);
      }
    }
  }

  return (
    <div className={styles.screen}>
      <h1 className={styles.title}>
        {isWinner ? "You Won!" : `${game.winner} Wins!`}
      </h1>

      <div className={styles.resultSwatches}>
        <div className={styles.resultSwatch}>
          <ColorSwatch color={game.target!} size="large" label="Target" />
        </div>
        <div className={styles.resultSwatch}>
          <ColorSwatch
            color={game.winning_guess!}
            size="large"
            label="Winning Guess"
          />
        </div>
      </div>

      <p className={styles.distanceText}>
        Distance: {game.winning_distance?.toFixed(2)}
      </p>

      {!isWinner && playerGuesses.length > 0 && (
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Your Guesses</h2>
          <div className={styles.playerGuesses}>
            {playerGuesses.map((guess, index) => (
              <div key={index} className={styles.playerGuessSwatch}>
                <ColorSwatch
                  color={guess}
                  size="medium"
                  label={playerGuesses.length > 1 ? `R${index + 1}` : undefined}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Players</h2>
        <PlayerList
          players={game.players}
          winner={game.winner}
        />
      </div>

      {isWinner && (
        <div className={styles.bottomAction}>
          <button onClick={onNewGame} className={styles.primaryButton}>
            Start New Game
          </button>
        </div>
      )}
    </div>
  );
}

export function GamePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isJoinRoute = location.pathname.endsWith("/join");

  const [game, setGame] = useState<Game | null>(null);
  const [playerInfo, setPlayerInfo] = useState<PlayerInfo | null>(null);
  const [hasSubmittedGuess, setHasSubmittedGuess] = useState(false);
  const [lastRound, setLastRound] = useState<number | null>(null);
  const [targetColor, setTargetColor] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  // Load stored player info on mount
  useEffect(() => {
    if (!gameId) return;
    const stored = getStoredPlayer(gameId);
    if (stored) {
      setPlayerInfo(stored);
      // If leader, ensure they have a target color
      if (stored.role === "leader") {
        if (stored.targetColor !== undefined) {
          setTargetColor(stored.targetColor);
        } else {
          // Generate and store target color
          const color = generateRandomColor();
          setTargetColor(color);
          const updated = { ...stored, targetColor: color };
          storePlayer(gameId, updated);
          setPlayerInfo(updated);
        }
      }
    }
    setInitialized(true);
  }, [gameId]);

  const fetchStatus = useCallback(async () => {
    if (!gameId) return;
    try {
      const { game } = await getGameStatus(gameId);
      setGame(game);
    } catch {
      setError("Game not found");
    }
  }, [gameId]);

  // Poll for game updates
  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 2000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  // Reset hasSubmittedGuess when round changes
  useEffect(() => {
    if (game?.current_round !== null && game?.current_round !== lastRound) {
      if (lastRound !== null) {
        // Round changed, reset submission state
        setHasSubmittedGuess(false);
      }
      setLastRound(game?.current_round ?? null);
    }
  }, [game?.current_round, lastRound]);

  const handleJoined = (name: string) => {
    const info: PlayerInfo = { name, role: "guesser" };
    storePlayer(gameId!, info);
    setPlayerInfo(info);
    // Navigate away from /join to the main game page
    navigate(`/game/${gameId}`, { replace: true });
  };

  if (!gameId) {
    return null;
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <h2>Error</h2>
          <p>{error}</p>
          <button onClick={() => navigate("/game/new")}>Start New Game</button>
        </div>
      </div>
    );
  }

  if (!initialized) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading...</div>
      </div>
    );
  }

  // Show join screen if:
  // 1. On /join route AND not already joined
  // 2. Not on /join route but no stored player (shouldn't happen normally)
  if (!playerInfo) {
    if (isJoinRoute) {
      return (
        <div className={styles.container}>
          <JoinScreen gameId={gameId} onJoined={handleJoined} />
        </div>
      );
    }
    // If not on join route and no player info, redirect to join
    navigate(`/game/${gameId}/join`, { replace: true });
    return null;
  }

  // If we have player info but we're on /join, redirect to main game page
  if (isJoinRoute) {
    navigate(`/game/${gameId}`, { replace: true });
    return null;
  }

  if (!game) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading...</div>
      </div>
    );
  }

  const { name: playerName, role } = playerInfo;

  const handleGuessSubmitted = () => {
    setHasSubmittedGuess(true);
  };

  const handleNewGame = () => {
    navigate("/game/new");
  };

  // Game finished
  if (game.finished) {
    return (
      <div className={styles.container}>
        <ResultScreen
          game={game}
          playerName={playerName}
          onNewGame={handleNewGame}
        />
      </div>
    );
  }

  // Leader flow
  if (role === "leader") {
    if (game.open && targetColor !== null) {
      return (
        <div className={styles.container}>
          <InvitingScreen
            game={game}
            targetColor={targetColor}
            onGameStarted={fetchStatus}
          />
        </div>
      );
    }
    if (!game.open && targetColor !== null) {
      return (
        <div className={styles.container}>
          <LeaderGuessingScreen
            game={game}
            targetColor={targetColor}
            onNextRound={fetchStatus}
          />
        </div>
      );
    }
    // Loading state while target color is being generated
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading...</div>
      </div>
    );
  }

  // Guesser flow
  if (game.open) {
    return (
      <div className={styles.container}>
        <GuesserWaitingScreen game={game} />
      </div>
    );
  }

  // Check if this player has already guessed (from game state)
  const alreadyGuessed = game.guessed_players.includes(playerName);
  if (hasSubmittedGuess || alreadyGuessed) {
    return (
      <div className={styles.container}>
        <GuesserSubmittedScreen game={game} />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <GuesserGuessingScreen
        game={game}
        playerName={playerName}
        onGuessSubmitted={handleGuessSubmitted}
      />
    </div>
  );
}
