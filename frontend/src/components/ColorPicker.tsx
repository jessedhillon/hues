import { useState, useMemo } from "react";
import {
  organizeColorsByHue,
  colorToCss,
  colorToDisplayString,
  type HueBucket,
} from "../lib/colors";
import styles from "./ColorPicker.module.css";

interface ColorPickerProps {
  selectedColor: number | null;
  onColorSelect: (color: number) => void;
}

export function ColorPicker({ selectedColor, onColorSelect }: ColorPickerProps) {
  const [selectedBucketIndex, setSelectedBucketIndex] = useState<number | null>(null);
  const [showGrays, setShowGrays] = useState(false);

  const { hueBuckets, grayColors } = useMemo(() => organizeColorsByHue(), []);

  const handleBucketSelect = (index: number) => {
    setSelectedBucketIndex(index);
    setShowGrays(false);
  };

  const handleGraySelect = () => {
    setSelectedBucketIndex(null);
    setShowGrays(true);
  };

  const handleBack = () => {
    setSelectedBucketIndex(null);
    setShowGrays(false);
  };

  // Determine which colors to show in the grid
  const activeColors = showGrays
    ? grayColors
    : selectedBucketIndex !== null
      ? hueBuckets[selectedBucketIndex].colors
      : [];

  const activeBucket = selectedBucketIndex !== null ? hueBuckets[selectedBucketIndex] : null;

  // If no bucket selected, show hue selection
  if (selectedBucketIndex === null && !showGrays) {
    return (
      <HueSelector
        hueBuckets={hueBuckets}
        grayColors={grayColors}
        onBucketSelect={handleBucketSelect}
        onGraySelect={handleGraySelect}
      />
    );
  }

  // Show color grid for selected hue
  return (
    <ColorGrid
      colors={activeColors}
      bucketName={activeBucket?.name ?? "Grays"}
      selectedColor={selectedColor}
      onColorSelect={onColorSelect}
      onBack={handleBack}
    />
  );
}

interface HueSelectorProps {
  hueBuckets: HueBucket[];
  grayColors: number[];
  onBucketSelect: (index: number) => void;
  onGraySelect: () => void;
}

function HueSelector({
  hueBuckets,
  grayColors,
  onBucketSelect,
  onGraySelect,
}: HueSelectorProps) {
  return (
    <div className={styles.hueSelector}>
      <p className={styles.instruction}>Choose a color family</p>
      <div className={styles.hueGrid}>
        {hueBuckets.map((bucket, index) => (
          <button
            key={bucket.name}
            className={styles.hueBucket}
            style={{ backgroundColor: colorToCss(bucket.representativeColor) }}
            onClick={() => onBucketSelect(index)}
            aria-label={`${bucket.name} (${bucket.colors.length} colors)`}
          >
            <span className={styles.bucketLabel}>{bucket.name}</span>
            <span className={styles.bucketCount}>{bucket.colors.length}</span>
          </button>
        ))}
        <button
          className={`${styles.hueBucket} ${styles.grayBucket}`}
          onClick={onGraySelect}
          aria-label={`Grays (${grayColors.length} colors)`}
        >
          <span className={styles.bucketLabel}>Grays</span>
          <span className={styles.bucketCount}>{grayColors.length}</span>
        </button>
      </div>
    </div>
  );
}

interface ColorGridProps {
  colors: number[];
  bucketName: string;
  selectedColor: number | null;
  onColorSelect: (color: number) => void;
  onBack: () => void;
}

function ColorGrid({
  colors,
  bucketName,
  selectedColor,
  onColorSelect,
  onBack,
}: ColorGridProps) {
  return (
    <div className={styles.colorGridContainer}>
      <div className={styles.gridHeader}>
        <button className={styles.backButton} onClick={onBack}>
          &larr; Back
        </button>
        <span className={styles.bucketTitle}>{bucketName}</span>
        <span className={styles.colorCount}>{colors.length} colors</span>
      </div>
      <div className={styles.colorGrid}>
        {colors.map((color) => (
          <button
            key={color}
            className={`${styles.colorSwatch} ${color === selectedColor ? styles.selected : ""}`}
            style={{ backgroundColor: colorToCss(color) }}
            onClick={() => onColorSelect(color)}
            aria-label={colorToDisplayString(color)}
            aria-pressed={color === selectedColor}
          />
        ))}
      </div>
      {selectedColor !== null && (
        <div className={styles.selectedPreview}>
          <div
            className={styles.previewSwatch}
            style={{ backgroundColor: colorToCss(selectedColor) }}
          />
          <span className={styles.previewLabel}>
            {colorToDisplayString(selectedColor)}
          </span>
        </div>
      )}
    </div>
  );
}
