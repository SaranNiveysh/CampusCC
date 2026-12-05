import {
  PROVISIONAL_ACADEMIC_CONFIG,
  type AttendanceConfig,
} from "../config";
import { roundValue } from "../shared/rounding";
import { AcademicValidationError } from "../shared/types";
import {
  assertNonNegativeInteger,
  assertPositiveNumber,
  assertRange,
} from "../shared/validation";
import type {
  AttendancePercentageResult,
  AttendanceRecord,
  AttendanceRiskLevel,
  AttendanceRiskResult,
  AttendanceSimulationInput,
  AttendanceSimulationResult,
  ProjectedAttendanceResult,
  RecoveryClassesResult,
  SafeAbsencesResult,
} from "./types";

function normalizeRecord(record: AttendanceRecord) {
  const attendedUnits = assertNonNegativeInteger(
    record.attendedUnits,
    "attendedUnits"
  );
  const conductedUnits = assertNonNegativeInteger(
    record.conductedUnits,
    "conductedUnits"
  );
  const odUnits = assertNonNegativeInteger(record.odUnits ?? 0, "odUnits");
  const unitDurationHours = assertPositiveNumber(
    record.unitDurationHours ?? 1,
    "unitDurationHours"
  );

  if (attendedUnits > conductedUnits) {
    throw new AcademicValidationError(
      "INVALID_RANGE",
      `attendedUnits (${attendedUnits}) cannot exceed conductedUnits (${conductedUnits}).`,
      "attendedUnits"
    );
  }

  return { attendedUnits, conductedUnits, odUnits, unitDurationHours };
}

function resolveEffectiveCounts(
  attendedUnits: number,
  conductedUnits: number,
  odUnits: number,
  config: AttendanceConfig
) {
  switch (config.odPolicy) {
    case "separate_uncounted":
      return {
        effectiveAttended: attendedUnits,
        effectiveConducted: conductedUnits,
      };
    case "count_as_attended":
      return {
        effectiveAttended: Math.min(conductedUnits, attendedUnits + odUnits),
        effectiveConducted: conductedUnits,
      };
    case "count_as_excluded": {
      const effectiveConducted = Math.max(0, conductedUnits - odUnits);
      return {
        effectiveAttended: Math.min(effectiveConducted, attendedUnits),
        effectiveConducted,
      };
    }
  }
}

export function calculateAttendancePercentage(
  record: AttendanceRecord,
  config: AttendanceConfig = PROVISIONAL_ACADEMIC_CONFIG.attendance
): AttendancePercentageResult {
  const { attendedUnits, conductedUnits, odUnits, unitDurationHours } =
    normalizeRecord(record);

  const { effectiveAttended, effectiveConducted } = resolveEffectiveCounts(
    attendedUnits,
    conductedUnits,
    odUnits,
    config
  );

  const percentage =
    effectiveConducted === 0
      ? null
      : roundValue(
          (effectiveAttended / effectiveConducted) * 100,
          config.rounding.decimals,
          config.rounding.mode
        );

  return {
    percentage,
    effectiveAttendedUnits: effectiveAttended,
    effectiveConductedUnits: effectiveConducted,
    effectiveAttendedHours: roundValue(
      effectiveAttended * unitDurationHours,
      2,
      "half-up"
    ),
    effectiveConductedHours: roundValue(
      effectiveConducted * unitDurationHours,
      2,
      "half-up"
    ),
    odUnits,
    odHours: roundValue(odUnits * unitDurationHours, 2, "half-up"),
    odPolicyApplied: config.odPolicy,
    hasClasses: effectiveConducted > 0,
  };
}

