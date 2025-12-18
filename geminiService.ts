
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, TravelContext, ItineraryDay } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Analyzes video snapshots.
 * Uses a simplified prompt structure to avoid 500 timeout errors on the proxy.
 */
export async function analyzeVideoContext(
  base64Frames: string[], 
  persona: string = 'balanced',
  budget: string = 'budget'
): Promise<AnalysisResult> {
  const modelName = "gemini-3-flash-preview";
  
  const userContent = `
    Based on these 2 video frames, identify the city/country.
    Create a 3-day itinerary.
    Traveler Persona: ${persona}
    Budget: ${budget}
    
    IMPORTANT: Provide only the JSON. Use real-world places.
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
        systemInstruction: "You are a travel expert. Identify locations from images and return a JSON itinerary. Always use real places confirmed via search. Use the provided JSON schema.",
        responseMimeType: "application/json",
        tools: [{ googleSearch: {} }],
        responseSchema: {
          type: Type.OBJECT,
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
            }
          }
        }
      }
    });

    const rawText = response.text || "{}";
    
    let jsonResult;
    try {
      // Find JSON block even if model prepends text
      const match = rawText.match(/\{[\s\S]*\}/);
      const jsonString = match ? match[0] : rawText;
      jsonResult = JSON.parse(jsonString);
    } catch (e) {
      console.error("JSON Parsing failed:", rawText);
      throw new Error("Could not parse itinerary data.");
    }

    // Defensive mapping to ensure UI consistency
    const finalResult: AnalysisResult = {
      context: {
        destination: jsonResult?.context?.destination || "Unknown Location",
        activities: Array.isArray(jsonResult?.context?.activities) ? jsonResult.context.activities : [],
        mood: jsonResult?.context?.mood || "Adventurous",
        estimatedBudget: budget,
        landscapeType: jsonResult?.context?.landscapeType || "Scenic"
      },
      itinerary: (jsonResult?.itinerary || []).map((day: any) => ({
        day: day.day || 1,
        title: day.title || "Daily Discovery",
        activities: (day.activities || []).map((a: any) => ({
          time: a.time || "Daytime",
          activity: a.activity || "Explore",
          description: a.description || "Enjoy the local sights.",
          location: a.location || ""
        }))
      })),
      sources: []
    };

    // Extract grounding URLs
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    finalResult.sources = groundingChunks
      .filter((chunk: any) => chunk.web)
      .map((chunk: any) => ({
        title: chunk.web.title,
        uri: chunk.web.uri
      }));

    return finalResult;
  } catch (error: any) {
    console.error("Gemini API error:", error);
    if (error.status === 500 || error.message?.includes("500")) {
      throw new Error("The search service timed out. Try a shorter video.");
    }
    throw error;
  }
}
