import { z } from 'zod';
import { env } from '../config/env.js';

export interface LLMCallParams {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  timeoutMs?: number;
  apiKey?: string;
}

export type LLMTransport = (params: LLMCallParams) => Promise<string>;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryDelayMs(res: Response, errorText: string): number {
  const header = res.headers.get('retry-after');
  if (header) {
    const sec = Number(header);
    if (!Number.isNaN(sec) && sec > 0) {
      return Math.min(25000, Math.ceil(sec * 1000) + 500);
    }
  }
  const match = errorText.match(/try again in ([\d.]+)s/i);
  if (match && match[1]) {
    const sec = Number(match[1]);
    if (!Number.isNaN(sec) && sec > 0) {
      return Math.min(25000, Math.ceil(sec * 1000) + 500);
    }
  }
  return 5000;
}

const defaultGroqTransport: LLMTransport = async ({
  systemPrompt,
  userPrompt,
  temperature = 0.25,
  timeoutMs = 60000,
  apiKey,
}) => {
  const resolvedApiKey = (apiKey ?? env.GROQ_API_KEY).trim();
  if (!resolvedApiKey || resolvedApiKey === 'your_groq_api_key_here') {
    throw new Error(
      'AI service is not configured: GROQ_API_KEY is missing in backend environment.'
    );
  }

  const maxRateLimitRetries = 4;
  let useJsonObjectFormat = true;
  let jsonValidateRetried = false;

  for (let rlAttempt = 0; rlAttempt <= maxRateLimitRetries; rlAttempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const isReasoningModel = /gpt-oss|qwen/i.test(env.GROQ_MODEL);
      const requestBody: Record<string, unknown> = {
        model: env.GROQ_MODEL,
        temperature,
        max_tokens: isReasoningModel ? 3500 : 2500,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      };

      if (useJsonObjectFormat) {
        requestBody.response_format = { type: 'json_object' };
      }
      if (isReasoningModel) {
        requestBody.reasoning_effort = 'low';
      }

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolvedApiKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      if (response.status === 429 && rlAttempt < maxRateLimitRetries) {
        const errorText = await response.text().catch(() => '');
        const delayMs = parseRetryDelayMs(response, errorText);
        clearTimeout(timer);
        await sleep(delayMs);
        continue;
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        if (
          response.status === 400 &&
          errorText.includes('json_validate_failed') &&
          !jsonValidateRetried
        ) {
          useJsonObjectFormat = false;
          jsonValidateRetried = true;
          clearTimeout(timer);
          continue;
        }
        throw new Error(`Groq API error (${response.status}): ${errorText.slice(0, 300)}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('Groq API returned an empty response');
      }
      return content;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`Agent LLM request timed out after ${timeoutMs}ms`);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Groq API rate limit persisted after retries');
};

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed;
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) return fencedMatch[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function callStructuredAgent<T>(params: {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  transport?: LLMTransport;
  maxAttempts?: number;
  apiKey?: string;
}): Promise<T> {
  const transport = params.transport || defaultGroqTransport;
  const maxAttempts = params.maxAttempts ?? 2;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const promptWithRepair =
        attempt === 1
          ? params.userPrompt
          : `${params.userPrompt}\n\nPrevious response failed schema validation: ${lastError?.message}. Return ONLY valid JSON strictly matching the required schema.`;

      const rawText = await transport({
        systemPrompt: params.systemPrompt,
        userPrompt: promptWithRepair,
        apiKey: params.apiKey,
      });

      const jsonText = extractJsonString(rawText);
      const parsedJson = JSON.parse(jsonText);
      return params.schema.parse(parsedJson);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (
        lastError.message.includes('GROQ_API_KEY is missing') ||
        /Groq API error \(40[0134]\)/.test(lastError.message)
      ) {
        throw lastError;
      }
    }
  }

  throw new Error(`Agent structured output validation failed: ${lastError?.message}`);
}
