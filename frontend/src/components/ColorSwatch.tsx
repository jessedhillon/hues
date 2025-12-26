import type { CSSProperties } from "react";
import styles from "./ColorSwatch.module.css";

interface ColorSwatchProps {
  color: number;
  selected?: boolean;
  onClick?: () => void;
  size?: "small" | "medium" | "large";
  label?: string;
}

export function colorToHex(color: number): string {
  // Display as 3-digit hex string
  return `#${color.toString(16).padStart(3, "0")}`;
}

export function colorToCss(color: number): string {
  // Convert 4-bit per channel (0-15) to 8-bit CSS color
  const red = (color >> 8) & 0xF;
  const green = (color >> 4) & 0xF;
  const blue = color & 0xF;
  // Map 0-15 to 0-255 (multiply by 17 since 15*17=255)
  return `rgb(${red * 17}, ${green * 17}, ${blue * 17})`;
}

export function ColorSwatch({
  color,
  selected = false,
  onClick,
  size = "medium",
  label,
}: ColorSwatchProps) {
  const style: CSSProperties = {
    backgroundColor: colorToCss(color),
  };

  return (
    <div className={styles.container}>
      <button
        className={`${styles.swatch} ${styles[size]} ${selected ? styles.selected : ""}`}
        style={style}
        onClick={onClick}
        type="button"
        aria-label={label ?? colorToHex(color)}
        aria-pressed={selected}
      />
      {label && <span className={styles.label}>{label}</span>}
    </div>
  );
}
