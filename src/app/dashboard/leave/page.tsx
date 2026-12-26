import { redirect } from "next/navigation";

// Old address: leave now lives under Requests.
export default function LeaveRedirect() {
  redirect("/dashboard/requests?tab=leave");
}
