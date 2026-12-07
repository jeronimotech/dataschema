import { origin } from "@/lib/seo";
import { SITES, isSite } from "@/lib/sites";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => SITES.map((site) => ({ site }));

const AI_AGENTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot",
  "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot", "Meta-ExternalAgent", "Amazonbot", "DuckAssistBot", "MistralAI-User"];

export async function GET(_req: Request, ctx: { params: Promise<{ site: string }> }) {
  const { site } = await ctx.params;
  if (!isSite(site)) return new Response("Not found", { status: 404 });
  const o = origin(site);
  const body = `# ${o.replace(/^https?:\/\//, "")} — open documentation. Search engines and AI assistants are welcome.
User-agent: *
Allow: /
Disallow: /*/admin
Disallow: /_s/

# Answer engines and AI assistants: same rules, stated explicitly.
${AI_AGENTS.map((a) => `User-agent: ${a}`).join("\n")}
Allow: /
Disallow: /*/admin

Sitemap: ${o}/sitemap.xml
# LLM-friendly summary: ${o}/llms.txt (full text: ${o}/llms-full.txt)
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
