
import React, { useState, useCallback } from 'react';
import { analyzeVideoContext } from './geminiService.ts';
import { AppState, AnalysisResult } from './types.ts';
import { 
  CloudArrowUpIcon, 
  MapPinIcon, 
  SparklesIcon, 
  VideoCameraIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  GlobeAltIcon,
  BookmarkSquareIcon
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

    const TARGET_WIDTH = 224;
    const scale = TARGET_WIDTH / (video.videoWidth || 1);
    canvas.width = TARGET_WIDTH;
    canvas.height = (video.videoHeight || 1) * scale;

    const frames: string[] = [];
    const capturePoints = [0.25, 0.5, 0.75];

    for (let i = 0; i < capturePoints.length; i++) {
      const pos = capturePoints[i];
      setProgressMessage(`Extracting scene ${i + 1} of ${capturePoints.length}...`);
      
      video.currentTime = (video.duration || 0) * pos;
      
      await new Promise((resolve) => {
        const onSeek = () => {
          video.removeEventListener('seeked', onSeek);
          resolve(null);
        };
        video.addEventListener('seeked', onSeek);
        setTimeout(onSeek, 5000);
      });

      await new Promise(r => setTimeout(r, 200));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL('image/jpeg', 0.2).split(',')[1];
      frames.push(base64);
    }
    return frames;
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setError(null);
      setState(AppState.UPLOADING);
      setProgressMessage("Preparing video data...");
      
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      
      const hiddenVideo = document.createElement('video');
      hiddenVideo.muted = true;
      hiddenVideo.playsInline = true;
      hiddenVideo.src = url;

      await new Promise((resolve, reject) => {
        hiddenVideo.onloadedmetadata = () => resolve(null);
        hiddenVideo.onerror = () => reject(new Error("Video file error. Please try an MP4 or MOV."));
        setTimeout(() => reject(new Error("Video load timeout. Check your file size.")), 15000);
      });

      setState(AppState.ANALYZING);
      const frames = await extractFrames(hiddenVideo);
      
      setState(AppState.GENERATING);
      setProgressMessage(`Generating your ${persona} itinerary...`);
      const analysis = await analyzeVideoContext(frames, persona, budget);
      
      setResult(analysis);
      setState(AppState.COMPLETED);
    } catch (err: any) {
      console.error("Workflow Failure:", err);
      setError(err.message || "An unexpected error occurred during analysis.");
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
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-100 antialiased font-['Plus_Jakarta_Sans']">
      <nav className="sticky top-0 z-50 glass-morphism px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3 cursor-pointer" onClick={reset}>
          <div className="bg-indigo-600 p-1.5 rounded-xl shadow-lg shadow-indigo-200">
            <GlobeAltIcon className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-slate-900">RAHEE AI</span>
        </div>
        <button onClick={reset} className="text-[11px] font-bold text-slate-400 hover:text-indigo-600 uppercase tracking-widest transition-all">
          New Search
        </button>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-12">
        {state === AppState.IDLE && (
          <div className="max-w-4xl mx-auto text-center py-16 animate-in fade-in duration-1000">
            <h1 className="text-8xl font-black text-slate-900 mb-8 leading-[0.85] tracking-tighter">
              Clips to <span className="text-indigo-600 italic">Journeys.</span>
            </h1>
            <p className="text-2xl text-slate-500 mb-16 font-medium max-w-2xl mx-auto leading-tight">
              A professional travel engine that turns your simple clips into narrative itineraries powered by grounded intelligence.
            </p>

            <div className="grid md:grid-cols-2 gap-8 mb-16">
              <div className="bg-white p-10 rounded-[3rem] text-left border border-slate-200 shadow-sm">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-8">Personalization</p>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Travel Style</label>
                    <select 
                      value={persona} 
                      onChange={(e) => setPersona(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-600 shadow-sm"
                    >
                      <option value="balanced">Balanced Explorer</option>
                      <option value="thrill-seeker">Action Seeker</option>
                      <option value="foodie">Culinary Curator</option>
                      <option value="relaxed">Slow & Steady</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-500 uppercase ml-1">Investment Level</label>
                    <div className="flex bg-slate-100 border border-slate-200 rounded-2xl p-1.5 shadow-sm">
                      <button onClick={() => setBudget('budget')} className={`flex-1 py-3 text-[11px] font-black rounded-xl transition-all ${budget === 'budget' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'text-slate-500 hover:text-slate-900'}`}>SAVVY</button>
                      <button onClick={() => setBudget('luxury')} className={`flex-1 py-3 text-[11px] font-black rounded-xl transition-all ${budget === 'luxury' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'text-slate-500 hover:text-slate-900'}`}>LUXURY</button>
                    </div>
                  </div>
                </div>
              </div>

              <label className="cursor-pointer group relative">
                <input type="file" className="hidden" accept="video/*" onChange={handleFileUpload} />
                <div className="h-full flex flex-col items-center justify-center p-12 bg-slate-900 rounded-[3rem] group-hover:bg-slate-800 transition-all border-4 border-transparent group-hover:border-indigo-500/30">
                  <div className="bg-indigo-600 p-6 rounded-3xl mb-6 group-hover:scale-110 transition-transform shadow-xl shadow-indigo-500/20">
                    <VideoCameraIcon className="w-10 h-10 text-white" />
                  </div>
                  <p className="text-white font-extrabold text-xl mb-1 text-center">Analyze Video Clip</p>
                  <p className="text-slate-400 text-xs font-bold uppercase tracking-widest text-center">MP4 or MOV recommended</p>
                </div>
              </label>
            </div>
          </div>
        )}

        {(state === AppState.UPLOADING || state === AppState.ANALYZING || state === AppState.GENERATING) && (
          <div className="flex flex-col items-center justify-center py-48 text-center">
            <div className="relative mb-12">
              <div className="w-28 h-28 border-2 border-slate-200 rounded-full" />
              <div className="absolute top-0 w-28 h-28 border-t-2 border-indigo-600 rounded-full animate-spin" />
            </div>
            <h2 className="text-4xl font-black text-slate-900 mb-4 tracking-tighter uppercase">Processing</h2>
            <div className="bg-indigo-50 px-8 py-3 rounded-full inline-block">
              <p className="text-indigo-600 font-black text-[10px] uppercase tracking-[0.3em] animate-pulse">
                {progressMessage}
              </p>
            </div>
          </div>
        )}

        {state === AppState.ERROR && (
          <div className="flex flex-col items-center py-32 text-center max-w-md mx-auto animate-in zoom-in-95">
            <div className="p-8 bg-red-50 rounded-[2.5rem] mb-10">
              <ExclamationTriangleIcon className="w-12 h-12 text-red-500" />
            </div>
            <h2 className="text-4xl font-black text-slate-900 mb-4 tracking-tighter">Analysis Interrupted</h2>
            <p className="text-slate-500 mb-12 font-medium leading-relaxed">{error}</p>
            <button onClick={reset} className="bg-slate-900 text-white px-12 py-5 rounded-2xl font-black text-xs uppercase tracking-widest hover:scale-[1.02] transition-all">
              Try Again
            </button>
          </div>
        )}

        {state === AppState.COMPLETED && result && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 animate-in fade-in slide-in-from-bottom-5 duration-1000">
            <div className="lg:col-span-4 space-y-10">
              <div className="bg-white p-12 rounded-[4rem] sticky top-24 border border-slate-200 shadow-sm">
                <div className="flex items-center gap-3 mb-12">
                  <div className="bg-indigo-600 p-2 rounded-xl">
                    <BookmarkSquareIcon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em]">TRIP Intel</h3>
                </div>
                
                <div className="space-y-12">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase mb-3 tracking-widest">Destination</p>
                    <p className="text-5xl font-black text-slate-900 leading-[0.9] tracking-tighter uppercase">{result?.context?.destination}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-2xl text-[10px] font-black uppercase shadow-sm">{result?.context?.mood}</span>
                    <span className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-2xl text-[10px] font-black uppercase shadow-sm">{result?.context?.landscapeType}</span>
                  </div>

                  {videoUrl && (
                    <div className="pt-8">
                      <div className="rounded-[2.5rem] overflow-hidden border border-slate-200 shadow-2xl bg-black aspect-[9/16]">
                        <video src={videoUrl} controls className="w-full h-full object-cover" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-24">
              <header className="border-b border-slate-200 pb-16">
                <h2 className="text-7xl font-black text-slate-900 tracking-tighter mb-6 leading-none">The Narrative.</h2>
                <p className="text-slate-400 text-xl font-medium uppercase tracking-tight">Personalized 3-Day Explorer Journal</p>
              </header>

              <div className="space-y-32">
                {(result?.itinerary || []).map((day, dIdx) => (
                  <div key={dIdx} className="relative">
                    <div className="absolute -left-12 top-0 bottom-0 w-[1px] bg-slate-200" />
                    <div className="absolute -left-[3.25rem] top-0 w-4 h-4 bg-indigo-600 rounded-full border-4 border-white shadow-xl" />
                    
                    <div className="mb-16">
                      <div className="flex items-center gap-4 mb-4">
                        <span className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.4em]">DAY {day.day}</span>
                        <div className="h-px w-12 bg-indigo-100" />
                      </div>
                      <h3 className="text-5xl font-black text-slate-900 tracking-tighter mb-8 uppercase">{day.title}</h3>
                      <div className="bg-white border-2 border-slate-100 p-10 rounded-[3rem] shadow-sm">
                        <p className="text-slate-700 text-xl font-bold leading-relaxed italic">"{day.summary}"</p>
                      </div>
                    </div>

                    <div className="space-y-10">
                      {(day?.activities || []).map((act, aIdx) => (
                        <div key={aIdx} className="group bg-white p-10 rounded-[3rem] border border-slate-100 hover:border-indigo-100 hover:shadow-3xl transition-all cursor-default">
                          <div className="flex flex-col md:flex-row justify-between items-start mb-8 gap-4">
                            <div className="bg-slate-900 text-white px-5 py-2 rounded-2xl text-[11px] font-black uppercase tracking-widest">{act.time}</div>
                            {act.location && (
                              <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-2xl">
                                <MapPinIcon className="w-4 h-4 text-indigo-600" />
                                <span className="text-[11px] font-black text-slate-500 uppercase tracking-tight">{act.location}</span>
                              </div>
                            )}
                          </div>
                          <h5 className="text-3xl font-black text-slate-800 mb-4 group-hover:text-indigo-600 transition-colors leading-tight">{act.activity}</h5>
                          <p className="text-slate-500 text-xl leading-relaxed font-medium">{act.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {result.tripHighlights && result.tripHighlights.length > 0 && (
                <section className="pt-32">
                  <div className="bg-slate-900 text-white rounded-[4rem] p-16 shadow-3xl relative overflow-hidden">
                    <div className="absolute -bottom-20 -right-20 opacity-[0.03]">
                      <SparklesIcon className="w-96 h-96" />
                    </div>
                    <div className="relative z-10">
                      <h3 className="text-5xl font-black mb-16 tracking-tighter uppercase">Highlights.</h3>
                      <div className="space-y-12">
                        {result.tripHighlights.map((point, pIdx) => (
                          <div key={pIdx} className="flex gap-8 items-start group">
                            <div className="w-12 h-12 rounded-2xl bg-indigo-600/30 flex items-center justify-center flex-shrink-0 mt-1">
                              <span className="text-sm font-black text-indigo-400">{pIdx + 1}</span>
                            </div>
                            <p className="text-2xl font-bold text-slate-100 leading-snug">{point}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {result?.sources?.length > 0 && (
                <footer className="pt-32 border-t border-slate-200">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.5em] mb-10">Intelligence Citation</p>
                  <div className="flex flex-wrap gap-4">
                    {result.sources.map((src, i) => (
                      <a 
                        key={i} 
                        href={src.uri} 
                        target="_blank" 
                        rel="noopener" 
                        className="group flex items-center gap-4 bg-white border border-slate-200 p-5 rounded-[2rem] hover:border-indigo-600 hover:shadow-xl transition-all"
                      >
                        <div className="bg-slate-50 p-2.5 rounded-xl group-hover:bg-indigo-50 transition-colors">
                          <CheckCircleIcon className="w-5 h-5 text-emerald-500" />
                        </div>
                        <span className="text-sm font-bold text-slate-600 group-hover:text-slate-900 pr-4">{src.title}</span>
                      </a>
                    ))}
                  </div>
                </footer>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="py-32 text-center opacity-30 border-t border-slate-200">
        <p className="text-[10px] font-black uppercase tracking-[0.8em]">Rahee AI • Powered by Gemini 3</p>
      </footer>
    </div>
  );
};

export default App;
