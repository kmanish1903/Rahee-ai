
import React, { useState, useCallback } from 'react';
import { analyzeVideoContext } from './geminiService';
import { AppState, AnalysisResult } from './types';
import { 
  CloudArrowUpIcon, 
  MapPinIcon, 
  SparklesIcon, 
  VideoCameraIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  AdjustmentsHorizontalIcon,
  GlobeAltIcon,
  ListBulletIcon,
  ArrowRightCircleIcon
} from '@heroicons/react/24/outline';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.IDLE);
  const [progressMessage, setProgressMessage] = useState<string>('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  
  const [persona, setPersona] = useState<string>('balanced');
  const [budget, setBudget] = useState<'budget' | 'luxury'>('budget');

  const extractFrames = useCallback(async (video: HTMLVideoElement): Promise<string[]> => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    const TARGET_WIDTH = 256;
    const scale = TARGET_WIDTH / (video.videoWidth || 1);
    canvas.width = TARGET_WIDTH;
    canvas.height = (video.videoHeight || 1) * scale;

    const frames: string[] = [];
    const capturePoints = [0.2, 0.6];

    for (let i = 0; i < capturePoints.length; i++) {
      const pos = capturePoints[i];
      setProgressMessage(`Capturing scene ${i + 1}/2...`);
      
      video.currentTime = (video.duration || 0) * pos;
      
      await new Promise((resolve) => {
        const onSeek = () => {
          video.removeEventListener('seeked', onSeek);
          resolve(null);
        };
        video.addEventListener('seeked', onSeek);
        setTimeout(onSeek, 3000);
      });

      await new Promise(r => setTimeout(r, 200));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL('image/jpeg', 0.3).split(',')[1];
      frames.push(base64);
    }
    return frames;
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setState(AppState.UPLOADING);
      setProgressMessage("Preparing footage...");
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      
      const hiddenVideo = document.createElement('video');
      hiddenVideo.style.position = 'fixed';
      hiddenVideo.style.opacity = '0';
      hiddenVideo.muted = true;
      hiddenVideo.playsInline = true;
      hiddenVideo.src = url;
      document.body.appendChild(hiddenVideo);

      await new Promise((resolve, reject) => {
        hiddenVideo.onloadedmetadata = () => resolve(null);
        hiddenVideo.onerror = () => reject(new Error("Video format not supported."));
        setTimeout(() => reject(new Error("Timeout initializing video.")), 15000);
      });

      setState(AppState.ANALYZING);
      const frames = await extractFrames(hiddenVideo);
      document.body.removeChild(hiddenVideo);

      setState(AppState.GENERATING);
      setProgressMessage(`Curating your ${persona} trip...`);
      const analysis = await analyzeVideoContext(frames, persona, budget);
      
      setResult(analysis);
      setState(AppState.COMPLETED);
    } catch (err: any) {
      console.error("Workflow Error:", err);
      setError(err.message || 'Server timeout. Please try again.');
      setState(AppState.ERROR);
    }
  };

  const reset = () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(null);
    setResult(null);
    setError(null);
    setState(AppState.IDLE);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-100">
      <nav className="sticky top-0 z-50 glass-morphism border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 cursor-pointer" onClick={reset}>
          <div className="bg-indigo-600 p-2 rounded-lg shadow-lg">
            <GlobeAltIcon className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900">RAHEE AI</span>
        </div>
        <button onClick={reset} className="text-xs font-bold text-slate-400 hover:text-indigo-600 transition-colors uppercase tracking-widest">
          Start Over
        </button>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {state === AppState.IDLE && (
          <div className="max-w-3xl mx-auto text-center py-10">
            <h1 className="text-6xl font-black text-slate-900 mb-6 leading-tight tracking-tighter">
              Clips to <span className="text-indigo-600">Journeys.</span>
            </h1>
            <p className="text-lg text-slate-500 mb-12 font-medium">
              Turn your travel videos into high-quality itineraries. Powered by AI to detect your destination and curate the perfect trip.
            </p>

            <div className="grid md:grid-cols-2 gap-6 mb-12">
              <div className="bg-white p-6 rounded-3xl text-left border border-slate-200 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Journey Style</p>
                <div className="space-y-3">
                  <select 
                    value={persona} 
                    onChange={(e) => setPersona(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="balanced">Balanced Explorer</option>
                    <option value="thrill-seeker">Adventure Seeker</option>
                    <option value="foodie">Culinary Tours</option>
                    <option value="relaxed">Slow & Steady</option>
                  </select>
                  <div className="flex bg-slate-100 rounded-xl p-1">
                    <button onClick={() => setBudget('budget')} className={`flex-1 py-2 text-[10px] font-black rounded-lg transition-all ${budget === 'budget' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>SAVVY</button>
                    <button onClick={() => setBudget('luxury')} className={`flex-1 py-2 text-[10px] font-black rounded-lg transition-all ${budget === 'luxury' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>LUXURY</button>
                  </div>
                </div>
              </div>

              <label className="cursor-pointer group">
                <input type="file" className="hidden" accept="video/*" onChange={handleFileUpload} />
                <div className="h-full flex flex-col items-center justify-center p-8 rounded-3xl bg-slate-900 shadow-xl group-hover:bg-slate-800 group-hover:scale-[1.02] transition-all">
                  <VideoCameraIcon className="w-12 h-12 text-white mb-3" />
                  <p className="text-white font-bold text-base">Upload Travel Clip</p>
                  <p className="text-slate-400 text-xs mt-1">MP4 or MOV recommended</p>
                </div>
              </label>
            </div>
          </div>
        )}

        {(state === AppState.UPLOADING || state === AppState.ANALYZING || state === AppState.GENERATING) && (
          <div className="flex flex-col items-center justify-center py-32 text-center animate-in fade-in duration-500">
            <div className="w-20 h-20 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mb-8" />
            <h2 className="text-2xl font-black text-slate-900 mb-2">
              {state === AppState.UPLOADING && "Processing Footage"}
              {state === AppState.ANALYZING && "Identifying Scene"}
              {state === AppState.GENERATING && "Crafting Itinerary"}
            </h2>
            <p className="text-indigo-600 font-bold text-xs uppercase tracking-widest animate-pulse">
              {progressMessage}
            </p>
          </div>
        )}

        {state === AppState.ERROR && (
          <div className="flex flex-col items-center py-24 text-center">
            <ExclamationTriangleIcon className="w-16 h-16 text-red-500 mb-6" />
            <h2 className="text-2xl font-black text-slate-900 mb-2">Request Failed</h2>
            <p className="text-slate-500 mb-10 max-w-sm font-medium">{error}</p>
            <button onClick={reset} className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-bold text-sm hover:bg-slate-800 transition-colors">
              Try Again
            </button>
          </div>
        )}

        {state === AppState.COMPLETED && result && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 animate-in fade-in slide-in-from-bottom-5 duration-700">
            {/* Sidebar with Meta Data */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm sticky top-24">
                <h3 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-6 flex items-center gap-2">
                  <SparklesIcon className="w-4 h-4" /> Destination Insights
                </h3>
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Identified Location</p>
                    <p className="text-2xl font-black text-slate-900 leading-tight">{result?.context?.destination}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tight">{result?.context?.mood}</span>
                    <span className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tight">{result?.context?.landscapeType}</span>
                  </div>
                  <div className="pt-4 space-y-3">
                    <p className="text-[10px] font-black text-slate-400 uppercase">Relevant Activities</p>
                    <div className="flex flex-wrap gap-2">
                      {(result?.context?.activities || []).map((act, i) => (
                        <span key={i} className="bg-slate-50 border border-slate-200 text-slate-500 px-2.5 py-1 rounded-lg text-[10px] font-bold">
                          {act}
                        </span>
                      ))}
                    </div>
                  </div>
                  {videoUrl && (
                    <div className="pt-6">
                      <div className="rounded-2xl overflow-hidden border border-slate-100 shadow-md aspect-[9/16] bg-black">
                        <video src={videoUrl} controls className="w-full h-full object-cover" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Main Itinerary Content */}
            <div className="lg:col-span-8 space-y-12">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-8">
                <div>
                  <h2 className="text-4xl font-black text-slate-900 tracking-tight">The Itinerary</h2>
                  <p className="text-slate-400 text-sm font-medium mt-1">Custom {budget} plan generated for you.</p>
                </div>
                <div className="flex gap-2">
                  <span className="bg-slate-900 text-white px-4 py-2 rounded-2xl text-[10px] font-black uppercase tracking-widest">
                    3 Days
                  </span>
                </div>
              </div>

              <div className="space-y-16">
                {(result?.itinerary || []).map((day, dIdx) => (
                  <div key={dIdx} className="relative pl-10">
                    <div className="absolute left-0 top-0 bottom-0 w-[1px] bg-slate-200" />
                    <div className="absolute -left-2 top-0 w-4 h-4 bg-white border-2 border-indigo-600 rounded-full flex items-center justify-center shadow-sm">
                      <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full" />
                    </div>
                    
                    <div className="mb-8">
                      <h4 className="text-2xl font-black text-slate-900 flex items-center gap-3">
                        Day {day.day}: <span className="text-indigo-600 italic">{day.title}</span>
                      </h4>
                    </div>

                    <div className="grid gap-6">
                      {(day?.activities || []).map((act, aIdx) => (
                        <div key={aIdx} className="bg-white p-7 rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl hover:scale-[1.01] transition-all group">
                          <div className="flex flex-col sm:flex-row justify-between items-start mb-4 gap-2">
                            <span className="text-[11px] font-black text-indigo-500 uppercase bg-indigo-50 px-3 py-1 rounded-full group-hover:bg-indigo-600 group-hover:text-white transition-colors">{act.time}</span>
                            {act.location && (
                              <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1 rounded-xl border border-slate-100">
                                <MapPinIcon className="w-4 h-4 text-slate-400" />
                                <span className="text-[10px] font-bold text-slate-600 uppercase">{act.location}</span>
                              </div>
                            )}
                          </div>
                          <h5 className="text-xl font-bold text-slate-800 mb-2 leading-tight">{act.activity}</h5>
                          <p className="text-slate-500 text-base leading-relaxed">{act.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* TRIP SUMMARY SECTION - Executive Highlights */}
              {result.tripHighlights && result.tripHighlights.length > 0 && (
                <div className="pt-16 pb-12">
                  <div className="bg-slate-900 text-white rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-8 opacity-10">
                      <ListBulletIcon className="w-48 h-48 rotate-12" />
                    </div>
                    <div className="relative z-10">
                      <div className="flex items-center gap-3 mb-8">
                        <div className="bg-indigo-500 p-2 rounded-xl">
                          <SparklesIcon className="w-6 h-6 text-white" />
                        </div>
                        <h3 className="text-2xl font-black uppercase tracking-tight">Trip Highlights & Summary</h3>
                      </div>
                      <div className="grid gap-5">
                        {result.tripHighlights.map((point, pIdx) => (
                          <div key={pIdx} className="flex items-start gap-4">
                            <ArrowRightCircleIcon className="w-6 h-6 text-indigo-400 mt-0.5 flex-shrink-0" />
                            <p className="text-lg font-medium text-slate-200 leading-snug">{point}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {result?.sources?.length > 0 && (
                <div className="pt-10 border-t border-slate-200">
                  <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6">Grounding Sources (Web Search)</h5>
                  <div className="flex flex-wrap gap-3">
                    {result.sources.map((src, i) => (
                      <a 
                        key={i} 
                        href={src.uri} 
                        target="_blank" 
                        rel="noopener" 
                        className="text-[11px] font-bold text-indigo-600 bg-white px-4 py-2 rounded-2xl border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all flex items-center gap-2"
                      >
                        <CheckCircleIcon className="w-4 h-4 text-emerald-500" />
                        {src.title}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="py-20 border-t border-slate-200 text-center">
        <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em]">© 2024 Rahee Intelligence Engine</p>
      </footer>
    </div>
  );
};

export default App;
