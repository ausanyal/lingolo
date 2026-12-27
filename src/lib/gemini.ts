const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  return key.trim() ? key.trim() : null;
}

export interface InteractionResponse {
  id?: string;
  status?: string;
  steps?: Array<{
    type: string;
    content?: Array<{
      type: string;
      text?: string;
      data?: string;
      mime_type?: string;
    }>;
  }>;
  error?: { message?: string; code?: string };
}

export function extractOutputText(resp: InteractionResponse): string {
  if (!resp.steps) return "";
  const chunks: string[] = [];
  for (const step of resp.steps) {
    if (step.type === "model_output" && step.content) {
      for (const part of step.content) {
        if (part.type === "text" && part.text) {
          chunks.push(part.text);
        }
      }
    }
  }
  return chunks.join("").trim();
}

export function extractOutputAudio(
  resp: InteractionResponse
): { data: string; mimeType: string } | null {
  if (!resp.steps) return null;
  let lastAudio: { data: string; mimeType: string } | null = null;
  for (const step of resp.steps) {
    if (step.type === "model_output" && step.content) {
      for (const part of step.content) {
        if (part.type === "audio" && part.data) {
          lastAudio = {
            data: part.data,
            mimeType: part.mime_type || "audio/wav",
          };
        }
      }
    }
  }
  return lastAudio;
}

export async function createGeminiInteraction(
  payload: Record<string, unknown>,
  timeoutMs = 25000
): Promise<InteractionResponse> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY not configured");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${GEMINI_BASE}/interactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await res.json()) as InteractionResponse;
    if (!res.ok) {
      throw new Error(
        data?.error?.message || `Gemini API returned HTTP ${res.status}`
      );
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function mintLiveAuthToken(
  interactionId: string
): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY not configured");
  }

  const res = await fetch(
    `${GEMINI_BASE}/interactions/${encodeURIComponent(interactionId)}/auth_tokens`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({}),
    }
  );

  const data = (await res.json()) as {
    auth_token?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.auth_token) {
    throw new Error(
      data?.error?.message || `Failed to mint live auth token (${res.status})`
    );
  }
  return data.auth_token;
}
