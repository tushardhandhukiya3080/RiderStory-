import { redirect } from "next/navigation";
import { protectedSession } from "../../server/db";
import { StaffAuth, KeyLogin } from "../../staff-auth";
export const metadata = {
  title: "Staff sign in",
  robots: { index: false, follow: false },
};
export default async function Login() {
  if (await protectedSession()) redirect("/");
  if (await protectedSession(true)) redirect("/admin/");
  return process.env.FIREBASE_PROJECT_ID ? <StaffAuth /> : <KeyLogin />;
}
