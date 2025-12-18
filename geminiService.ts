
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult, TravelContext, ItineraryDay } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Analyzes video snapshots.
 * Uses strict sentence formatting and daily summaries.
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
    2. Create a 3-day itinerary using ONLY FULL DESCRIPTIVE SENTENCES.
    3. For EACH DAY, provide a 2-sentence "summary" that captures the essence of that day's plans.
    4. Provide 5 final "tripHighlights" as complete, engaging sentences.
    
    Return ONLY JSON. No markdown backticks.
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
        systemInstruction: "You are a professional travel journalist. Write in an evocative, polished style using full sentences. Ensure all day summaries and activity descriptions are cohesive narratives. Use Google Search to verify specific landmarks and local favorites.",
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
                  summary: { type: Type.STRING, description: "A two-sentence narrative summary of the day's theme." },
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
              description: "5 executive summary points in full sentences."
            }
          }
        }
      }
    });

    const rawText = (response.text || "{}").trim();
    
    let jsonResult;
    try {
      const match = rawText.match(/\{[\s\S]*\}/);
      const jsonString = match ? match[0] : rawText;
      jsonResult = JSON.parse(jsonString);
    } catch (e) {
      console.error("JSON Parsing failed. Raw response:", rawText);
      throw new Error("The AI response was malformed. Please try a different video.");
    }

    const finalResult: AnalysisResult = {
      context: {
        destination: jsonResult?.context?.destination || "Unknown Destination",
        activities: Array.isArray(jsonResult?.context?.activities) ? jsonResult.context.activities : [],
        mood: jsonResult?.context?.mood || "Authentic",
        estimatedBudget: budget,
        landscapeType: jsonResult?.context?.landscapeType || "Scenic"
      },
      itinerary: (jsonResult?.itinerary || []).map((day: any) => ({
        day: day.day || 1,
        title: day.title || "Daily Discovery",
        summary: day.summary || "Embark on a unique exploration of local culture and landmarks.",
        activities: (day.activities || []).map((a: any) => ({
          time: a.time || "Morning",
          activity: a.activity || "Sightseeing",
          description: a.description || "Take a moment to enjoy the beautiful scenery around you.",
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
    if (error.status === 500 || error.message?.includes("500") || error.message?.includes("fetch")) {
      throw new Error("Connection failed. The video payload might be too large; please try a shorter 5-10 second clip.");
    }
    throw error;
  }
}
