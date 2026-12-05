import { describe, expect, it } from "vitest";
import {
  AcademicValidationError,
  PROVISIONAL_GRADE_SCALE,
  calculateCGPA,
  calculateSemesterGPA,
  mapScoreToGrade,
  projectSemesterGPA,
  roundValue,
  type CourseGradeInput,
  type GradeScaleConfig,
} from "@/lib/academics";

describe("Grade, GPA & Rounding Engine", () => {
  it("handles IEEE-754 floating-point rounding deterministically", () => {
    expect(roundValue(1.005, 2, "half-up")).toBe(1.01);
    expect(roundValue(2.5, 0, "half-even")).toBe(2);
    expect(roundValue(3.5, 0, "half-even")).toBe(4);
    expect(roundValue(8.999, 2, "floor")).toBe(8.99);
    expect(roundValue(8.001, 2, "ceil")).toBe(8.01);
  });

  it("maps scores using externalized provisional or custom grade scales", () => {
    const provisional = mapScoreToGrade(92, PROVISIONAL_GRADE_SCALE);
    expect(provisional.letter).toBe("S");
    expect(provisional.gradePoint).toBe(10);
    expect(provisional.isProvisional).toBe(true);

    const customScale: GradeScaleConfig = {
      id: "verified-custom-v1",
      label: "Custom Verified Scale",
      isProvisional: false,
      boundaries: [
        { letter: "A+", minScore: 85, maxScore: 100, gradePoint: 10, passing: true },
        { letter: "B", minScore: 0, maxScore: 84.99, gradePoint: 8, passing: true },
      ],
    };
    const custom = mapScoreToGrade(86, customScale);
    expect(custom.letter).toBe("A+");
    expect(custom.isProvisional).toBe(false);
  });

  it("calculates credit-weighted semester GPA and excludes incomplete/excluded/repeated courses", () => {
    const courses: CourseGradeInput[] = [
      { courseId: "CSE1001", credits: 4, status: "completed", gradePoint: 10 },
      { courseId: "MAT1001", credits: 3, status: "completed", gradePoint: 8 },
      { courseId: "PHY1001", credits: 3, status: "in_progress" },
      { courseId: "HUM1001", credits: 2, status: "excluded", gradePoint: 5 },
      { courseId: "ENG1001", credits: 2, status: "repeated", gradePoint: 6 },
      { courseId: "AUD1001", credits: 0, status: "completed", gradePoint: 10 },
    ];

    const sem = calculateSemesterGPA(courses);
    // (4*10 + 3*8) / (4 + 3) = 64 / 7 = 9.1428... -> 9.14
    expect(sem.gpa).toBe(9.14);
    expect(sem.totalCreditsAttempted).toBe(7);
    expect(sem.isCompleteSemester).toBe(false);
    expect(sem.inProgressCourseIds).toEqual(["PHY1001"]);
    expect(sem.excludedCourseIds).toEqual(["HUM1001"]);
    expect(sem.repeatedCourseIds).toEqual(["ENG1001"]);
    expect(sem.isProvisional).toBe(true);
  });

  it("calculates cumulative CGPA across historical semesters and projects in-progress GPA", () => {
    const cgpa = calculateCGPA([
      {
        semesterId: "sem-1",
        completedCredits: 20,
        earnedGradePoints: 180,
        isComplete: true,
      },
      {
        semesterId: "sem-2",
        courses: [
          { courseId: "C1", credits: 4, status: "completed", gradePoint: 10 },
          { courseId: "C2", credits: 4, status: "in_progress", projectedGradePoint: 9 },
        ],
      },
    ]);

    // 180 + 40 = 220 points across 24 completed credits = 9.17
    expect(cgpa.cgpa).toBe(9.17);
    expect(cgpa.totalCredits).toBe(24);
    expect(cgpa.incompleteSemesterIds).toEqual(["sem-2"]);

    const projected = projectSemesterGPA([
      { courseId: "C1", credits: 4, status: "completed", gradePoint: 10 },
      { courseId: "C2", credits: 4, status: "in_progress", projectedGradePoint: 9 },
    ]);
    expect(projected.isProjection).toBe(true);
    expect(projected.currentGpa).toBe(10);
    expect(projected.projectedGpa).toBe(9.5);
  });

  it("rejects out-of-range scores", () => {
    expect(() => mapScoreToGrade(105)).toThrow(AcademicValidationError);
    expect(() => mapScoreToGrade(-1)).toThrow(AcademicValidationError);
  });
});
