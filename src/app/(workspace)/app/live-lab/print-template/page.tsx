import {loadSystemSettings} from "@/server/settings/settings";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AccessError, requireAccess } from "@/server/access/access";
import { FunctionalLabReport } from "@/features/workspace/functional-lab-report";

export default async function LabPrintTemplate() {
  try {
    await requireAccess(await headers(), "lab.read");
  } catch (error) {
    if (error instanceof AccessError && error.status === 401) redirect("/login");
    if (error instanceof AccessError) {
      return (
        <main style={{ padding: "40px", textAlign: "center" }}>
          <h1>Access unavailable</h1>
          <p>You must have laboratory read access to view report print templates.</p>
        </main>
      );
    }
    throw error;
  }

  return <FunctionalLabReport signature={(await loadSystemSettings()).laboratory.signatureImage} returnUrl="/app/live-lab" />;
}
