// ─── AI Service ─────────────────────────────────────────
// Provides content generation, sentiment analysis, and chat
// capabilities using the Vercel AI SDK with multi-provider support.

import { AI } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { AppError, AuthorizationError, NotFoundError } from "@/lib/utils/errors";
import { generateText } from "ai";
import { AnalyticsService } from "@/lib/services/analytics.service";
import { cacheGet, cacheSet } from "@/lib/redis";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";

// ─── Provider Registry ──────────────────────────────────

const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY || "",
  baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
});

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_API_KEY || "",
});

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || "",
});

function getModel() {
  if (process.env.OPENAI_API_KEY) return openai(AI.DEFAULT_MODEL || "gpt-4o-mini");
  if (process.env.GOOGLE_API_KEY) return google("gemini-2.5-flash");
  if (process.env.ANTHROPIC_API_KEY) return anthropic("claude-sonnet-4-20250514");
  throw new AppError(
    "AI service not configured — set OPENAI_API_KEY, GOOGLE_API_KEY, or ANTHROPIC_API_KEY",
    503,
    "AI_NOT_CONFIGURED"
  );
}

function parseJsonResponse<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

// ─── Types ──────────────────────────────────────────────

export interface AiGenerateInput {
  prompt: string;
  platform?: string;
  tone?: string;
  maxLength?: number;
}

export interface AiChatInput {
  chatId?: string;
  userId: string;
  userName?: string;
  message: string;
}

// ─── Service ────────────────────────────────────────────

export class AiService {
  /**
   * Generate social media content.
   */
  static async generateContent(input: AiGenerateInput): Promise<string> {
    const systemPrompt = `${AI.SYSTEM_PROMPT}
${input.platform ? `Platform: ${input.platform}` : ""}
${input.tone ? `Tone: ${input.tone}` : ""}
${input.maxLength ? `Max length: ${input.maxLength} characters` : ""}
IMPORTANT: Respond ONLY with the final social media post content ready to be published. Do NOT include any introductions, options lists, bulleted choices, quotes, explanations, or conversational preamble. Return only the post text itself.`;

    return this._completion(systemPrompt, input.prompt);
  }

  /**
   * Chat with AI assistant.
   */
  static async chat(input: AiChatInput) {
    let chatId = input.chatId;
    if (chatId) {
      const existingChat = await prisma.aiChat.findUnique({
        where: { id: chatId },
        select: { userId: true },
      });
      if (!existingChat) throw new NotFoundError("AiChat", chatId);
      if (existingChat.userId !== input.userId) {
        throw new AuthorizationError("Not authorized to access this chat");
      }
    } else {
      const chat = await prisma.aiChat.create({
        data: { userId: input.userId, title: input.message.slice(0, 100) },
        select: { id: true },
      });
      chatId = chat.id;
    }

    const [, recentHistoryDesc, stats] = await Promise.all([
      prisma.aiMessage.create({
        data: { chatId, role: "user", content: input.message },
      }),
      prisma.aiMessage.findMany({
        where: { chatId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { role: true, content: true },
      }),
      AnalyticsService.getDashboardStats(input.userId),
    ]);

    const messages = recentHistoryDesc
      .reverse()
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));
    if (messages.length === 0) {
      messages.push({ role: "user", content: input.message });
    }

    const systemPromptWithContext = `${AI.SYSTEM_PROMPT}

=== USER ANALYTICS CONTEXT ===
- User Name: ${input.userName || "Unknown"}
- Total Followers: ${stats.totalFollowers} (${stats.followerGrowth.toFixed(1)}% growth)
- Total Engagement: ${stats.totalEngagement} (${stats.engagementGrowth.toFixed(1)}% growth)
- Total Reach: ${stats.totalReach}
- Total Impressions: ${stats.totalImpressions}
- Connected Accounts: ${stats.accountCount}
- Scheduled Posts: ${stats.scheduledCount}
- Total Posts: ${stats.postCount}

You are an expert social media manager. Use the analytics above to answer user questions about their reach, followers, engagement, or overall account health. Address the user by name if appropriate.`;

    const response = await this._chatCompletion(systemPromptWithContext, messages, stats);

    await Promise.all([
      prisma.aiMessage.create({
        data: { chatId, role: "assistant", content: response },
      }),
      prisma.aiChat.update({
        where: { id: chatId },
        data: { updatedAt: new Date() },
      }),
    ]);

