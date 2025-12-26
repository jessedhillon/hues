import { Routes, Route, Navigate } from "react-router-dom";
import { GamePage } from "./screens/GamePage";
import { NewGame } from "./screens/NewGame";

export function App() {
  return (
    <Routes>
      <Route path="/game/new" element={<NewGame />} />
      <Route path="/game/:gameId/*" element={<GamePage />} />
      <Route path="*" element={<Navigate to="/game/new" replace />} />
    </Routes>
  );
}
