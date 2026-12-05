# CampusCC — Deterministic Academic Calculation Engine

Pure, framework-independent TypeScript calculation modules under `src/lib/academics/`.

## 1. Module Architecture

- `src/lib/academics/shared/` — Rounding (`roundValue`), validation assertions, `AcademicValidationError`, `PredictionMetadata`.
- `src/lib/academics/config/` — Versioned, externalized `AcademicRuleConfig` (`PROVISIONAL_ACADEMIC_CONFIG`, `PROVISIONAL_GRADE_SCALE`, `createAcademicConfig`).
- `src/lib/academics/attendance/` — Attendance percentages, safe absences, recovery classes, simulations, projections, risk classification.
- `src/lib/academics/assessments/` — Assessment configuration validation, per-component contribution, weighted score, required target score.
- `src/lib/academics/grades/` — Score-to-grade mapping, semester GPA, cumulative CGPA, projected semester GPA.
- `src/lib/academics/predictions/` — Target marks prediction, grade/attendance scenario simulations, unified academic projection.

---

## 2. Configuration & Unverified VIT Chennai Rules

All default rules live in `PROVISIONAL_ACADEMIC_CONFIG` (`version: "0.1.0-provisional"`, `isProvisional: true`).

| Rule Area | Current Default | Status |
|---|---|---|
| **Attendance Threshold** | `75%` (configurable to `85%` or custom `0–100%`) | Configurable |
| **On-Duty (OD) Policy** | `"separate_uncounted"` (tracked separately in `odUnits` / `odHours`) | **Unverified** — VIT Chennai OD inclusion policy pending verification |
| **Assessment Weightages** | No hardcoded CAT/DA/FAT splits; caller passes `AssessmentComponentConfig[]` | **Unverified** — course-specific splits vary |
| **Grade Boundaries** | `PROVISIONAL_GRADE_SCALE` (`S=10` .. `F=0`) | **Unverified** — official relative/absolute cutoffs depend on cohort & regulations |
| **Rounding Policy** | `"half-up"` to `2` decimal places (configurable: `half-up`, `half-even`, `floor`, `ceil`, `none`) | Configurable |

---

## 3. Attendance Engine (`src/lib/academics/attendance/`)

### Function Signatures
- `calculateAttendancePercentage(record: AttendanceRecord, config?: AttendanceConfig): AttendancePercentageResult`
- `calculateSafeAbsences(record: AttendanceRecord, config?: AttendanceConfig): SafeAbsencesResult`
- `calculateRequiredRecoveryClasses(record: AttendanceRecord, config?: AttendanceConfig): RecoveryClassesResult`
- `simulateAttendance(record: AttendanceRecord, simulation: AttendanceSimulationInput, config?: AttendanceConfig): AttendanceSimulationResult`
- `calculateProjectedAttendance(record: AttendanceRecord, remainingUnits: number, plannedAttendUnits: number, config?: AttendanceConfig): ProjectedAttendanceResult`
- `classifyAttendanceRisk(record: AttendanceRecord, config?: AttendanceConfig): AttendanceRiskResult`

### Formula Definitions
- **Percentage:** $\text{pct} = \frac{\text{effectiveAttended}}{\text{effectiveConducted}} \times 100$ (returns `null` when `effectiveConducted === 0`).
- **Safe Absences ($T > 0$):** Largest integer $k \ge 0$ such that $\frac{A}{C + k} \ge \frac{T}{100}$:
  $$k = \max\left(0, \left\lfloor \frac{100A - TC}{T} \right\rfloor\right)$$
- **Required Recovery Classes ($0 < T < 100$):** Smallest integer $k \ge 0$ such that $\frac{A + k}{C + k} \ge \frac{T}{100}$:
  $$k = \max\left(0, \left\lceil \frac{TC - 100A}{100 - T} \right\rceil\right)$$
  When $T = 100$ and $A < C$, recovery is flagged `isPossible: false` (`requiredClasses: null`).
