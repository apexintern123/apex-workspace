"use client";

import { useId, useState } from "react";
import { COMMON_DESIGNATIONS, DEPARTMENTS, DESIGNATIONS, type Department } from "@/lib/org";
import { input } from "./styles";

/** Department (dropdown) and designation (typeable, with suggestions for the chosen department). */
export function OrgFields({
  department = "",
  designation = "",
  departmentRequired = true,
  nameDepartment = "department",
  nameDesignation = "designation",
}: {
  department?: string;
  designation?: string;
  departmentRequired?: boolean;
  nameDepartment?: string;
  nameDesignation?: string;
}) {
  const [dept, setDept] = useState(department);
  const listId = useId();
  const suggestions = [...(DESIGNATIONS[dept as Department] ?? []), ...COMMON_DESIGNATIONS];
  return (
    <>
      <label className="text-sm text-slate-600">
        Department{departmentRequired ? "" : " (optional)"}
        <select name={nameDepartment} required={departmentRequired} value={dept} onChange={(e) => setDept(e.target.value)} className={`${input} mt-1`}>
          <option value="" disabled={departmentRequired}>
            {departmentRequired ? "Choose a department" : "None"}
          </option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm text-slate-600">
        Designation (optional)
        <input name={nameDesignation} list={listId} autoComplete="off" defaultValue={designation} maxLength={80} className={`${input} mt-1`} />
        <datalist id={listId}>
          {suggestions.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      </label>
    </>
  );
}
