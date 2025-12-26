import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createGame, joinGame } from "../api";
import styles from "./NewGame.module.css";

export function NewGame() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!name.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      // Create the game
      const { game } = await createGame();

      // Join as leader
      await joinGame(game.game_id, name.trim());

      // Store player info for this game
      sessionStorage.setItem(
        `hues:${game.game_id}`,
        JSON.stringify({ name: name.trim(), role: "leader" })
      );

      // Navigate to the game
      navigate(`/game/${game.game_id}`, { replace: true });
    } catch {
      setError("Failed to create game");
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Hues</h1>
      <p className={styles.subtitle}>Create a new game</p>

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
        <button type="submit" disabled={!name.trim() || isSubmitting}>
          {isSubmitting ? "Creating..." : "Start Game"}
        </button>
      </form>

      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
