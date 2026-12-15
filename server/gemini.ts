import { GoogleGenAI, Type } from '@google/genai';
import type { ChatMessage, PlatformSettings, ProviderStatus } from '../src/types/nexora.ts';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getProviderStatus(settings: PlatformSettings): ProviderStatus {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  const hasImageKey = Boolean(process.env.IMAGE_PROVIDER_API_KEY && process.env.IMAGE_PROVIDER_API_KEY.trim().length > 0);
  const hasVideoKey = Boolean(process.env.VIDEO_PROVIDER_API_KEY && process.env.VIDEO_PROVIDER_API_KEY.trim().length > 0);

  return {
    geminiText: {
      configured: hasGeminiKey,
      model: 'gemini-4-hydrogen',
      label: hasGeminiKey ? 'Connected (Gemini 4 Hydrogen)' : 'Missing GEMINI_API_KEY in server secrets',
    },
    photoLocalEngine: {
      configured: true,
      label: 'Active (Client Canvas Engine: crop, resize, compress, enhance, alpha keying)',
    },
    imageGeneration: {
      configured: hasImageKey,
      enabled: settings.imageProviderEnabled && hasImageKey,
      providerName: 'Cloud Image Provider Adapter',
      message: hasImageKey
        ? settings.imageProviderEnabled
          ? 'Connected and enabled for generative image creation.'
          : 'Credentials detected, but tool is disabled by administrator.'
        : 'Unavailable until IMAGE_PROVIDER_API_KEY (or a paid image generation key) is configured on the server.',
    },
    videoGeneration: {
      configured: hasVideoKey,
      enabled: settings.videoProviderEnabled && hasVideoKey,
      providerName: 'Provider-Independent Video Adapter',
      message: hasVideoKey
        ? settings.videoProviderEnabled
          ? 'Connected and enabled for video generation.'
          : 'Credentials detected, but video generation is disabled by administrator.'
        : 'Disabled until a video generation provider key (VIDEO_PROVIDER_API_KEY) is configured on the server.',
    },
    googleAuth: {
      configured: false,
      message: 'Google Sign-In requires Firebase Auth or Google OAuth client configuration. Email/password authentication is active.',
    },
  };
}

export async function* streamChatCompletion(
  history: ChatMessage[],
  userMessage: string,
): AsyncGenerator<string, void, unknown> {
  const ai = getAiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const transcript = history
    .slice(-16)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');

  const prompt = transcript
    ? `Previous conversation context:\n${transcript}\n\nUser: ${userMessage}`
    : userMessage;

  const responseStream = await ai.models.generateContentStream({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are NEXORA AI, a clear, accurate, and thoughtful assistant. Format structured answers cleanly with headings or concise bullet lists when helpful. Never fabricate citations, URLs, or capabilities you do not have.',
    },
  });

  for await (const chunk of responseStream) {
    if (chunk.text) {
      yield chunk.text;
    }
  }
}

