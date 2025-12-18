
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, TravelContext, ItineraryDay } from "./types.ts";

/**
 * Initializes the AI client securely.
 */
const getAIClient = () => {
  // Defensive check for process global in browser environments
  const apiKey = typeof process !== 'undefined' ? process.env.API_KEY : (window as any).API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY environment variable is not configured. Please add it to your environment settings.");
  }
  return new GoogleGenAI({ apiKey });
};

/**
 * Analyzes video snapshots to generate a narrative-driven travel itinerary.
 */
export async function analyzeVideoContext(
  base64Frames: string[], 
  persona: string = 'balanced',
  budget: string = 'budget'
): Promise<AnalysisResult> {
  const ai = getAIClient();
  const modelName = "gemini-3-flash-preview";
  
  const userContent = `
    Analyze these video snapshots to create a travel narrative.
    Traveler Persona: ${persona}
    Budget Strategy: ${budget}
    
    EXPECTED TASKS:
    1. Identify the specific City and Country.
    2. Create a 3-day itinerary. Every activity title and description MUST be written as a full, evocative sentence.
    3. For EACH DAY, provide a "summary" which is exactly two long, descriptive sentences capturing the day's vibe and theme.
    4. Provide 5 final "tripHighlights" as complete, engaging sentences summarizing the highlights of the identified destination.
    
    FORMATTING: Return ONLY a raw JSON object. Use professional travel journalism style.
  `;

  const imageParts = base64Frames.map(data => ({
    inlineData: {
      data,
      mimeType: "image/jpeg"
    }
  }));

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          ...imageParts,
          { text: userContent }
        ]
      },
      config: {
        systemInstruction: "You are an elite travel concierge. Your writing is polished, fluid, and uses full sentences. Avoid bullet points or fragments in descriptions. Verify all landmarks using Google Search to ensure accuracy for the identified destination.",
        responseMimeType: "application/json",
        tools: [{ googleSearch: {} }],
        responseSchema: {
          type: Type.OBJECT,
          required: ["context", "itinerary", "tripHighlights"],
          properties: {
            context: {
              type: Type.OBJECT,
              properties: {
                destination: { type: Type.STRING },
                activities: { type: Type.ARRAY, items: { type: Type.STRING } },
                mood: { type: Type.STRING },
                landscapeType: { type: Type.STRING }
              }
            },
            itinerary: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.NUMBER },
                  title: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  activities: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        time: { type: Type.STRING },
                        activity: { type: Type.STRING },
                        description: { type: Type.STRING },
                        location: { type: Type.STRING }
                      }
                    }
                  }
                }
              }
            },
            tripHighlights: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            }
          }
        }
      }
    });

    const rawText = response.text || "{}";
    
    let jsonResult;
    try {
      const match = rawText.match(/\{[\s\S]*\}/);
      const jsonString = match ? match[0] : rawText;
      jsonResult = JSON.parse(jsonString);
    } catch (e) {
      console.error("AI response failed to parse:", rawText);
      throw new Error("The AI response was invalid. Please try a different video clip.");
    }

    const finalResult: AnalysisResult = {
      context: {
        destination: jsonResult?.context?.destination || "Discovering...",
        activities: Array.isArray(jsonResult?.context?.activities) ? jsonResult.context.activities : [],
        mood: jsonResult?.context?.mood || "Authentic",
        estimatedBudget: budget,
        landscapeType: jsonResult?.context?.landscapeType || "Scenic"
      },
      itinerary: (jsonResult?.itinerary || []).map((day: any) => ({
        day: day.day || 1,
        title: day.title || "Daily Discovery",
        summary: day.summary || "Explore the hidden charm and local favorites of this breathtaking destination.",
        activities: (day.activities || []).map((a: any) => ({
          time: a.time || "Morning",
          activity: a.activity || "Explore",
          description: a.description || "Begin your journey by immersing yourself in the local atmosphere.",
          location: a.location || ""
        }))
      })),
      tripHighlights: Array.isArray(jsonResult?.tripHighlights) ? jsonResult.tripHighlights : [],
      sources: []
    };

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    finalResult.sources = groundingChunks
      .filter((chunk: any) => chunk.web)
      .map((chunk: any) => ({
        title: chunk.web.title,
        uri: chunk.web.uri
      }));

    return finalResult;
  } catch (error: any) {
    console.error("Gemini Service Error:", error);
    const msg = error.message || "";
    if (msg.includes("500") || msg.includes("fetch")) {
      throw new Error("Connection failed or timed out. Please try a shorter video clip (approx. 5-10 seconds).");
    }
    throw error;
  }
}
