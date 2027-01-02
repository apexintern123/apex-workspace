/** The company's departments. Chosen on offer letters (compulsory), at approval and on the employee page. The designation is optional free text. */
export const DEPARTMENTS = ["Sales", "Field Sales", "Technical Field Operation", "HR", "Digital Marketing & Graphics", "AI", "Director"] as const;
/** Directors work across the whole company, so they need no single department. */
export const isDirector = (designation: string) => /^directors?$/i.test(designation.trim());
/** The company directors: their approval form is pre-filled with the designation "Director", and they need no offer letter. */
export const DIRECTOR_EMAILS = ["aniketwaghela1225@gmail.com", "tamberohan991@gmail.com"];
export type Department = (typeof DEPARTMENTS)[number];

/** Suggestions shown while typing a designation. The field stays free text and optional. */
export const COMMON_DESIGNATIONS = ["Director", "Head", "Employee", "Intern"];
export const DESIGNATIONS: Record<Department, string[]> = {
  Sales: ["Sales Executive", "Senior Sales Executive", "Sales Manager", "Senior Sales Manager", "Business Development Executive (BDE)", "Business Development Manager (BDM)", "Head of Sales", "Sales Director"],
  "Field Sales": ["Field Sales Executive", "Territory Sales Executive", "Area Sales Manager", "Territory Sales Manager", "Regional Sales Manager", "Field Sales Manager", "Head of Field Sales"],
  "Technical Field Operation": ["Technical Support Executive", "Technical Engineer", "Field Service Engineer", "Installation Engineer", "Automation Engineer", "Project Engineer", "Technical Operations Manager", "Project Manager", "Head of Technical Operations"],
  HR: ["HR Executive", "HR Assistant", "HR Generalist", "Talent Acquisition Executive", "HR Manager", "Senior HR Manager", "Head of Human Resources"],
  "Digital Marketing & Graphics": ["Graphic Designer", "Video Editor", "Social Media Executive", "Digital Marketing Executive", "Content Creator", "SEO Executive", "Digital Marketing Manager", "Creative Head", "Head of Marketing"],
  Director: ["Director"],
  AI: ["AI Intern", "AI Developer", "AI Engineer", "AI Application Developer", "Machine Learning Engineer", "AI Automation Specialist", "AI Solutions Architect", "AI Project Manager", "Head of AI & Technology"],
};
