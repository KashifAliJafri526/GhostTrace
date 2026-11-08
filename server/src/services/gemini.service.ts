
import { GoogleGenAI } from "@google/genai";

const PRIMARY_MODEL = "gemini-3.8-flash";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from .env");
  }

  return new GoogleGenAI({ apiKey });
};

const wait = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const isTemporaryError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const status = (error as { status?: number }).status;

  return [429, 500, 502, 503, 504].includes(status ?? 0);
};

const generateWithRetry = async (
  ai: GoogleGenAI,
  model: string,
  prompt: string
): Promise<string> => {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });

      if (!response.text) {
        throw new Error("Gemini returned an empty response.");
      }

      return response.text;
    } catch (error) {
      lastError = error;

      if (!isTemporaryError(error) || attempt === 2) {
        throw error;
      }

      console.log(
        `${model} temporarily unavailable. Retrying in 2 seconds...`
      );

      await wait(2000);
    }
  }

  throw lastError;
};

export const analyzeError = async (errorMessage: string) => {
  const ai = getGeminiClient();

  const prompt = `
You are an expert software debugging assistant.

Analyze this application error:

${errorMessage}

Explain:
1. What the error means.
2. Possible root causes.
3. Debugging steps.
4. Suggested fixes.

Keep the explanation clear, practical, and beginner-friendly.
`;

  try {
    console.log(`Analyzing error using ${PRIMARY_MODEL}...`);

    return await generateWithRetry(ai, PRIMARY_MODEL, prompt);
  } catch (primaryError) {
    if (!isTemporaryError(primaryError)) {
      throw primaryError;
    }

    console.warn(
      `${PRIMARY_MODEL} is unavailable. Switching to ${FALLBACK_MODEL}...`
    );

    try {
      const analysis = await generateWithRetry(
        ai,
        FALLBACK_MODEL,
        prompt
      );

      console.log(`AI analysis completed using ${FALLBACK_MODEL}.`);

      return analysis;
    } catch (fallbackError) {
      console.error("Both Gemini models failed:", fallbackError);

      throw new Error(
        "Gemini AI is temporarily unavailable. Please try again later."
      );
    }
  }
};
