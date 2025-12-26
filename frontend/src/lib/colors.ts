/**
 * Color utilities for the hue-first color picker.
 * Designed to work with both 3-bit (512 colors) and 4-bit (4096 colors) per channel.
 */

// Configuration - change these to switch between color spaces
export const BitsPerChannel = 4;
export const MaxChannelValue = (1 << BitsPerChannel) - 1; // 7 for 3-bit, 15 for 4-bit
export const TotalColors = (1 << (BitsPerChannel * 3)); // 512 for 3-bit, 4096 for 4-bit

/**
 * Extract RGB components from a packed color value.
 */
export function colorToRgb(color: number): [number, number, number] {
  const shift = BitsPerChannel;
  const mask = MaxChannelValue;
  const red = (color >> (shift * 2)) & mask;
  const green = (color >> shift) & mask;
  const blue = color & mask;
  return [red, green, blue];
}

/**
 * Pack RGB components into a color value.
 */
export function rgbToColor(red: number, green: number, blue: number): number {
  const shift = BitsPerChannel;
  return (red << (shift * 2)) | (green << shift) | blue;
}

/**
 * Convert RGB to HSL.
 * Returns [hue (0-360), saturation (0-1), lightness (0-1)]
 */
export function rgbToHsl(red: number, green: number, blue: number): [number, number, number] {
  // Normalize to 0-1
  const redNorm = red / MaxChannelValue;
  const greenNorm = green / MaxChannelValue;
  const blueNorm = blue / MaxChannelValue;

  const max = Math.max(redNorm, greenNorm, blueNorm);
  const min = Math.min(redNorm, greenNorm, blueNorm);
  const lightness = (max + min) / 2;

  if (max === min) {
    // Achromatic (gray)
    return [0, 0, lightness];
  }

  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);

  let hue: number;
  if (max === redNorm) {
    hue = ((greenNorm - blueNorm) / delta + (greenNorm < blueNorm ? 6 : 0)) / 6;
  } else if (max === greenNorm) {
    hue = ((blueNorm - redNorm) / delta + 2) / 6;
  } else {
    hue = ((redNorm - greenNorm) / delta + 4) / 6;
  }

  return [hue * 360, saturation, lightness];
}

/**
 * Get HSL for a packed color value.
 */
export function colorToHsl(color: number): [number, number, number] {
  const [red, green, blue] = colorToRgb(color);
  return rgbToHsl(red, green, blue);
}

/**
 * Hue bucket configuration.
 * Each bucket represents a range of hues with a name and representative color.
 */
export interface HueBucket {
  name: string;
  hueStart: number; // inclusive
  hueEnd: number;   // exclusive
  representativeColor: number;
  colors: number[];
}

/**
 * Define hue buckets for color organization.
 * Uses 12 buckets to cover the color wheel, plus grays.
 */
function createHueBuckets(): HueBucket[] {
  const buckets: HueBucket[] = [
    { name: "Red", hueStart: 345, hueEnd: 15, representativeColor: rgbToColor(MaxChannelValue, 0, 0), colors: [] },
    { name: "Orange", hueStart: 15, hueEnd: 45, representativeColor: rgbToColor(MaxChannelValue, MaxChannelValue >> 1, 0), colors: [] },
    { name: "Yellow", hueStart: 45, hueEnd: 75, representativeColor: rgbToColor(MaxChannelValue, MaxChannelValue, 0), colors: [] },
    { name: "Lime", hueStart: 75, hueEnd: 105, representativeColor: rgbToColor(MaxChannelValue >> 1, MaxChannelValue, 0), colors: [] },
    { name: "Green", hueStart: 105, hueEnd: 135, representativeColor: rgbToColor(0, MaxChannelValue, 0), colors: [] },
    { name: "Teal", hueStart: 135, hueEnd: 165, representativeColor: rgbToColor(0, MaxChannelValue, MaxChannelValue >> 1), colors: [] },
    { name: "Cyan", hueStart: 165, hueEnd: 195, representativeColor: rgbToColor(0, MaxChannelValue, MaxChannelValue), colors: [] },
    { name: "Sky", hueStart: 195, hueEnd: 225, representativeColor: rgbToColor(0, MaxChannelValue >> 1, MaxChannelValue), colors: [] },
    { name: "Blue", hueStart: 225, hueEnd: 255, representativeColor: rgbToColor(0, 0, MaxChannelValue), colors: [] },
    { name: "Purple", hueStart: 255, hueEnd: 285, representativeColor: rgbToColor(MaxChannelValue >> 1, 0, MaxChannelValue), colors: [] },
    { name: "Magenta", hueStart: 285, hueEnd: 315, representativeColor: rgbToColor(MaxChannelValue, 0, MaxChannelValue), colors: [] },
    { name: "Pink", hueStart: 315, hueEnd: 345, representativeColor: rgbToColor(MaxChannelValue, 0, MaxChannelValue >> 1), colors: [] },
  ];

  return buckets;
}

/**
 * Check if a hue falls within a bucket's range (handles wraparound at 360).
 */
function hueInBucket(hue: number, bucket: HueBucket): boolean {
  if (bucket.hueStart > bucket.hueEnd) {
    // Wraps around 360 (e.g., Red: 345-15)
    return hue >= bucket.hueStart || hue < bucket.hueEnd;
  }
  return hue >= bucket.hueStart && hue < bucket.hueEnd;
}

/**
 * Organize all colors into hue buckets.
 * Gray colors (low saturation) are distributed across buckets based on lightness.
 */
export function organizeColorsByHue(): { hueBuckets: HueBucket[]; grayColors: number[] } {
  const hueBuckets = createHueBuckets();
  const grayColors: number[] = [];

  for (let color = 0; color < TotalColors; color++) {
    const [hue, sat, light] = colorToHsl(color);

    // Consider colors with very low saturation as gray
    if (sat < 0.15 || (light < 0.1 || light > 0.9)) {
      grayColors.push(color);
      continue;
    }

    // Find the matching hue bucket
    for (const bucket of hueBuckets) {
      if (hueInBucket(hue, bucket)) {
        bucket.colors.push(color);
        break;
      }
    }
  }

  // Sort colors within each bucket by saturation then lightness
  for (const bucket of hueBuckets) {
    bucket.colors.sort((colorA, colorB) => {
      const [, satA, lightA] = colorToHsl(colorA);
      const [, satB, lightB] = colorToHsl(colorB);
      // Sort by lightness first (light to dark), then by saturation (high to low)
      if (Math.abs(lightA - lightB) > 0.1) return lightB - lightA;
      return satB - satA;
    });
  }

  // Sort grays by lightness
  grayColors.sort((colorA, colorB) => {
    const [, , lightA] = colorToHsl(colorA);
    const [, , lightB] = colorToHsl(colorB);
    return lightB - lightA;
  });

  return { hueBuckets, grayColors };
}

/**
 * Get a CSS color string from a packed color value.
 */
export function colorToCss(color: number): string {
  const [red, green, blue] = colorToRgb(color);
  // Map from our bit depth to 8-bit
  const red8 = Math.round((red * 255) / MaxChannelValue);
  const green8 = Math.round((green * 255) / MaxChannelValue);
  const blue8 = Math.round((blue * 255) / MaxChannelValue);
  return `rgb(${red8}, ${green8}, ${blue8})`;
}

/**
 * Get a display string for a color (e.g., "#RGB" format).
 */
export function colorToDisplayString(color: number): string {
  const [red, green, blue] = colorToRgb(color);
  return `#${red}${green}${blue}`;
}
