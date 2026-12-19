import { notFound, redirect } from "next/navigation";
import { protectedSession } from "../../server/db";
import { days, titleFor } from "../../model";
import Dashboard from "../../dashboard-view";
export const metadata = {
  title: "My account | Rider’s Story",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ tab?: string[] }>;
}) {
  const { tab = [] } = await params;
  const view = tab[0] || "dashboard";
  if (tab.length > 1 || !days.includes(view)) notFound();
  if (!(await protectedSession())) redirect("/?account=" + view);
  return <Dashboard view={view} />;
}