- **OD Handling:** `"separate_uncounted"` keeps `odUnits` out of `effectiveAttended` and `effectiveConducted`. Optional policies `"count_as_attended"` and `"count_as_excluded"` are supported via config.

---

## 4. Assessment Engine (`src/lib/academics/assessments/`)

### Function Signatures
- `validateAssessmentConfiguration(components: AssessmentComponentConfig[], expectedTotalWeightage?: number): AssessmentConfigValidationResult`
- `calculateAssessmentContribution(component: AssessmentComponentConfig, entry?: AssessmentScoreEntry, rounding?: RoundingPolicy): AssessmentContributionResult`
- `calculateWeightedScore(components: AssessmentComponentConfig[], entries: AssessmentScoreEntry[], options?): WeightedScoreResult`
- `calculateRequiredAssessmentScore(components: AssessmentComponentConfig[], entries: AssessmentScoreEntry[], targetComponentId: string, targetWeightedTotal: number, options?): RequiredAssessmentScoreResult`

### Formula & Missing-Mark Rules
- **Missing vs Zero:** `obtainedMarks === null | undefined` produces `status: "missing"`, `contribution: null`, and is **excluded** from `attemptedMaxWeightage`. `obtainedMarks === 0` is `status: "scored"` with `contribution: 0`.
- **Contribution:** $\text{contribution} = \frac{\text{obtainedMarks}}{\text{maxMarks}} \times \text{weightage}$.
- **Required Score:** $\text{requiredRawMarks} = \frac{\text{targetWeightedTotal} - \text{earnedOther}}{\text{targetWeightage}} \times \text{targetMaxMarks}$; flags `isAchievable: false` if exceeding `maxMarks`.

---

## 5. Grade & GPA Engine (`src/lib/academics/grades/`)

### Function Signatures
- `mapScoreToGrade(score: number, scale?: GradeScaleConfig): GradeMappingResult`
- `calculateSemesterGPA(courses: CourseGradeInput[], options?): SemesterGpaResult`
- `calculateCGPA(semesters: HistoricalSemesterInput[], options?): CgpaResult`
- `projectSemesterGPA(courses: CourseGradeInput[], options?): ProjectedSemesterGpaResult`

### Rules & Limitations
- Only `"completed"` courses with `credits > 0` and a valid `score` or `gradePoint` enter the GPA denominator.
- `"in_progress"`, `"excluded"`, and `"repeated"` courses are reported explicitly by ID and never silently treated as `0`.
- Returns `gpa: null` / `cgpa: null` when total attempted credits are `0`.

---

## 6. Prediction Engine (`src/lib/academics/predictions/`)

### Function Signatures
- `predictTargetMarks(input: TargetMarksPredictionInput, config?: AcademicRuleConfig): TargetMarksPrediction`
- `simulateGradeOutcomes(scenarios: GradeOutcomeScenario[], config?: AcademicRuleConfig, lastSyncedAt?: string | null): GradeOutcomeSimulation[]`
- `simulateAttendanceScenarios(record: AttendanceRecord, scenarios: NamedAttendanceScenario[], config?: AcademicRuleConfig, lastSyncedAt?: string | null): AttendanceScenarioResult[]`
- `generateAcademicProjection(input: AcademicProjectionInput, config?: AcademicRuleConfig): AcademicProjection`

Every prediction returns `meta: PredictionMetadata` with `isProjection: true`, `isGuaranteed: false`, `assumptions[]`, `limitations[]`, `confidence`, `confidenceReason`, `configVersion`, `isProvisionalConfig`, and `lastSyncedAt`.

---

## 7. Validation Behaviour

All invalid inputs (non-finite numbers, negative counts, `attendedUnits > conductedUnits`, `obtainedMarks > maxMarks`, non-integer attendance units, duplicate IDs, out-of-range scores/thresholds, empty grade scales) throw `AcademicValidationError` with a machine-readable `code` and `field`.