    return { chatId, response };
  }

  /**
   * Analyze sentiment of text.
   */
  static async analyzeSentiment(text: string): Promise<{ score: number; label: string }> {
    const result = await this._completion(
      'Analyze the sentiment. Respond ONLY with JSON: {"score": <-1 to 1>, "label": "positive|neutral|negative"}',
      text
    );
    try {
      return parseJsonResponse<{ score: number; label: string }>(result);
    } catch {
      return { score: 0, label: "neutral" };
    }
  }

  /**
   * Suggest hashtags for content.
   */
  static async suggestHashtags(content: string, platform?: string): Promise<string[]> {
    const result = await this._completion(
      `Suggest 5-10 relevant hashtags for ${platform || "social media"}. Respond ONLY with a JSON array of strings.`,
      content
    );
    try {
      const parsed = parseJsonResponse<unknown>(result);
      return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string") : [];
    } catch {
      return [];
    }
  }

  /**
   * Get contextual suggestions based on user stats.
   */
  static async getSuggestions(userId: string, userName?: string): Promise<string[]> {
    const cacheKey = `ai_suggestions:${userId}`;
    const cached = await cacheGet<string[]>(cacheKey);
    if (cached) return cached;

    const stats = await AnalyticsService.getDashboardStats(userId);
    const systemPrompt = `You are a social media assistant. ${userName ? `You are talking to ${userName}. ` : ""}Based on the user's analytics:
- Followers: ${stats.totalFollowers} (${stats.followerGrowth.toFixed(1)}% growth)
- Engagement: ${stats.totalEngagement}
- Connected Accounts: ${stats.accountCount}

Provide exactly 4 short, actionable prompts the user can click to start a chat with you. Make them highly contextual to their analytics (e.g. if they have 0 accounts, suggest asking about how to connect accounts; if they have high growth, suggest a celebration post).
Respond ONLY with a JSON array of 4 strings. No markdown formatting, no code blocks, just the JSON array.`;

    try {
      const result = await this._completion(systemPrompt, "Give me 4 suggestions.");
      const parsed = parseJsonResponse<unknown>(result);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const suggestions = parsed.slice(0, 4).map(String);
        await cacheSet(cacheKey, suggestions, 60 * 60 * 6);
        return suggestions;
      }
    } catch (e) {
      console.error("Failed to generate dynamic suggestions", e);
    }

    return [
      "Write a viral Threads post about AI trends",
      "Create an Instagram caption for a product launch",
      "Generate YouTube video title ideas for tech content",
      "Draft a LinkedIn post about industry insights",
    ];
  }

  /**
   * Get user's chat history.
   */
  static async getUserChats(userId: string) {
    return prisma.aiChat.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: { id: true, title: true, createdAt: true, updatedAt: true },
    });
  }

  static async getChatMessages(chatId: string, userId: string) {
    const chat = await prisma.aiChat.findUnique({
      where: { id: chatId },
      select: { userId: true },
    });
    if (!chat) throw new NotFoundError("AiChat", chatId);
    if (chat.userId !== userId) {
      throw new AuthorizationError("Not authorized to access this chat");
    }

    return prisma.aiMessage.findMany({
      where: { chatId },
      orderBy: { createdAt: "asc" },
    });
  }

  // ─── Internal ─────────────────────────────────────────

  private static async _completion(system: string, user: string): Promise<string> {
    return this._chatCompletion(system, [{ role: "user", content: user }]);
  }

  private static async _chatCompletion(
    system: string,
    messages: { role: "user" | "assistant"; content: string }[],
    stats?: unknown
  ): Promise<string> {
    try {
      const model = getModel();

      const { text } = await generateText({
        model,
        system,
        messages,
        temperature: AI.TEMPERATURE,
      });

      return text;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn("AI completion failed or not configured, using mock fallback:", msg);
      const lastMessage = messages[messages.length - 1]?.content || "";
      return getMockAiResponse(lastMessage, stats as Record<string, number> | undefined);
    }
  }
}

function getMockAiResponse(prompt: string, stats?: Record<string, number>): string {
  const p = prompt.toLowerCase();

  if (stats && (p.includes("analytic") || p.includes("follower") || p.includes("stat") || p.includes("reach") || p.includes("engagement"))) {
    return `Here is a quick breakdown of your current analytics:

- **Followers:** ${stats.totalFollowers ?? 0} (${(stats.followerGrowth ?? 0).toFixed(1)}% growth)
- **Engagement:** ${stats.totalEngagement ?? 0} interactions
- **Reach:** ${stats.totalReach ?? 0} unique accounts
- **Total Posts:** ${stats.postCount ?? 0}

You're seeing great growth! Let me know if you want me to write a post to celebrate these milestones.`;
  }

  if (p.includes("thread") || p.includes("threads")) {
    return `1/5 AI is moving faster than ever. If you're not integrating it into your daily social media workflow, you're falling behind. Here's a breakdown of how to supercharge your reach using Creatacial.

2/5 Consistency is key, but quality wins. Use our AI Generator to draft multiple versions of your posts, analyze which tone performs best for your audience, and schedule them ahead.

3/5 Cross-platform syndication: Don't just post to one platform. Customize the content style for LinkedIn (professional), X (concise), and Instagram (visual).

4/5 Use analytics to drive decisions. Look at peak engagement times, top-performing formats, and demographic splits. Stop guessing. Start measuring.

5/5 Ready to scale? Let's write some content today. Tell me what topic you want to write about next!`;
  }

  if (p.includes("instagram") || p.includes("caption") || p.includes("image")) {
    return `Unlock the future of content creation with AI-powered analytics. Connect, schedule, and scale your brand across all platforms seamlessly.

Which feature are you most excited to try? Let us know below!

#ContentCreator #SocialMediaManager #AI #Creatacial #DigitalMarketing #GrowthHacking`;
  }

  if (p.includes("linkedin") || p.includes("post") || p.includes("professional")) {
    return `Are you still manually posting to every social media channel?

In 2026, automation is no longer a luxury—it's a requirement to remain competitive. Here are three key strategies we've learned building Creatacial:

1. **Decouple creation and publishing**: Spend 2 hours scheduling your weekly queue instead of interrupting your workday.
2. **Double down on high-performing channels**: Tailor the same core message into distinct formats (professional vs short-form).
3. **Audit continuously**: Iterate based on reach, not just likes.

What is your biggest bottleneck when scaling social channels? Let's discuss in the comments.

#SocialMediaSaaS #LinkedInGrowth #AIOptimization #BusinessStrategy`;
  }

  return `Unlock the future of content creation with Creatacial. Connect, schedule, and scale your brand across all platforms seamlessly. Let's build together!`;
}