export function calculateSafeAbsences(
  record: AttendanceRecord,
  config: AttendanceConfig = PROVISIONAL_ACADEMIC_CONFIG.attendance
): SafeAbsencesResult {
  const target = assertRange(
    config.targetPercentage,
    0,
    100,
    "targetPercentage"
  );
  const current = calculateAttendancePercentage(record, config);

  if (target === 0) {
    return {
      safeAbsences: null,
      isUnlimited: true,
      targetPercentage: target,
      currentPercentage: current.percentage,
      resultingPercentageAtLimit: current.percentage,
    };
  }

  if (current.effectiveConductedUnits === 0 || current.percentage === null) {
    return {
      safeAbsences: 0,
      isUnlimited: false,
      targetPercentage: target,
      currentPercentage: null,
      resultingPercentageAtLimit: null,
    };
  }

  const rawPct =
    (current.effectiveAttendedUnits / current.effectiveConductedUnits) * 100;
  if (rawPct + 1e-12 < target) {
    return {
      safeAbsences: 0,
      isUnlimited: false,
      targetPercentage: target,
      currentPercentage: current.percentage,
      resultingPercentageAtLimit: current.percentage,
    };
  }

  const maxExtraMisses = Math.max(
    0,
    Math.floor(
      (100 * current.effectiveAttendedUnits -
        target * current.effectiveConductedUnits +
        1e-9) /
        target
    )
  );

  const resultingPct = roundValue(
    (current.effectiveAttendedUnits /
      (current.effectiveConductedUnits + maxExtraMisses)) *
      100,
    config.rounding.decimals,
    config.rounding.mode
  );

  return {
    safeAbsences: maxExtraMisses,
    isUnlimited: false,
    targetPercentage: target,
    currentPercentage: current.percentage,
    resultingPercentageAtLimit: resultingPct,
  };
}

export function calculateRequiredRecoveryClasses(
  record: AttendanceRecord,
  config: AttendanceConfig = PROVISIONAL_ACADEMIC_CONFIG.attendance
): RecoveryClassesResult {
  const target = assertRange(
    config.targetPercentage,
    0,
    100,
    "targetPercentage"
  );
  const current = calculateAttendancePercentage(record, config);

  if (target === 0) {
    return {
      requiredClasses: 0,
      isPossible: true,
      targetPercentage: target,
      currentPercentage: current.percentage,
      resultingPercentageAfterRecovery: current.percentage,
    };
  }

  if (current.effectiveConductedUnits === 0) {
    return {
      requiredClasses: 1,
      isPossible: true,
      targetPercentage: target,
      currentPercentage: null,
      resultingPercentageAfterRecovery: 100,
    };
  }

  const rawPct =
    (current.effectiveAttendedUnits / current.effectiveConductedUnits) * 100;
  if (rawPct + 1e-12 >= target) {
    return {
      requiredClasses: 0,
      isPossible: true,
      targetPercentage: target,
      currentPercentage: current.percentage,
      resultingPercentageAfterRecovery: current.percentage,
    };
  }

  if (target === 100) {
    return {
      requiredClasses: null,
      isPossible: false,
      reason:
        "Cannot reach 100% attendance after one or more classes have been missed.",
      targetPercentage: target,
      currentPercentage: current.percentage,
      resultingPercentageAfterRecovery: null,
    };
  }

  const required = Math.max(
    0,
    Math.ceil(
      (target * current.effectiveConductedUnits -
        100 * current.effectiveAttendedUnits -
        1e-9) /
        (100 - target)
    )
  );

  const resultingPct = roundValue(
    ((current.effectiveAttendedUnits + required) /
      (current.effectiveConductedUnits + required)) *
      100,
    config.rounding.decimals,
    config.rounding.mode
  );

  return {
    requiredClasses: required,
    isPossible: true,
    targetPercentage: target,
    currentPercentage: current.percentage,
    resultingPercentageAfterRecovery: resultingPct,
  };
}

