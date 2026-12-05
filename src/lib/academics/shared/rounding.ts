import { AcademicValidationError, type RoundingMode } from "./types";

/**
 * Deterministic rounding helper that avoids common binary floating-point
 * drift (e.g. 1.005 * 100 = 100.49999999999999) via decimal scaling.
 */
export function roundValue(
  value: number,
  decimals: number,
  mode: RoundingMode = "half-up"
): number {
  if (!Number.isFinite(value)) {
    throw new AcademicValidationError(
      "INVALID_NUMBER",
      `Cannot round non-finite value: ${String(value)}`,
      "value"
    );
  }
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 10) {
    throw new AcademicValidationError(
      "INVALID_INTEGER",
      `Decimals must be an integer between 0 and 10, received ${decimals}`,
      "decimals"
    );
  }

  if (mode === "none") {
    return value;
  }

  if (Object.is(value, -0) || value === 0) {
    return 0;
  }

  const factor = 10 ** decimals;
  // Scale with slight epsilon correction for exact decimal halves in IEEE-754.
  const scaled = Number((value * factor).toPrecision(15));

  let roundedScaled: number;
  switch (mode) {
    case "half-up":
      roundedScaled =
        scaled >= 0 ? Math.floor(scaled + 0.5) : Math.ceil(scaled - 0.5);
      break;
    case "half-even": {
      const floorVal = Math.floor(scaled);
      const diff = scaled - floorVal;
      if (Math.abs(diff - 0.5) < 1e-12) {
        roundedScaled = floorVal % 2 === 0 ? floorVal : floorVal + 1;
      } else {
        roundedScaled = Math.round(scaled);
      }
      break;
    }
    case "floor":
      roundedScaled = Math.floor(scaled);
      break;
    case "ceil":
      roundedScaled = Math.ceil(scaled);
      break;
  }

  const result = roundedScaled / factor;
  return Object.is(result, -0) ? 0 : result;
}
