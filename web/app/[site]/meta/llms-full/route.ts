import { llmsFullTxt } from "@/lib/llms";
import { SITES, isSite } from "@/lib/sites";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => SITES.map((site) => ({ site }));

export async function GET(_req: Request, ctx: { params: Promise<{ site: string }> }) {
  const { site } = await ctx.params;
  if (!isSite(site)) return new Response("Not found", { status: 404 });
  return new Response(llmsFullTxt(site), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" },
  });
}
