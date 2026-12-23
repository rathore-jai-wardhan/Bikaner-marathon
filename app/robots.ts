import type { MetadataRoute } from "next";

// Search engines (Google, Bing) may crawl the site. AI crawler bots, which only scrape
// content and use up the free hosting allowance, are asked to stay away.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: [
          "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai",
          "CCBot", "Bytespider", "PerplexityBot", "Google-Extended", "Amazonbot", "Applebot-Extended",
          "meta-externalagent", "FacebookBot", "Diffbot", "Omgilibot", "ImagesiftBot", "cohere-ai",
        ],
        disallow: "/",
      },
      { userAgent: "*", allow: "/", disallow: ["/api/"] },
    ],
  };
}
