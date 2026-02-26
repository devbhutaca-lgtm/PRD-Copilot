import { GoogleGenAI, Type } from "@google/genai";

const getApiKey = () => {
  // Try to get from process.env (replaced by Vite) or import.meta.env
  try {
    return process.env.GEMINI_API_KEY || (import.meta as any).env?.VITE_GEMINI_API_KEY || "";
  } catch (e) {
    return "";
  }
};

const ai = new GoogleGenAI({ apiKey: getApiKey() });

export interface Hypothesis {
  id: string;
  title: string;
  statement: string;
  rationale: string;
  impact: "High" | "Medium" | "Low";
  effort: "High" | "Medium" | "Low";
  confidence: number; // 0 to 100
}

export interface ProductContext {
  domain: string;
  targetAudience: string;
  painPoints: string;
  goals: string;
}

export const generateRoadmapHypotheses = async (context: ProductContext): Promise<Hypothesis[]> => {
  const prompt = `
    As an expert Product Management consultant, generate 5 high-quality roadmap hypotheses for a product with the following context:
    - Domain: ${context.domain}
    - Target Audience: ${context.targetAudience}
    - Current Pain Points: ${context.painPoints}
    - Strategic Goals: ${context.goals}

    Each hypothesis should follow the format: "If we [action], then [outcome] because [insight]."
    Provide a title, the hypothesis statement, a detailed rationale, and estimates for Impact, Effort, and Confidence.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            statement: { type: Type.STRING },
            rationale: { type: Type.STRING },
            impact: { type: Type.STRING, enum: ["High", "Medium", "Low"] },
            effort: { type: Type.STRING, enum: ["High", "Medium", "Low"] },
            confidence: { type: Type.NUMBER },
          },
          required: ["title", "statement", "rationale", "impact", "effort", "confidence"],
        },
      },
    },
  });

  const result = JSON.parse(response.text || "[]");
  return result.map((h: any, index: number) => ({
    ...h,
    id: `hypo-${Date.now()}-${index}`,
  }));
};

export const generatePRD = async (hypothesis: Hypothesis, context: ProductContext): Promise<string> => {
  const prompt = `
    Generate a comprehensive Product Requirements Document (PRD) based on this hypothesis:
    "${hypothesis.statement}"
    
    Product Context:
    - Domain: ${context.domain}
    - Target Audience: ${context.targetAudience}

    The PRD should include:
    1. Executive Summary
    2. Problem Statement
    3. Ideal Customer Journey (Step-by-step narrative)
    4. User Workflow (Technical/Process flow)
    5. Goals & Success Metrics (KPIs)
    6. User Stories
    7. Functional Requirements
    8. Non-Functional Requirements
    9. Risks & Mitigations
    10. Go-to-Market (GTM) Strategy

    Format the output in clean Markdown.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
  });

  return response.text || "Failed to generate PRD.";
};
