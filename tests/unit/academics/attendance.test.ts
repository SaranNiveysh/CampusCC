import { describe, expect, it } from "vitest";
import {
  AcademicValidationError,
  PROVISIONAL_ACADEMIC_CONFIG,
  calculateAttendancePercentage,
  calculateProjectedAttendance,
  calculateRequiredRecoveryClasses,
  calculateSafeAbsences,
  classifyAttendanceRisk,
  createAcademicConfig,
  simulateAttendance,
} from "@/lib/academics";

describe("Attendance Calculation Engine", () => {
  it("calculates percentage and hours with varying unit durations", () => {
    const result = calculateAttendancePercentage({
      attendedUnits: 9,
      conductedUnits: 12,
      odUnits: 2,
      unitDurationHours: 2,
    });

    expect(result.percentage).toBe(75);
    expect(result.effectiveAttendedUnits).toBe(9);
    expect(result.effectiveConductedUnits).toBe(12);
    expect(result.effectiveAttendedHours).toBe(18);
    expect(result.effectiveConductedHours).toBe(24);
    expect(result.odUnits).toBe(2);
    expect(result.odHours).toBe(4);
    expect(result.odPolicyApplied).toBe("separate_uncounted");
  });

  it("handles zero conducted classes without NaN", () => {
    const result = calculateAttendancePercentage({
      attendedUnits: 0,
      conductedUnits: 0,
    });
    expect(result.percentage).toBeNull();
    expect(result.hasClasses).toBe(false);

    const risk = classifyAttendanceRisk({
      attendedUnits: 0,
      conductedUnits: 0,
    });
    expect(risk.riskLevel).toBe("insufficient_data");
    expect(risk.currentPercentage).toBeNull();
  });

  it("keeps OD separate by default and supports configurable OD policies", () => {
    const record = { attendedUnits: 14, conductedUnits: 20, odUnits: 2 };

    const separate = calculateAttendancePercentage(record);
    expect(separate.percentage).toBe(70);
    expect(separate.odUnits).toBe(2);

    const counted = calculateAttendancePercentage(record, {
      ...PROVISIONAL_ACADEMIC_CONFIG.attendance,
      odPolicy: "count_as_attended",
    });
    expect(counted.percentage).toBe(80);

    const excluded = calculateAttendancePercentage(record, {
      ...PROVISIONAL_ACADEMIC_CONFIG.attendance,
      odPolicy: "count_as_excluded",
    });
    expect(excluded.percentage).toBe(77.78);
  });

  it("supports configurable thresholds (75%, 85%, custom)", () => {
    const record = { attendedUnits: 34, conductedUnits: 40 }; // 85%

    const at75 = calculateSafeAbsences(record, {
      ...PROVISIONAL_ACADEMIC_CONFIG.attendance,
      targetPercentage: 75,
    });
    expect(at75.safeAbsences).toBe(5); // 34/45 = 75.56%, 34/46 = 73.91%

    const at85 = calculateSafeAbsences(record, {
      ...PROVISIONAL_ACADEMIC_CONFIG.attendance,
      targetPercentage: 85,
    });
    expect(at85.safeAbsences).toBe(0);

    const at80 = calculateSafeAbsences(record, {
      ...PROVISIONAL_ACADEMIC_CONFIG.attendance,
      targetPercentage: 80,
    });
    expect(at80.safeAbsences).toBe(2); // 34/42 = 80.95%, 34/43 = 79.07%
  });

  it("handles impossible 100% recovery cleanly", () => {
    const recovery = calculateRequiredRecoveryClasses(
      { attendedUnits: 9, conductedUnits: 10 },
      {
        ...PROVISIONAL_ACADEMIC_CONFIG.attendance,
        targetPercentage: 100,
      }
    );
    expect(recovery.isPossible).toBe(false);
    expect(recovery.requiredClasses).toBeNull();
  });

  it("distinguishes current attendance from simulated and projected attendance", () => {
    const record = { attendedUnits: 15, conductedUnits: 20 }; // 75%
    const sim = simulateAttendance(record, {
      additionalAttendedUnits: 2,
      additionalMissedUnits: 2,
      additionalOdUnits: 1,
    });
    expect(sim.isProjection).toBe(true);
    expect(sim.current.percentage).toBe(75);
    expect(sim.projected.percentage).toBe(70.83); // 17 / 24
    expect(sim.deltaPercentage).toBe(-4.17);

    const proj = calculateProjectedAttendance(record, 10, 8);
    expect(proj.projected.percentage).toBe(76.67); // 23 / 30
    expect(proj.meetsTarget).toBe(true);
  });

  it("validates invalid inputs", () => {
    expect(() =>
      calculateAttendancePercentage({ attendedUnits: 11, conductedUnits: 10 })
    ).toThrow(AcademicValidationError);

    expect(() =>
      calculateAttendancePercentage({ attendedUnits: -1, conductedUnits: 10 })
    ).toThrow(AcademicValidationError);

    expect(() =>
      calculateAttendancePercentage({ attendedUnits: 1.5, conductedUnits: 10 })
    ).toThrow(AcademicValidationError);

    const custom = createAcademicConfig({
      attendance: { targetPercentage: 105 },
    });
    expect(() =>
      calculateSafeAbsences({ attendedUnits: 5, conductedUnits: 10 }, custom.attendance)
    ).toThrow(AcademicValidationError);
  });

  it("property-style: safeAbsences and requiredRecovery satisfy exact threshold invariants", () => {
    const targets = [75, 80, 85, 90];
    for (const target of targets) {
      const cfg = {
        ...PROVISIONAL_ACADEMIC_CONFIG.attendance,
        targetPercentage: target,
      };
      for (let conducted = 1; conducted <= 30; conducted += 3) {
        for (let attended = 0; attended <= conducted; attended += 2) {
          const rec = { attendedUnits: attended, conductedUnits: conducted };
          const safe = calculateSafeAbsences(rec, cfg);
          if (safe.safeAbsences !== null && safe.safeAbsences > 0) {
            const atLimit = (attended / (conducted + safe.safeAbsences)) * 100;
            const pastLimit =
              (attended / (conducted + safe.safeAbsences + 1)) * 100;
            expect(atLimit).toBeGreaterThanOrEqual(target - 1e-9);
            expect(pastLimit).toBeLessThan(target);
          }

          const recovery = calculateRequiredRecoveryClasses(rec, cfg);
          if (recovery.isPossible && recovery.requiredClasses !== null) {
            const atRec =
              ((attended + recovery.requiredClasses) /
                (conducted + recovery.requiredClasses)) *
              100;
            expect(atRec).toBeGreaterThanOrEqual(target - 1e-9);
            if (recovery.requiredClasses > 0) {
              const beforeRec =
                ((attended + recovery.requiredClasses - 1) /
                  (conducted + recovery.requiredClasses - 1)) *
                100;
              expect(beforeRec).toBeLessThan(target);
            }
          }
        }
      }
    }
  });
});
