import { redirect } from "next/navigation";

// The History page was replaced by the calendar on the home screen. Old links still work.
export default function HistoryPage() {
  redirect("/dashboard");
}
