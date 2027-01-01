// EVERYTHING BELOW IS SAMPLE CONTENT. Replace the fields, documents, terms and quiz with the company's real ones.
// (The quiz answers live in server/answers.ts so they are never sent to the browser.)

export type DetailField = {
  key: string;
  label: string;
  type: "text" | "tel" | "date" | "textarea" | "select";
  /** For type "select". */
  options?: { value: string; label: string }[];
  /** Shows a "same as ..." tick; when ticked, this field takes the value of the named field. */
  sameAs?: { key: string; label: string };
  required: boolean;
  hint?: string;
  /** Regular expression the value must match (checked on the server too). */
  pattern?: string;
  patternMessage?: string;
  upper?: boolean;
  /** Indian mobile number: spaces, dashes and a +91 or 0 in front are removed before checking. */
  mobile?: boolean;
  /** Only asked (and required) when another field has this value. Otherwise it is left empty. */
  when?: { key: string; value: string };
  /** Shortest accepted answer, for free-text explanations. */
  minChars?: number;
};

/** Does this field apply, given the answers so far? */
export const fieldApplies = (f: { when?: { key: string; value: string } }, details: Record<string, string> | null | undefined) =>
  !f.when || (details?.[f.when.key] ?? "") === f.when.value;

export const DETAIL_FIELDS: DetailField[] = [
  { key: "fullName", label: "Full name (as on Aadhaar)", type: "text", required: true },
  { key: "phone", label: "Mobile number", type: "tel", required: true, mobile: true, hint: "10 digits", pattern: "^[6-9]\\d{9}$", patternMessage: "Enter a 10 digit mobile number" },
  { key: "dateOfBirth", label: "Date of birth", type: "date", required: true },
  { key: "address", label: "Current address", type: "textarea", required: true },
  { key: "aadhaarAddress", label: "Address on your Aadhaar card", type: "textarea", required: true, sameAs: { key: "address", label: "Same as my current address" } },
  { key: "motherName", label: "Mother's name", type: "text", required: true },
  { key: "motherPhone", label: "Mother's mobile number", type: "tel", required: true, mobile: true, hint: "10 digits", pattern: "^[6-9]\\d{9}$", patternMessage: "Enter a 10 digit mobile number" },
  { key: "fatherName", label: "Father's name", type: "text", required: true },
  { key: "fatherPhone", label: "Father's mobile number", type: "tel", required: true, mobile: true, hint: "10 digits", pattern: "^[6-9]\\d{9}$", patternMessage: "Enter a 10 digit mobile number" },
  {
    key: "experience",
    label: "Work experience",
    type: "select",
    required: true,
    options: [
      { value: "fresher", label: "Fresher (no previous job)" },
      { value: "experienced", label: "I have worked before" },
    ],
    pattern: "^(fresher|experienced)$",
    patternMessage: "Choose one",
  },
  {
    key: "hasBank",
    label: "Do you have a bank account?",
    type: "select",
    required: true,
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No, I don't have one yet" },
    ],
    pattern: "^(yes|no)$",
    patternMessage: "Choose one",
  },
  { key: "bankName", label: "Bank name", type: "text", required: true, when: { key: "hasBank", value: "yes" } },
  { key: "bankAccount", label: "Bank account number", type: "tel", required: true, pattern: "^\\d{9,18}$", patternMessage: "Enter 9 to 18 digits", when: { key: "hasBank", value: "yes" } },
  { key: "ifsc", label: "IFSC code", type: "text", required: true, upper: true, pattern: "^[A-Z]{4}0[A-Z0-9]{6}$", patternMessage: "IFSC looks like HDFC0001234", when: { key: "hasBank", value: "yes" } },
  {
    key: "noBankReason",
    label: "Why no bank account, and when will you have one?",
    hint: "Your salary can be paid in cash or UPI until then",
    type: "textarea",
    required: true,
    minChars: 10,
    when: { key: "hasBank", value: "no" },
  },
];

