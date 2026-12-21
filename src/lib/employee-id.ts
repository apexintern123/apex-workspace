/** Employee IDs are handed out in approval order: EMP-001, EMP-002, ... EMP-999, EMP-1000. */
export const EMPLOYEE_ID_PREFIX = "EMP-";

export function formatEmployeeId(n: number): string {
  return `${EMPLOYEE_ID_PREFIX}${String(n).padStart(3, "0")}`;
}
