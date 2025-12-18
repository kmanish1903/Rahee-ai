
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
  GlobeAltIcon,
  InformationCircleIcon,
  ChatBubbleLeftRightIcon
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

    // MINIMAL: 224px width for maximum stability and speed
    const TARGET_WIDTH = 224;
    const scale = TARGET_WIDTH / (video.videoWidth || 1);
    canvas.width = TARGET_WIDTH;
    canvas.height = (video.videoHeight || 1) * scale;

    const frames: string[] = [];
    const capturePoints = [0.25, 0.75];

    for (let i = 0; i < capturePoints.length; i++) {
      const pos = capturePoints[i];
      setProgressMessage(`Analyzing clip marker ${i + 1}/2...`);
      
      video.currentTime = (video.duration || 0) * pos;
      
      await new Promise((resolve) => {
        const onSeek = () => {
          video.removeEventListener('seeked', onSeek);
          resolve(null);
        };
        video.addEventListener('seeked', onSeek);
        setTimeout(onSeek, 4000); // Increased seek timeout
      });

      await new Promise(r => setTimeout(r, 300));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      // ULTRA LOW: 0.15 quality to prevent 500 errors
      const base64 = canvas.toDataURL('image/jpeg', 0.15).split(',')[1];
      frames.push(base64);
    }
    return frames;
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setState(AppState.UPLOADING);
      setProgressMessage("Initializing Rahee Engine...");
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
        hiddenVideo.onerror = () => reject(new Error("Format error. Try an MP4."));
        setTimeout(() => reject(new Error("Video load timeout.")), 20000);
      });

      setState(AppState.ANALYZING);
      const frames = await extractFrames(hiddenVideo);
      document.body.removeChild(hiddenVideo);

      setState(AppState.GENERATING);
      setProgressMessage(`Narrating your ${persona} adventure...`);
      const analysis = await analyzeVideoContext(frames, persona, budget);
      
      setResult(analysis);
      setState(AppState.COMPLETED);
    } catch (err: any) {
      console.error("Rahee Error:", err);
      setError(err.message || 'The AI service is currently busy. Please try a shorter video.');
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
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-100 antialiased">
      <nav className="sticky top-0 z-50 glass-morphism border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 cursor-pointer" onClick={reset}>
          <div className="bg-indigo-600 p-1.5 rounded-lg">
            <GlobeAltIcon className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">RAHEE AI</span>
        </div>
        <button onClick={reset} className="text-[10px] font-black text-slate-400 hover:text-indigo-600 uppercase tracking-widest transition-all">
          New Search
        </button>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-12">
        {state === AppState.IDLE && (
          <div className="max-w-3xl mx-auto text-center py-12">
            <h1 className="text-7xl font-black text-slate-900 mb-6 leading-[0.9] tracking-tighter">
              Explore your <span className="text-indigo-600 italic">vision.</span>
            </h1>
            <p className="text-xl text-slate-500 mb-12 font-medium">
              Upload a travel clip and we'll craft a narrative-driven itinerary using grounded AI intelligence.
            </p>

            <div className="grid md:grid-cols-2 gap-6 mb-12">
              <div className="bg-white p-8 rounded-[2rem] text-left border border-slate-200 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6">Trip Personalization</p>
                <div className="space-y-4">
                  <select 
                    value={persona} 
                    onChange={(e) => setPersona(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="balanced">Balanced Discovery</option>
                    <option value="thrill-seeker">Action & Adventure</option>
                    <option value="foodie">Culinary Explorer</option>
                    <option value="relaxed">Relaxed Retreat</option>
                  </select>
                  <div className="flex bg-slate-100 rounded-xl p-1">
                    <button onClick={() => setBudget('budget')} className={`flex-1 py-2 text-[10px] font-black rounded-lg transition-all ${budget === 'budget' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>SAVVY</button>
                    <button onClick={() => setBudget('luxury')} className={`flex-1 py-2 text-[10px] font-black rounded-lg transition-all ${budget === 'luxury' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>LUXURY</button>
                  </div>
                </div>
              </div>

              <label className="cursor-pointer group relative overflow-hidden rounded-[2rem]">
                <input type="file" className="hidden" accept="video/*" onChange={handleFileUpload} />
                <div className="h-full flex flex-col items-center justify-center p-8 bg-slate-900 group-hover:bg-slate-800 transition-all">
                  <div className="bg-indigo-500 p-4 rounded-2xl mb-4 group-hover:scale-110 transition-transform">
                    <CloudArrowUpIcon className="w-8 h-8 text-white" />
                  </div>
                  <p className="text-white font-black text-lg">Analyze Video</p>
                  <p className="text-slate-400 text-xs font-bold mt-1 uppercase tracking-widest">Supports MP4, MOV</p>
                </div>
              </label>
            </div>
          </div>
        )}

        {(state === AppState.UPLOADING || state === AppState.ANALYZING || state === AppState.GENERATING) && (
          <div className="flex flex-col items-center justify-center py-40 text-center">
            <div className="w-24 h-24 border-4 border-slate-100 border-t-indigo-600 rounded-full animate-spin mb-10" />
            <h2 className="text-3xl font-black text-slate-900 mb-2 tracking-tight">
              {state === AppState.UPLOADING && "Uploading Clip"}
              {state === AppState.ANALYZING && "Identifying Scene"}
              {state === AppState.GENERATING && "Writing Itinerary"}
            </h2>
            <div className="bg-indigo-50 px-6 py-2 rounded-full">
              <p className="text-indigo-600 font-black text-xs uppercase tracking-[0.2em] animate-pulse">
                {progressMessage}
              </p>
            </div>
          </div>
        )}

        {state === AppState.ERROR && (
          <div className="flex flex-col items-center py-32 text-center animate-in zoom-in-95 duration-300">
            <div className="p-6 bg-red-50 rounded-full mb-8">
              <ExclamationTriangleIcon className="w-16 h-16 text-red-500" />
            </div>
            <h2 className="text-3xl font-black text-slate-900 mb-2">Process Interrupted</h2>
            <p className="text-slate-500 mb-12 max-w-sm font-medium">{error}</p>
            <button onClick={reset} className="bg-slate-900 text-white px-12 py-5 rounded-[2rem] font-black text-sm uppercase tracking-widest hover:shadow-2xl transition-all">
              Try Another Clip
            </button>
          </div>
        )}

        {state === AppState.COMPLETED && result && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 animate-in fade-in slide-in-from-bottom-5 duration-1000">
            {/* Sidebar Meta */}
            <div className="lg:col-span-4 space-y-10">
              <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm sticky top-24">
                <div className="flex items-center gap-3 mb-10">
                  <div className="bg-indigo-600 p-2 rounded-xl">
                    <SparklesIcon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em]">Journal Meta</h3>
                </div>
                
                <div className="space-y-10">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-2">Destination</p>
                    <p className="text-4xl font-black text-slate-900 leading-none tracking-tighter">{result?.context?.destination}</p>
                  </div>

                  <div className="flex gap-2">
                    <div className="bg-slate-50 border border-slate-100 px-4 py-2 rounded-2xl text-[10px] font-black uppercase text-slate-600">{result?.context?.mood}</div>
                    <div className="bg-slate-50 border border-slate-100 px-4 py-2 rounded-2xl text-[10px] font-black uppercase text-slate-600">{result?.context?.landscapeType}</div>
                  </div>

                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-4">Activities Found</p>
                    <div className="flex flex-wrap gap-2">
                      {(result?.context?.activities || []).map((act, i) => (
                        <span key={i} className="bg-white border border-slate-200 text-slate-600 px-3 py-1.5 rounded-xl text-[10px] font-bold">
                          {act}
                        </span>
                      ))}
                    </div>
                  </div>

                  {videoUrl && (
                    <div className="pt-6">
                      <div className="rounded-[2rem] overflow-hidden border border-slate-200 shadow-lg bg-black aspect-[9/16]">
                        <video src={videoUrl} controls className="w-full h-full object-cover" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Main Narrative */}
            <div className="lg:col-span-8 space-y-20">
              <div className="border-b border-slate-200 pb-12">
                <h2 className="text-6xl font-black text-slate-900 tracking-tight mb-4">The Itinerary.</h2>
                <p className="text-slate-500 text-lg font-medium">A {budget} exploration of {result?.context?.destination} for the {persona}.</p>
              </div>

              <div className="space-y-24">
                {(result?.itinerary || []).map((day, dIdx) => (
                  <div key={dIdx} className="relative pl-12">
                    <div className="absolute left-0 top-0 bottom-0 w-[1px] bg-slate-200" />
                    <div className="absolute -left-2 top-0 w-4 h-4 bg-indigo-600 rounded-full shadow-lg shadow-indigo-200" />
                    
                    <div className="mb-12">
                      <h4 className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.5em] mb-3">Day {day.day}</h4>
                      <h3 className="text-4xl font-black text-slate-900 tracking-tight mb-6">{day.title}</h3>
                      <div className="bg-indigo-50 border-l-4 border-indigo-600 p-6 rounded-r-[2rem]">
                        <p className="text-indigo-900 font-bold leading-relaxed">{day.summary}</p>
                      </div>
                    </div>

                    <div className="space-y-8">
                      {(day?.activities || []).map((act, aIdx) => (
                        <div key={aIdx} className="group bg-white p-8 rounded-[2.5rem] border border-slate-100 hover:border-indigo-200 hover:shadow-2xl hover:shadow-slate-200/50 transition-all">
                          <div className="flex flex-col md:flex-row justify-between items-start mb-6 gap-4">
                            <div className="bg-slate-900 text-white px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest">{act.time}</div>
                            {act.location && (
                              <div className="flex items-center gap-2 bg-slate-50 px-4 py-1.5 rounded-2xl border border-slate-100">
                                <MapPinIcon className="w-4 h-4 text-indigo-500" />
                                <span className="text-[10px] font-black text-slate-600 uppercase tracking-tighter">{act.location}</span>
                              </div>
                            )}
                          </div>
                          <h5 className="text-2xl font-black text-slate-800 mb-4 group-hover:text-indigo-600 transition-colors">{act.activity}</h5>
                          <p className="text-slate-500 text-lg leading-relaxed font-medium">{act.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* TRIP SUMMARY - SENTENCES */}
              {result.tripHighlights && result.tripHighlights.length > 0 && (
                <div className="pt-24">
                  <div className="bg-slate-900 text-white rounded-[3rem] p-12 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-12 opacity-5">
                      <ChatBubbleLeftRightIcon className="w-64 h-64 rotate-12" />
                    </div>
                    <div className="relative z-10">
                      <h3 className="text-3xl font-black mb-10 tracking-tight flex items-center gap-4">
                        <SparklesIcon className="w-8 h-8 text-indigo-400" />
                        Executive Summary
                      </h3>
                      <div className="space-y-8">
                        {result.tripHighlights.map((point, pIdx) => (
                          <div key={pIdx} className="flex gap-6 items-start">
                            <div className="w-8 h-8 rounded-full bg-indigo-600/30 flex items-center justify-center flex-shrink-0 mt-1">
                              <span className="text-xs font-black text-indigo-400">{pIdx + 1}</span>
                            </div>
                            <p className="text-xl font-bold text-slate-100 leading-tight">{point}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {result?.sources?.length > 0 && (
                <div className="pt-20 border-t border-slate-200">
                  <div className="flex items-center gap-3 mb-10">
                    <InformationCircleIcon className="w-5 h-5 text-slate-400" />
                    <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em]">Intelligence Citations</h5>
                  </div>
                  <div className="flex flex-wrap gap-4">
                    {result.sources.map((src, i) => (
                      <a 
                        key={i} 
                        href={src.uri} 
                        target="_blank" 
                        rel="noopener" 
                        className="group flex items-center gap-4 bg-white border border-slate-200 p-4 rounded-3xl hover:border-indigo-600 transition-all"
                      >
                        <div className="p-2 bg-slate-50 rounded-xl group-hover:bg-indigo-50 transition-colors">
                          <CheckCircleIcon className="w-5 h-5 text-emerald-500 group-hover:text-indigo-600" />
                        </div>
                        <span className="text-xs font-bold text-slate-600 group-hover:text-slate-900 transition-colors pr-4">{src.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="py-24 border-t border-slate-200 text-center">
        <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.5em]">Powered by Rahee Intelligence Engine v2.5</p>
      </footer>
    </div>
  );
};

export default App;