export type DocSpec = {
  key: string;
  label: string;
  hint: string;
  required: boolean;
  /** Typed fields the reviewer should compare against this document. */
  compare: string[];
  /** Only for people who said they have worked before. They upload it, or explain why they can't (the admin decides). */
  experienceOnly?: boolean;
  /** Only asked when another detail has this value (e.g. the passbook only if they have a bank account). */
  when?: { key: string; value: string };
};

/** Is this document asked of this person? */
export const documentApplies = (d: { experienceOnly?: boolean; when?: { key: string; value: string } }, details: Record<string, string> | null | undefined) =>
  (!d.experienceOnly || details?.experience === "experienced") && fieldApplies(d, details);

export const DOCUMENTS: DocSpec[] = [
  { key: "aadhaar", label: "Aadhaar card", hint: "Front and back in one photo or PDF", required: true, compare: ["fullName", "dateOfBirth", "aadhaarAddress"] },
  { key: "pan", label: "PAN card", hint: "Clear photo or PDF", required: true, compare: ["fullName", "dateOfBirth"] },
  { key: "photo", label: "Passport-size photo", hint: "Recent, plain background", required: true, compare: ["fullName"] },
  { key: "bank", label: "Bank passbook or cancelled cheque", hint: "Page showing name, account number and IFSC", required: true, compare: ["fullName", "bankName", "bankAccount", "ifsc"], when: { key: "hasBank", value: "yes" } },
  { key: "education", label: "Highest education certificate", hint: "Optional", required: false, compare: ["fullName"] },
  { key: "prev_offer", label: "Previous job: offer letter", hint: "From your last employer", required: true, experienceOnly: true, compare: ["fullName"] },
  { key: "prev_experience", label: "Previous job: experience / relieving letter", hint: "From your last employer", required: true, experienceOnly: true, compare: ["fullName"] },
  { key: "prev_salary", label: "Previous job: last salary slip", hint: "Your most recent one", required: true, experienceOnly: true, compare: ["fullName"] },
];

/** The shortest reason accepted when someone can't provide a previous-job document. */
export const MIN_REASON_CHARS = 10;

/** Photos are shrunk on the phone; PDFs can't be, so they must be small. */
export const MAX_FILE_BYTES = 700 * 1024;
export const ALLOWED_MIME = ["image/jpeg", "image/png", "application/pdf"] as const;

