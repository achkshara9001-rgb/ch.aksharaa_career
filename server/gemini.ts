import { GoogleGenAI, Type } from '@google/genai';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please check Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function parseGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('400')) {
    return {
      status: 400,
      message: 'Your Gemini API key appears invalid. Please verify it in Settings > Secrets.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'Permission denied by Gemini API. If using Nano Banana image editing, select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Gemini API quota exceeded or paid-tier model accessed with a free-tier key. Select a billing-enabled key in Settings > Secrets to increase quota and unlock Nano Banana.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'Requested Gemini model was not found or is unavailable for this key.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unexpected Gemini API error.',
  };
}

export async function generateStructuredJson<T>(params: {
  prompt: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  model?: string;
}): Promise<T> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: params.model ?? 'gemini-4-hydrogen',
    contents: params.prompt,
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: params.schema,
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('Empty response received from Gemini.');
  }
  return JSON.parse(text) as T;
}

export async function editImageWithNanoBanana(params: {
  base64Data: string;
  mimeType: string;
  instruction: string;
  regionDescription?: string;
  xPercent?: number;
  yPercent?: number;
  radiusPercent?: number;
  model?: 'gemini-3.1-flash-lite-image' | 'gemini-nano-banana-2.1';
}): Promise<{ imageDataUrl: string; modelText?: string }> {
  const ai = getGeminiClient();
  const model = params.model ?? 'gemini-3.1-flash-lite-image';

  const hasCoords =
    typeof params.xPercent === 'number' && typeof params.yPercent === 'number';

  const locationContext = hasCoords
    ? `Focus strictly on the region around normalized image coordinates (${Math.round(params.xPercent!)}%, ${Math.round(params.yPercent!)}%) from top-left (within ~${Math.round(params.radiusPercent ?? 18)}% radius)${
        params.regionDescription ? `, specifically "${params.regionDescription}"` : ''
      }.`
    : params.regionDescription
      ? `Focus on "${params.regionDescription}".`
      : '';

  const editPrompt = [
    'Edit ONLY the pointed/specified part of this image while preserving the exact composition, lighting, perspective, and all surrounding details unchanged.',
    locationContext,
    `Requested edit: ${params.instruction}`,
    'Ensure photorealistic or crisp UI consistency matching the original image style.',
  ]
    .filter(Boolean)
    .join(' ');

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        {
          inlineData: {
            data: params.base64Data,
            mimeType: params.mimeType,
          },
        },
        {
          text: editPrompt,
        },
      ],
    },
  });

  let imageDataUrl: string | undefined;
  let modelText: string | undefined;

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
    } else if (part.text) {
      modelText = part.text;
    }
  }

  if (!imageDataUrl) {
    throw new Error(
      modelText || 'Nano Banana did not return an edited image. Try refining your edit instruction.'
    );
  }

  return { imageDataUrl, modelText };
}

export { Type };
