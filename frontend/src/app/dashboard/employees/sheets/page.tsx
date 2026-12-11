import { redirect } from "next/navigation";

export default function GoogleSheetsPage() {
  // The sheet importer now lives in each employee's Actions tab.
  redirect("/dashboard/employees");
}