// The company's Employee Rules & Regulations 2027 (see src/assets/employee-rules-2027.pdf). Change the version when the text changes.
export const TERMS_VERSION = "rules-2027-v1";
export const TERMS_TITLE = "Employee Rules & Regulations 2027";
export const TERMS: { heading: string; points: string[] }[] = [
  {
    heading: "1. Working days and office timings",
    points: [
      "Monday to Friday: 10:00 AM to 6:30 PM, with a 45-minute lunch break and a 30-minute tea break (75 minutes in total).",
      "Saturday: 10:00 AM to 2:00 PM, a half-day. Sunday is the fixed weekly off.",
      "Be present and ready to start at 10:00 AM on weekdays and Saturdays. Reporting after the start time may be recorded as late.",
      "Take breaks at the time your reporting manager says, and return promptly. Do not extend breaks without approval.",
      "Work on a weekly off or a public holiday needs prior authorisation and is compensated or adjusted as the law requires.",
      "Legal limits on working hours, rest and overtime override this schedule.",
    ],
  },
  {
    heading: "2. Attendance and punctuality",
    points: [
      "Clocking in and out in the company attendance app is compulsory every working day, including Saturdays and approved field work.",
      "Never ask someone else to mark your attendance, share your login, or change attendance records.",
      "Report a missed punch, app failure, site visit or official duty outside the office to your manager and HR promptly, with details.",
      "Late arrival, early departure, absence or long breaks must be explained and recorded through the proper process.",
      "Repeated irregularities may lead to counselling, written warnings or other fair action after review.",
    ],
  },
  {
    heading: "3. Dress code and presentation",
    points: [
      "Clean, neat, modest and professional clothing is compulsory on all working days. Neat Indian traditional and ethnic wear is fully acceptable.",
      "Men: formal shirt with trousers, collared shirt with chinos, blazer or suit, or a neat kurta with trousers. Clean, professional footwear.",
      "Women: formal kurta with trousers or leggings, salwar-kameez, saree, formal suit, modest dress, or formal top with trousers or skirt. Clean, professional footwear.",
      "Clothes must be clean, ironed and well fitted, with neat grooming.",
      "Not permitted: sleeveless vests, beachwear, shorts, torn or distressed clothing, offensive slogans, transparent or excessively revealing clothing, very casual slippers or dirty footwear.",
      "Client meetings and events: dress formally for the occasion. Site visits and installation: practical clothing, closed-toe shoes, and safety shoes, helmet, gloves or other protective equipment wherever required.",
      "A first dress-code concern is normally handled with a reminder. Repeated non-compliance may lead to a written warning after you have had a chance to explain.",
    ],
  },
  {
    heading: "4. Workplace conduct",
    points: [
      "Treat colleagues, customers, suppliers and visitors with courtesy and respect. Abusive language, shouting, intimidation, bullying and disruptive behaviour are prohibited.",
      "Keep your workstation and common areas clean. Eat only in designated areas.",
      "Limit personal phone use to breaks and urgent matters. Avoid loud calls and videos at workstations.",
      "Follow reasonable instructions from authorised managers and respect reporting lines.",
      "Do not sleep, gamble, use intoxicants or do anything unlawful or unsafe on company premises or during official duty.",
      "Smoking or vaping is prohibited inside the office and wherever the law or site rules prohibit it.",
    ],
  },
  {
    heading: "5. Company systems, data and confidentiality",
    points: [
      "Use company devices, software, email, internet, passwords and records responsibly and only for authorised work.",
      "Do not install unapproved software, share passwords, access unauthorised files or connect unsafe devices.",
      "Customer details, quotations, pricing, project drawings, technical information, vendor terms, employee records and business plans are confidential.",
      "Do not copy, publish, disclose, sell or pass on confidential information. Report any suspected loss or disclosure immediately.",
      "Confidentiality continues after your employment ends, to the extent the law and valid agreements allow.",
    ],
  },
  {
    heading: "6. Client handling, sales and approvals",
    points: [
      "Give customers accurate information. Do not make false or unauthorised promises about pricing, delivery, installation, specifications, warranty or service timelines.",
      "Discounts, credit periods, special pricing, refunds and commercial commitments need approval from an authorised person.",
      "Never ask customers to pay into a personal bank account or collect company money through personal channels. Use approved company payment channels only.",
      "Pass customer complaints and escalations to the responsible team without delay.",
      "Do not divert company customers, dealers, suppliers or business opportunities for personal gain.",
    ],
  },
  {
    heading: "7. Company property, inventory and assets",
    points: [
      "Use company laptops, phones, tools, samples, documents, keys, ID cards and access carefully and only for authorised purposes.",
      "Do not take or transfer company property, inventory or samples without approval and an issue record.",
      "Report loss, damage, malfunction or suspected theft promptly. Deliberate damage, theft, fraud or misuse may lead to investigation and disciplinary or legal action.",
      "Return all company assets, records and access when asked or when you leave. Any recovery for proven loss follows an evidence-based procedure and the law. Arbitrary deductions are not allowed.",
    ],
  },
  {
    heading: "8. Leave",
    points: [
      "Casual leave: 8 paid days per calendar year, credited 2 days each quarter. Unused casual leave lapses at year-end, subject to law.",
      "Earned or privilege leave: for qualifying employees, 1 day for every 20 days worked in the previous year (240 or more days completed), credited the following year, as per law.",
      "Sick leave: 6 paid days per calendar year, pro-rated for part-year service. HR may ask for a medical certificate for more than 2 consecutive working days.",
      "Maternity benefit is as the Maternity Benefit Act provides for eligible women employees. The company will not deny or reduce it.",
      "Request planned leave through the HR process and get approval before it begins. For planned earned leave, apply at least 15 days ahead where practicable.",
      "Report sickness or emergency absence to your manager and HR as early as you can. Do not assume leave is approved just because you applied.",
    ],
  },
  {
    heading: "9. Permission, early departure and field duty",
    points: [
      "Get your manager's approval before leaving the premises during working hours or leaving early, and record the movement as required.",
      "Field visits, site inspections and client meetings must be assigned or approved. Record field attendance and submit visit reports, photographs, measurements and client feedback.",
      "Follow site safety instructions, use required protective equipment, and report accidents, hazards, disputes and technical incidents promptly.",
      "Travel claims must be genuine, backed by bills or receipts, and submitted on time. Personal expenses are not reimbursable.",
    ],
  },
  {
    heading: "10. Social media and representing the company",
    points: [
      "Only authorised people may post official company announcements or run official company accounts.",
      "Do not post confidential information, customer details, internal documents or non-public project information on personal or public platforms.",
      "Use company logos, product photos, customer photos and project videos only with proper permission.",
      "Do not present yourself as a company spokesperson or make commitments for the company without authority.",
    ],
  },
  {
    heading: "11. Respectful workplace, harassment and complaints",
    points: [
      "Sexual harassment, bullying, intimidation, discrimination, threats, violence, unwanted personal advances and retaliation for good-faith complaints are prohibited.",
      "Complaints are handled promptly, fairly and confidentially, and everyone involved gets a fair chance to be heard.",
      "Sexual harassment complaints are handled under the POSH Act through the Internal Committee or other required mechanism.",
      "No one is penalised for making a complaint in good faith.",
    ],
  },
  {
    heading: "12. Performance and disciplinary process",
    points: [
      "Performance may be reviewed against attendance, task completion, quality, productivity, customer feedback, teamwork and role targets.",
      "Managers set expectations, give feedback and allow reasonable time to improve. A documented improvement plan may be used.",
      "Alleged violations are judged on seriousness, frequency, evidence and explanation, and you get a fair chance to respond.",
      "Late arrival or missed punch: reminder, correction request or counselling first; written warning and attendance review if repeated.",
      "Dress-code or break-time violation: reminder or counselling first; written warning after review if repeated.",
      "Unauthorised absence or leaving early: explanation and attendance review first; further proportionate action after review if repeated.",
      "Negligence or incomplete work: feedback and coaching first; an improvement plan or warning if repeated.",
      "False records, data leakage or serious misconduct: formal investigation, then major action including termination or legal action where justified.",
      "No arbitrary fixed fine or automatic salary deduction is imposed. Any recovery or deduction must be lawful, backed by evidence and follow the proper procedure.",
    ],
  },
  {
    heading: "13. Resignation, notice period and handover",
    points: [
      "Submit your resignation in writing to HR or authorised management.",
      "The standard notice period is 30 calendar days, unless your appointment letter or the law says otherwise.",
      "Management may waive or shorten the notice period in writing. Any notice pay or recovery must be allowed by your employment terms and the law.",
      "Hand over active client matters, quotations, projects, records, assets and access credentials in an orderly way.",
      "Final wages, statutory dues and service documents are processed within the legal timelines.",
    ],
  },
  {
    heading: "14. Policy administration and acknowledgement",
    points: [
      "Management may issue reasonable written instructions and update this policy going forward. No update removes accrued legal or contractual entitlements.",
      "If any rule conflicts with the law, the law prevails.",
      "By ticking \"I agree\", you confirm that you have received and read these Employee Rules & Regulations and agree to follow them, subject to the law and your employment terms.",
    ],
  },
];

export type QuizQuestion = { question: string; options: string[] };
export const QUIZ: QuizQuestion[] = [
  { question: "What are the office timings from Monday to Friday?", options: ["9:30 AM to 6:00 PM", "10:00 AM to 6:30 PM", "10:00 AM to 2:00 PM"] },
  { question: "Who is allowed to mark your attendance?", options: ["Only you, never anyone else", "A colleague, if you are busy", "Your manager, on your behalf"] },
  { question: "Can you share customer details or quotations with people outside the company?", options: ["Yes, if the person asks politely", "Only after you leave the company", "No, this information is confidential"] },
];
