export interface GeminiCallOptions {
  model?: string;
  system?: string;
  prompt: string;
  imageBase64?: string;
  imageMimeType?: string;
  temperature?: number;
  maxOutputTokens?: number;
  jsonMode?: boolean;
}

export interface GeminiResult {
  text: string;
  raw?: unknown;
}

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

export function getLovableApiKey(): string | null {
  return process.env.LOVABLE_API_KEY?.trim() || null;
}

export function isAiConfigured(): boolean {
  return getLovableApiKey() !== null;
}

export class AiNotConfiguredError extends Error {
  code = "AI_NOT_CONFIGURED" as const;
  constructor() {
    super("AI assistant is not configured on this server (missing LOVABLE_API_KEY).");
    this.name = "AiNotConfiguredError";
  }
}

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export async function callGemini(opts: GeminiCallOptions): Promise<GeminiResult> {
  const apiKey = getLovableApiKey();
  if (!apiKey) throw new AiNotConfiguredError();
  const model = opts.model ?? "google/gemini-3-flash-preview";

  const userContent: ContentPart[] = [{ type: "text", text: opts.prompt }];
  if (opts.imageBase64) {
    const mime = opts.imageMimeType ?? "image/jpeg";
    userContent.push({
      type: "image_url",
      image_url: { url: `data:${mime};base64,${opts.imageBase64}` },
    });
  }

  const messages: Array<{ role: string; content: string | ContentPart[] }> = [];
  if (opts.system) messages.push({ role: "system", content: opts.system });
  messages.push({ role: "user", content: userContent });

  const callOnce = async () =>
    fetch(GATEWAY_URL, {
      method: "POST",
      signal: AbortSignal.timeout(25_000),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
        ...(opts.maxOutputTokens !== undefined ? { max_tokens: opts.maxOutputTokens } : {}),
        ...(opts.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });

  let response: Response;
  try {
    response = await callOnce();
  } catch (e) {
    throw new Error(`Lovable AI Gateway request failed: ${(e as Error).message}`);
  }

  if (response.status === 429 || response.status === 503) {
    await new Promise((r) => setTimeout(r, 750));
    response = await callOnce();
  }

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Lovable AI Gateway request failed [${response.status}]: ${errBody}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content ?? "";
  return { text, raw: data };
}