export async function generateWriterContent(params: {
  toolName: string;
  prompt: string;
  style: string;
  length: string;
  audience?: string;
}): Promise<string> {
  const ai = getAiClient();
  if (!ai) throw new Error('GEMINI_API_KEY is not configured on the server.');

  const lengthGuidance =
    params.length === 'short'
      ? 'Keep the output concise (around 100-180 words).'
      : params.length === 'long'
        ? 'Provide a thorough, well-structured, comprehensive output (600-900 words).'
        : 'Provide a balanced medium-length output (250-450 words).';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Tool: ${params.toolName}
Writing Style: ${params.style}
Target Audience: ${params.audience || 'General professional audience'}
Length Target: ${lengthGuidance}

User Brief / Source Text:
${params.prompt}`,
    config: {
      systemInstruction:
        'You are a senior editorial copywriter inside NEXORA AI. Deliver ready-to-use, original, well-structured output without meta-commentary or filler intros.',
    },
  });

  return response.text || '';
}

export async function generateStudyAssistant(params: {
  mode: 'qa' | 'explain' | 'notes' | 'summary' | 'practice' | 'quiz' | 'flashcards' | 'vocabulary' | 'document_qa';
  topicOrQuestion: string;
  documentText?: string;
  level?: string;
}): Promise<{ text: string; quiz?: unknown[]; flashcards?: unknown[] }> {
  const ai = getAiClient();
  if (!ai) throw new Error('GEMINI_API_KEY is not configured on the server.');

  const safetyInstruction =
    'You are the NEXORA AI Study Assistant. Teach clearly and encourage active understanding. Distinguish verified facts from uncertainty. Never fabricate academic citations, page numbers, or references. Keep all educational content age-appropriate and constructive.';

  if (params.mode === 'quiz') {
    const res = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate 5 multiple-choice practice questions at ${params.level || 'intermediate'} level for:
${params.topicOrQuestion}
${params.documentText ? `\nReference material:\n${params.documentText.slice(0, 12000)}` : ''}`,
      config: {
        systemInstruction: safetyInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
            },
          },
        },
      },
    });
    const parsed = JSON.parse((res.text ?? '[]').trim()) as unknown[];
    return { text: `Generated ${parsed.length} quiz questions.`, quiz: parsed };
  }

  if (params.mode === 'flashcards') {
    const res = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate 8 concise study flashcards for:
${params.topicOrQuestion}
${params.documentText ? `\nReference material:\n${params.documentText.slice(0, 12000)}` : ''}`,
      config: {
        systemInstruction: safetyInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              front: { type: Type.STRING },
              back: { type: Type.STRING },
              hint: { type: Type.STRING },
            },
          },
        },
      },
    });
    const parsed = JSON.parse((res.text ?? '[]').trim()) as unknown[];
    return { text: `Generated ${parsed.length} flashcards.`, flashcards: parsed };
  }

  const modeDirectives: Record<string, string> = {
    qa: 'Answer the question step-by-step, highlighting core principles and checking for common misconceptions.',
    explain: 'Explain the concept from first principles using clear analogies and concrete examples.',
    notes: 'Create structured study notes with key definitions, core mechanisms, and takeaway bullets.',
    summary: 'Summarize the core arguments, evidence, and open questions clearly.',
    practice: 'Create 5 open-ended practice problems ordered from foundational to challenging, with worked solutions.',
    vocabulary: 'Break down key terminology with plain-English definitions, usage examples, and distinctions.',
    document_qa: 'Answer strictly based on the provided document text. If the document does not contain the answer, state that explicitly.',
  };

  const res = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Study Mode: ${params.mode}
Academic Level: ${params.level || 'Intermediate'}
Directive: ${modeDirectives[params.mode] || modeDirectives.qa}

Input / Question:
${params.topicOrQuestion}
${params.documentText ? `\nUploaded Document Context:\n${params.documentText.slice(0, 16000)}` : ''}`,
    config: {
      systemInstruction: safetyInstruction,
    },
  });

  return { text: res.text || '' };
}

export async function generateProductivityContent(params: {
  toolName: string;
  input: string;
  context?: string;
}): Promise<string> {
  const ai = getAiClient();
  if (!ai) throw new Error('GEMINI_API_KEY is not configured on the server.');

  const res = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Productivity Tool: ${params.toolName}
Context / Constraints: ${params.context || 'Standard professional workflow'}

User Request:
${params.input}`,
    config: {
      systemInstruction:
        'You are a strategic operations and creator productivity specialist inside NEXORA AI. Produce structured, actionable deliverables with realistic steps and clear formatting.',
    },
  });

  return res.text || '';
}

export async function generateVideoPreProduction(params: {
  mode: 'script' | 'titles' | 'captions' | 'description';
  topic: string;
  aspectRatio: string;
  tone: string;
}): Promise<string> {
  const ai = getAiClient();
  if (!ai) throw new Error('GEMINI_API_KEY is not configured on the server.');

  const instructions: Record<string, string> = {
    script: `Write a production-ready video script optimized for ${params.aspectRatio} format with visual scene cues, timestamps, and narration.`,
    titles: 'Generate 8 compelling, honest video titles with brief rationale on why each title works.',
    captions: 'Generate timed caption segments and short-form hook overlays.',
    description: 'Write a structured video description with summary, chapter markers, and clear call-to-action.',
  };

  const res = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Task: ${instructions[params.mode]}
Aspect Ratio: ${params.aspectRatio}
Tone: ${params.tone}
Topic / Prompt:
${params.topic}`,
    config: {
      systemInstruction:
        'You are a video director and script editor inside NEXORA AI. Deliver crisp, practical pre-production copy.',
    },
  });

  return res.text || '';
}
