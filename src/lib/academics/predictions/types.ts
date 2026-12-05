import type {
  AssessmentComponentConfig,
  AssessmentScoreEntry,
  RequiredAssessmentScoreResult,
  WeightedScoreResult,
} from "../assessments/types";
import type {
  AttendanceRecord,
  AttendanceRiskResult,
  AttendanceSimulationInput,
  AttendanceSimulationResult,
} from "../attendance/types";
import type {
  CourseGradeInput,
  ProjectedSemesterGpaResult,
} from "../grades/types";
import type { PredictionMetadata } from "../shared/types";

export interface TargetMarksPredictionInput {
  components: AssessmentComponentConfig[];
  entries: AssessmentScoreEntry[];
  targetComponentId: string;
  targetWeightedTotal: number;
  lastSyncedAt?: string | null;
}

export interface TargetMarksPrediction {
  result: RequiredAssessmentScoreResult;
  meta: PredictionMetadata;
}

export interface GradeOutcomeScenario {
  scenarioId: string;
  label: string;
  courses: CourseGradeInput[];
}

export interface GradeOutcomeSimulation {
  scenarioId: string;
  label: string;
  projection: ProjectedSemesterGpaResult;
  meta: PredictionMetadata;
}

export interface NamedAttendanceScenario {
  scenarioId: string;
  label: string;
  input: AttendanceSimulationInput;
}

export interface AttendanceScenarioResult {
  scenarioId: string;
  label: string;
  simulation: AttendanceSimulationResult;
  meta: PredictionMetadata;
}

export interface AcademicProjectionInput {
  attendance?: AttendanceRecord;
  assessments?: {
    components: AssessmentComponentConfig[];
    entries: AssessmentScoreEntry[];
  };
  courses?: CourseGradeInput[];
  lastSyncedAt?: string | null;
}

export interface AcademicProjection {
  attendanceRisk: AttendanceRiskResult | null;
  weightedMarks: WeightedScoreResult | null;
  semesterGpaProjection: ProjectedSemesterGpaResult | null;
  meta: PredictionMetadata;
}
