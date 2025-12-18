
export interface TravelContext {
  destination: string;
  activities: string[];
  mood: string;
  estimatedBudget: string;
  landscapeType: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  summary: string; // Narrative summary for the day
  activities: {
    time: string;
    activity: string;
    description: string;
    location?: string;
  }[];
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface AnalysisResult {
  context: TravelContext;
  itinerary: ItineraryDay[];
  sources: GroundingSource[];
  tripHighlights: string[]; 
}

export enum AppState {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  ANALYZING = 'ANALYZING',
  GENERATING = 'GENERATING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}
