import { redirect } from "next/navigation";

// Old address: expenses now live under Requests.
export default function ExpensesRedirect() {
  redirect("/dashboard/requests?tab=expense");
}
