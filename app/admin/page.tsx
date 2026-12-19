import { redirect } from "next/navigation";
import { protectedSession, local } from "../server/db";
import CRM from "../crm";
export const metadata = {
  title: "Staff workspace | Rider’s Story",
  robots: { index: false, follow: false },
};
export default async function Staff() {
  if (await protectedSession()) redirect("/");
  if (!(await protectedSession(true))) redirect("/admin/login/");
  return <CRM signed local={local} />;
}
