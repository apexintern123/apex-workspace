// EVERYTHING BELOW IS SAMPLE CONTENT. Replace the fields, documents, terms and quiz with the company's real ones.
// (The quiz answers live in server/answers.ts so they are never sent to the browser.)

export type DetailField = {
  key: string;
  label: string;
  type: "text" | "tel" | "date" | "textarea";
  required: boolean;
  hint?: string;
  /** Regular expression the value must match (checked on the server too). */
  pattern?: string;
  patternMessage?: string;
  upper?: boolean;
  /** Indian mobile number: spaces, dashes and a +91 or 0 in front are removed before checking. */
  mobile?: boolean;
};

export const DETAIL_FIELDS: DetailField[] = [
  { key: "fullName", label: "Full name (as on Aadhaar)", type: "text", required: true },
  { key: "phone", label: "Mobile number", type: "tel", required: true, mobile: true, hint: "10 digits", pattern: "^[6-9]\\d{9}$", patternMessage: "Enter a 10 digit mobile number" },
  { key: "dateOfBirth", label: "Date of birth", type: "date", required: true },
  { key: "address", label: "Current address", type: "textarea", required: true },
  { key: "emergencyName", label: "Emergency contact name", type: "text", required: true },
  { key: "emergencyPhone", label: "Emergency contact number", type: "tel", required: true, mobile: true, pattern: "^[6-9]\\d{9}$", patternMessage: "Enter a 10 digit mobile number" },
  { key: "aadhaarNumber", label: "Aadhaar number", type: "tel", required: true, hint: "12 digits", pattern: "^\\d{12}$", patternMessage: "Aadhaar is 12 digits, no spaces" },
  { key: "panNumber", label: "PAN number", type: "text", required: true, upper: true, pattern: "^[A-Z]{5}\\d{4}[A-Z]$", patternMessage: "PAN looks like ABCDE1234F" },
  { key: "bankName", label: "Bank name", type: "text", required: true },
  { key: "bankAccount", label: "Bank account number", type: "tel", required: true, pattern: "^\\d{9,18}$", patternMessage: "Enter 9 to 18 digits" },
  { key: "ifsc", label: "IFSC code", type: "text", required: true, upper: true, pattern: "^[A-Z]{4}0[A-Z0-9]{6}$", patternMessage: "IFSC looks like HDFC0001234" },
];

export type DocSpec = {
  key: string;
  label: string;
  hint: string;
  required: boolean;
  /** Typed fields the reviewer should compare against this document. */
  compare: string[];
};

export const DOCUMENTS: DocSpec[] = [
  { key: "aadhaar", label: "Aadhaar card", hint: "Front and back in one photo or PDF", required: true, compare: ["fullName", "aadhaarNumber", "dateOfBirth", "address"] },
  { key: "pan", label: "PAN card", hint: "Clear photo or PDF", required: true, compare: ["fullName", "panNumber", "dateOfBirth"] },
  { key: "photo", label: "Passport-size photo", hint: "Recent, plain background", required: true, compare: ["fullName"] },
  { key: "bank", label: "Bank passbook or cancelled cheque", hint: "Page showing name, account number and IFSC", required: true, compare: ["fullName", "bankName", "bankAccount", "ifsc"] },
  { key: "education", label: "Highest education certificate", hint: "Optional", required: false, compare: ["fullName"] },
];

/** Photos are shrunk on the phone; PDFs can't be, so they must be small. */
export const MAX_FILE_BYTES = 700 * 1024;
export const ALLOWED_MIME = ["image/jpeg", "image/png", "application/pdf"] as const;

export const TERMS_VERSION = "sample-v1";
export const TERMS_TITLE = "Terms and conditions of employment";
export const TERMS: { heading: string; body: string }[] = [
  { heading: "1. Working hours and attendance", body: "You must clock in and out every working day using the portal. Normal hours are 9:30 AM to 6:30 PM, Monday to Saturday. Arriving late more than 3 times in a month leads to salary deductions as set out in the payroll rules." },
  { heading: "2. Forgetting to clock out", body: "If you forget to clock out, the first time in a month is a warning. From the second time, half a day's pay is deducted unless HR waives it after you send a correction request." },
  { heading: "3. Leave", body: "Apply for leave in the portal before the day of leave. Leave is approved by HR and an administrator. Unapproved absence is unpaid." },
  { heading: "4. Salary advance", body: "A salary advance is available after 3 months of service, up to one month's salary. The full amount is deducted from the next month's salary." },
  { heading: "5. Confidentiality", body: "You will not share company, customer or product information with anyone outside the company, during or after your employment." },
  { heading: "6. Company property and conduct", body: "Take care of any equipment you are given and return it when you leave. Treat colleagues and customers with respect. Serious misconduct can lead to immediate termination." },
];

export type QuizQuestion = { question: string; options: string[] };
export const QUIZ: QuizQuestion[] = [
  { question: "What are the normal working hours?", options: ["8:00 AM to 5:00 PM", "9:30 AM to 6:30 PM, Monday to Saturday", "10:00 AM to 7:00 PM, Monday to Friday"] },
  { question: "What happens the first time in a month you forget to clock out?", options: ["Half a day's pay is cut", "Nothing at all", "It is a warning"] },
  { question: "When can you ask for a salary advance?", options: ["From the first day", "After 3 months of service", "After 1 year of service"] },
  { question: "How is a salary advance repaid?", options: ["In 6 monthly parts", "Cut in full from the next month's salary", "You pay it back in cash"] },
  { question: "Can you share customer information with people outside the company?", options: ["Yes, if they ask politely", "Only after you leave", "No, never"] },
];
