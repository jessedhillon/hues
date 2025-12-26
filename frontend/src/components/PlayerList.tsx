import { ColorSwatch } from "./ColorSwatch";
import styles from "./PlayerList.module.css";

interface PlayerListProps {
  players: string[];
  guessedPlayers?: string[];
  guesses?: Record<string, number> | null;
  currentPlayer?: string;
  winner?: string | null;
}

export function PlayerList({
  players,
  guessedPlayers = [],
  guesses,
  currentPlayer,
  winner,
}: PlayerListProps) {
  if (players.length === 0) {
    return (
      <div className={styles.container}>
        <p className={styles.empty}>Waiting for players to join...</p>
      </div>
    );
  }

  return (
    <ul className={styles.container}>
      {players.map((player) => {
        const isCurrentPlayer = player === currentPlayer;
        const hasGuessed = guessedPlayers.includes(player);
        const isWinner = player === winner;
        const playerGuess = guesses?.[player];

        return (
          <li
            key={player}
            className={`${styles.player} ${isCurrentPlayer ? styles.current : ""} ${isWinner ? styles.winner : ""}`}
          >
            <span className={styles.name}>{player}</span>
            {isCurrentPlayer && <span className={styles.badge}>You</span>}
            {isWinner && <span className={styles.badge}>Winner</span>}
            {playerGuess !== undefined ? (
              <div className={styles.guessSwatch}>
                <ColorSwatch color={playerGuess} size="small" />
              </div>
            ) : hasGuessed && !isWinner ? (
              <span className={styles.check}>✓</span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
