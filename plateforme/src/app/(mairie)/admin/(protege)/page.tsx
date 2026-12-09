import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/session";

/** Each role lands on its first job: the agent publishes, the mayor sees what is stuck, the mediator reports. */
export default async function AdminHome() {
  const { role } = await requireStaff(["agent", "maire", "admin", "mediateur"]);
  redirect(role === "agent" ? "/admin/publier" : role === "mediateur" ? "/admin/mediateur" : "/admin/maire");
}
