import { AcademicValidationError } from "./types";

export function assertFiniteNumber(value: number, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new AcademicValidationError(
      "INVALID_NUMBER",
      `${field} must be a finite number.`,
      field
    );
  }
  return value;
}

export function assertNonNegativeNumber(value: number, field: string): number {
  assertFiniteNumber(value, field);
  if (value < 0) {
    throw new AcademicValidationError(
      "NEGATIVE_VALUE",
      `${field} cannot be negative (received ${value}).`,
      field
    );
  }
  return value;
}

export function assertPositiveNumber(value: number, field: string): number {
  assertFiniteNumber(value, field);
  if (value <= 0) {
    throw new AcademicValidationError(
      "INVALID_RANGE",
      `${field} must be greater than 0 (received ${value}).`,
      field
    );
  }
  return value;
}

export function assertNonNegativeInteger(value: number, field: string): number {
  assertNonNegativeNumber(value, field);
  if (!Number.isInteger(value)) {
    throw new AcademicValidationError(
      "INVALID_INTEGER",
      `${field} must be a non-negative integer (received ${value}).`,
      field
    );
  }
  return value;
}

export function assertRange(
  value: number,
  min: number,
  max: number,
  field: string
): number {
  assertFiniteNumber(value, field);
  if (value < min || value > max) {
    throw new AcademicValidationError(
      "INVALID_RANGE",
      `${field} must be between ${min} and ${max} (received ${value}).`,
      field
    );
  }
  return value;
}
