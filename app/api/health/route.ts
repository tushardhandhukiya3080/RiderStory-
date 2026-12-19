import { tx } from "../../server/db";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await tx(q => q("select 1 from seo_pages limit 1"));
    return Response.json({ready:true});
  } catch {
    return Response.json({ready:false},{status:503});
  }
}
