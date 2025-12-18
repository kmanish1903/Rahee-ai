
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
    Analyze these video frames. 
    Traveler Persona: ${persona}
    Budget Strategy: ${budget}
    
    1. Identify city/country.
    2. Create a 3-day itinerary with verified places.
    3. PROVIDE A FINAL EXECUTIVE SUMMARY of the trip in 5 key bullet points (tripHighlights).
    
    Return ONLY JSON.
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
        systemInstruction: "You are a travel expert. Create a personalized itinerary and a final summary. Always use real places confirmed via search. Use the provided JSON schema.",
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
            },
            tripHighlights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "5 key summary points about the entire trip experience."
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
      console.error("JSON Parsing failed:", rawText);
      throw new Error("Could not parse itinerary data.");
    }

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
    console.error("Gemini API error:", error);
    if (error.status === 500 || error.message?.includes("500")) {
      throw new Error("Service timed out. Please try again with a shorter video.");
    }
    throw error;
  }
}