export function simulateAttendance(
  record: AttendanceRecord,
  simulation: AttendanceSimulationInput,
  config: AttendanceConfig = PROVISIONAL_ACADEMIC_CONFIG.attendance
): AttendanceSimulationResult {
  const current = calculateAttendancePercentage(record, config);
  const addAttended = assertNonNegativeInteger(
    simulation.additionalAttendedUnits ?? 0,
    "additionalAttendedUnits"
  );
  const addMissed = assertNonNegativeInteger(
    simulation.additionalMissedUnits ?? 0,
    "additionalMissedUnits"
  );
  const addOd = assertNonNegativeInteger(
    simulation.additionalOdUnits ?? 0,
    "additionalOdUnits"
  );

  const simulatedRecord: AttendanceRecord = {
    attendedUnits: record.attendedUnits + addAttended,
    conductedUnits: record.conductedUnits + addAttended + addMissed,
    odUnits: (record.odUnits ?? 0) + addOd,
    unitDurationHours: record.unitDurationHours,
  };

  const projected = calculateAttendancePercentage(simulatedRecord, config);
  const deltaPercentage =
    current.percentage !== null && projected.percentage !== null
      ? roundValue(
          projected.percentage - current.percentage,
          config.rounding.decimals,
          config.rounding.mode
        )
      : null;

  return {
    isProjection: true,
    current,
    projected,
    deltaPercentage,
  };
}

export function calculateProjectedAttendance(
  record: AttendanceRecord,
  remainingUnits: number,
  plannedAttendUnits: number,
  config: AttendanceConfig = PROVISIONAL_ACADEMIC_CONFIG.attendance
): ProjectedAttendanceResult {
  const remaining = assertNonNegativeInteger(remainingUnits, "remainingUnits");
  const plannedAttend = assertNonNegativeInteger(
    plannedAttendUnits,
    "plannedAttendUnits"
  );
  if (plannedAttend > remaining) {
    throw new AcademicValidationError(
      "INVALID_RANGE",
      `plannedAttendUnits (${plannedAttend}) cannot exceed remainingUnits (${remaining}).`,
      "plannedAttendUnits"
    );
  }

  const target = assertRange(
    config.targetPercentage,
    0,
    100,
    "targetPercentage"
  );
  const plannedMiss = remaining - plannedAttend;
  const sim = simulateAttendance(
    record,
    {
      additionalAttendedUnits: plannedAttend,
      additionalMissedUnits: plannedMiss,
    },
    config
  );

  return {
    isProjection: true,
    current: sim.current,
    projected: sim.projected,
    remainingUnits: remaining,
    plannedAttendUnits: plannedAttend,
    plannedMissUnits: plannedMiss,
    meetsTarget:
      sim.projected.percentage === null
        ? null
        : sim.projected.percentage + 1e-12 >= target,
    targetPercentage: target,
  };
}

export function classifyAttendanceRisk(
  record: AttendanceRecord,
  config: AttendanceConfig = PROVISIONAL_ACADEMIC_CONFIG.attendance
): AttendanceRiskResult {
  const target = assertRange(
    config.targetPercentage,
    0,
    100,
    "targetPercentage"
  );
  const buffer = assertRange(
    config.warningBufferPercentage,
    0,
    100,
    "warningBufferPercentage"
  );

  const current = calculateAttendancePercentage(record, config);
  const safe = calculateSafeAbsences(record, config);
  const recovery = calculateRequiredRecoveryClasses(record, config);

  if (current.percentage === null) {
    return {
      riskLevel: "insufficient_data",
      targetPercentage: target,
      currentPercentage: null,
      marginPercentage: null,
      safeAbsences: safe.safeAbsences,
      requiredRecoveryClasses: recovery.requiredClasses,
      odUnits: current.odUnits,
      odPolicyApplied: config.odPolicy,
    };
  }

  const rawPct =
    (current.effectiveAttendedUnits / current.effectiveConductedUnits) * 100;
  const margin = roundValue(
    rawPct - target,
    config.rounding.decimals,
    config.rounding.mode
  );

  let riskLevel: AttendanceRiskLevel;
  if (rawPct + 1e-12 < target) {
    riskLevel = "critical";
  } else if (rawPct + 1e-12 < target + buffer) {
    riskLevel = "warning";
  } else {
    riskLevel = "healthy";
  }

  return {
    riskLevel,
    targetPercentage: target,
    currentPercentage: current.percentage,
    marginPercentage: margin,
    safeAbsences: safe.safeAbsences,
    requiredRecoveryClasses: recovery.requiredClasses,
    odUnits: current.odUnits,
    odPolicyApplied: config.odPolicy,
  };
}
