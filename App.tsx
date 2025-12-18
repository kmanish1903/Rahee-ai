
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
  GlobeAltIcon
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

    // REDUCED: 256px width to ensure the smallest possible payload for the API proxy
    const TARGET_WIDTH = 256;
    const scale = TARGET_WIDTH / (video.videoWidth || 1);
    canvas.width = TARGET_WIDTH;
    canvas.height = (video.videoHeight || 1) * scale;

    const frames: string[] = [];
    // MINIMIZED: Only 2 frames (start and middle) to prevent 500 timeout errors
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
      // LOW QUALITY: 0.3 quality is plenty for AI landmark recognition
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
      setProgressMessage(`Building ${persona} itinerary...`);
      const analysis = await analyzeVideoContext(frames, persona, budget);
      
      setResult(analysis);
      setState(AppState.COMPLETED);
    } catch (err: any) {
      console.error("Workflow Error:", err);
      setError(err.message || 'Server timeout. Please try a shorter video clip.');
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
          Reset
        </button>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {state === AppState.IDLE && (
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-6xl font-black text-slate-900 mb-6 leading-tight tracking-tighter">
              Clips to <span className="text-indigo-600">Plans.</span>
            </h1>
            <p className="text-lg text-slate-500 mb-12 font-medium">
              Upload a travel snippet. We identify the vibe and location to create a grounded, searchable itinerary.
            </p>

            <div className="grid md:grid-cols-2 gap-6 mb-12">
              <div className="bg-white p-6 rounded-3xl text-left border border-slate-200 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Customize Journey</p>
                <div className="space-y-3">
                  <select 
                    value={persona} 
                    onChange={(e) => setPersona(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="balanced">Balanced Explorer</option>
                    <option value="thrill-seeker">Adventure</option>
                    <option value="foodie">Culinary</option>
                    <option value="relaxed">Slow Travel</option>
                  </select>
                  <div className="flex bg-slate-100 rounded-xl p-1">
                    <button onClick={() => setBudget('budget')} className={`flex-1 py-2 text-[10px] font-black rounded-lg ${budget === 'budget' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}>SAVVY</button>
                    <button onClick={() => setBudget('luxury')} className={`flex-1 py-2 text-[10px] font-black rounded-lg ${budget === 'luxury' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}>LUXURY</button>
                  </div>
                </div>
              </div>

              <label className="cursor-pointer group">
                <input type="file" className="hidden" accept="video/*" onChange={handleFileUpload} />
                <div className="h-full flex flex-col items-center justify-center p-6 rounded-3xl bg-slate-900 shadow-xl group-hover:bg-slate-800 transition-all">
                  <CloudArrowUpIcon className="w-10 h-10 text-white mb-2" />
                  <p className="text-white font-bold text-sm">Upload Video</p>
                </div>
              </label>
            </div>
          </div>
        )}

        {(state === AppState.UPLOADING || state === AppState.ANALYZING || state === AppState.GENERATING) && (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <div className="w-20 h-20 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mb-8" />
            <h2 className="text-2xl font-black text-slate-900 mb-2">
              {state === AppState.UPLOADING && "Processing Video"}
              {state === AppState.ANALYZING && "Extracting Landmarks"}
              {state === AppState.GENERATING && "Consulting Maps"}
            </h2>
            <p className="text-indigo-600 font-bold text-xs uppercase tracking-widest animate-pulse">
              {progressMessage}
            </p>
          </div>
        )}

        {state === AppState.ERROR && (
          <div className="flex flex-col items-center py-24 text-center">
            <ExclamationTriangleIcon className="w-16 h-16 text-red-500 mb-6" />
            <h2 className="text-2xl font-black text-slate-900 mb-2">Something went wrong</h2>
            <p className="text-slate-500 mb-10 max-w-sm font-medium">{error}</p>
            <button onClick={reset} className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-bold text-sm hover:bg-slate-800">
              Try Again
            </button>
          </div>
        )}

        {state === AppState.COMPLETED && result && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                <h3 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-6">Discovery</h3>
                <div className="space-y-6">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Identified As</p>
                    <p className="text-2xl font-black text-slate-900">{result?.context?.destination}</p>
                  </div>
                  <div className="flex gap-2">
                    <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full text-[10px] font-black uppercase">{result?.context?.mood}</span>
                    <span className="bg-slate-50 text-slate-700 px-3 py-1 rounded-full text-[10px] font-black uppercase">{result?.context?.landscapeType}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-4">
                    {(result?.context?.activities || []).map((act, i) => (
                      <span key={i} className="bg-slate-50 border border-slate-200 text-slate-500 px-3 py-1 rounded-lg text-[10px] font-bold">
                        {act}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              {videoUrl && (
                <div className="rounded-3xl overflow-hidden shadow-xl bg-black aspect-[9/16]">
                  <video src={videoUrl} controls className="w-full h-full object-cover" />
                </div>
              )}
            </div>

            <div className="lg:col-span-8 space-y-10">
              <div className="flex items-center justify-between border-b border-slate-200 pb-8">
                <h2 className="text-4xl font-black text-slate-900 tracking-tight">The Itinerary</h2>
                <span className="bg-emerald-50 text-emerald-600 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border border-emerald-100">
                  {budget} plan
                </span>
              </div>

              <div className="space-y-12">
                {(result?.itinerary || []).map((day, dIdx) => (
                  <div key={dIdx} className="relative pl-8">
                    <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-slate-200" />
                    <div className="absolute -left-1.5 top-0 w-3 h-3 bg-indigo-600 rounded-full" />
                    <h4 className="text-xl font-black text-slate-900 mb-6">Day {day.day}: {day.title}</h4>
                    <div className="space-y-4">
                      {(day?.activities || []).map((act, aIdx) => (
                        <div key={aIdx} className="bg-white p-6 rounded-2xl border border-slate-200 hover:shadow-md transition-all">
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-[10px] font-black text-indigo-500 uppercase">{act.time}</span>
                            {act.location && (
                              <div className="flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                                <MapPinIcon className="w-3 h-3 text-slate-400" />
                                <span className="text-[9px] font-bold text-slate-500 uppercase">{act.location}</span>
                              </div>
                            )}
                          </div>
                          <h5 className="text-lg font-bold text-slate-800 mb-1">{act.activity}</h5>
                          <p className="text-slate-500 text-sm leading-relaxed">{act.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {result?.sources?.length > 0 && (
                <div className="pt-10 border-t border-slate-200">
                  <h5 className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-4">Grounded Sources</h5>
                  <div className="flex flex-wrap gap-2">
                    {result.sources.map((src, i) => (
                      <a key={i} href={src.uri} target="_blank" rel="noopener" className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100 hover:bg-indigo-100 transition-colors">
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
    </div>
  );
};

export default App;
