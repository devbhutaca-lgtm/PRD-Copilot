import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, 
  Sparkles, 
  Target, 
  Users, 
  AlertCircle, 
  Trophy, 
  ChevronRight, 
  FileText, 
  BarChart3, 
  Clock, 
  Zap,
  ArrowRight,
  Loader2,
  CheckCircle2,
  X,
  Download,
  Copy,
  LayoutDashboard,
  Lightbulb,
  History,
  Save,
  Search,
  Settings,
  Grid,
  Menu,
  MoreVertical,
  Share2,
  Trash2,
  ChevronLeft,
  Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { 
  generateRoadmapHypotheses, 
  generatePRD, 
  type Hypothesis, 
  type ProductContext 
} from './services/geminiService';
import { cn } from './lib/utils';

interface PRDVersion {
  id: string;
  hypothesis_id: string;
  title: string;
  content: string;
  version_id: string;
  created_at: string;
}

export default function App() {
  const [context, setContext] = useState<ProductContext>({
    domain: '',
    targetAudience: '',
    painPoints: '',
    goals: ''
  });
  const [hypotheses, setHypotheses] = useState<Hypothesis[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedHypothesis, setSelectedHypothesis] = useState<Hypothesis | null>(null);
  const [prd, setPrd] = useState<string | null>(null);
  const [isGeneratingPRD, setIsGeneratingPRD] = useState(false);
  const [view, setView] = useState<'setup' | 'dashboard' | 'prd'>('setup');
  const [versions, setVersions] = useState<PRDVersion[]>([]);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const prdRef = useRef<HTMLDivElement>(null);

  const handleGenerateHypotheses = async () => {
    if (!context.domain || !context.targetAudience) return;
    setIsGenerating(true);
    try {
      const results = await generateRoadmapHypotheses(context);
      setHypotheses(results);
      setView('dashboard');
    } catch (error) {
      console.error("Error generating hypotheses:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExpandToPRD = async (hypo: Hypothesis) => {
    setSelectedHypothesis(hypo);
    setIsGeneratingPRD(true);
    setView('prd');
    setPrd(null);
    try {
      const result = await generatePRD(hypo, context);
      setPrd(result);
      fetchVersions(hypo.id);
    } catch (error) {
      console.error("Error generating PRD:", error);
    } finally {
      setIsGeneratingPRD(false);
    }
  };

  const fetchVersions = async (hypoId: string) => {
    try {
      const res = await fetch(`/api/versions/${hypoId}`);
      if (!res.ok) throw new Error('Backend unavailable');
      const data = await res.json();
      setVersions(data);
    } catch (error) {
      console.warn("Backend unavailable, falling back to localStorage");
      const localVersions = localStorage.getItem(`prd_versions_${hypoId}`);
      if (localVersions) {
        setVersions(JSON.parse(localVersions));
      }
    }
  };

  const handleFinalize = async () => {
    if (!selectedHypothesis || !prd) return;
    setIsFinalizing(true);
    const versionId = `v${versions.length + 1}.0`;
    const newVersion = {
      id: `${selectedHypothesis.id}-${Date.now()}`,
      hypothesis_id: selectedHypothesis.id,
      title: selectedHypothesis.title,
      content: prd,
      version_id: versionId,
      created_at: new Date().toISOString()
    };

    try {
      const res = await fetch('/api/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hypothesis_id: selectedHypothesis.id,
          title: selectedHypothesis.title,
          content: prd,
          version_id: versionId
        })
      });
      
      if (res.ok) {
        fetchVersions(selectedHypothesis.id);
      } else {
        throw new Error('Backend save failed');
      }
    } catch (error) {
      console.warn("Saving to localStorage as fallback");
      const updatedVersions = [newVersion, ...versions];
      setVersions(updatedVersions);
      localStorage.setItem(`prd_versions_${selectedHypothesis.id}`, JSON.stringify(updatedVersions));
    } finally {
      setIsFinalizing(false);
    }
  };

  const downloadPDF = async () => {
    if (!prdRef.current) return;
    const canvas = await html2canvas(prdRef.current);
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(`${selectedHypothesis?.title || 'PRD'}.pdf`);
  };

  const reset = () => {
    setHypotheses([]);
    setPrd(null);
    setSelectedHypothesis(null);
    setView('setup');
    setVersions([]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Simple Header */}
      <header className="h-14 border-b bg-white flex items-center justify-between px-6 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 bg-slate-900 rounded flex items-center justify-center">
            <Layers className="text-white w-4 h-4" />
          </div>
          <h1 className="font-semibold text-base tracking-tight text-slate-900 cursor-pointer" onClick={reset}>
            PRD Copilot
          </h1>
        </div>
        
        <div className="flex items-center gap-4">
          {view !== 'setup' && (
            <button 
              onClick={reset}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              New Project
            </button>
          )}
          <div className="h-7 w-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center">
            <Users className="w-3.5 h-3.5 text-slate-500" />
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          {view === 'setup' && (
            <motion.div 
              key="setup"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center p-6"
            >
              <div className="w-full max-w-xl space-y-8">
                <div className="space-y-2 text-center">
                  <h2 className="text-3xl font-bold text-slate-900">Start a new project</h2>
                  <p className="text-slate-500">Define your product context to generate roadmap hypotheses.</p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-6 card-shadow">
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Product Domain</label>
                        <input 
                          type="text" 
                          placeholder="e.g. Fintech, SaaS"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all text-sm"
                          value={context.domain}
                          onChange={(e) => setContext({...context, domain: e.target.value})}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Target Audience</label>
                        <input 
                          type="text" 
                          placeholder="e.g. SMB Owners"
                          className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all text-sm"
                          value={context.targetAudience}
                          onChange={(e) => setContext({...context, targetAudience: e.target.value})}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Key Pain Points</label>
                      <textarea 
                        placeholder="What problems are you solving?"
                        rows={3}
                        className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all text-sm resize-none"
                        value={context.painPoints}
                        onChange={(e) => setContext({...context, painPoints: e.target.value})}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Strategic Goals</label>
                      <textarea 
                        placeholder="What does success look like?"
                        rows={2}
                        className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all text-sm resize-none"
                        value={context.goals}
                        onChange={(e) => setContext({...context, goals: e.target.value})}
                      />
                    </div>
                  </div>

                  <button 
                    onClick={handleGenerateHypotheses}
                    disabled={isGenerating || !context.domain || !context.targetAudience}
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 text-white font-bold rounded-lg flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate Roadmap
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 p-8 max-w-6xl mx-auto w-full overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Roadmap Hypotheses</h2>
                  <p className="text-sm text-slate-500">Strategic opportunities for {context.domain}</p>
                </div>
                <button 
                  onClick={() => setView('setup')}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors border rounded-lg"
                >
                  Edit Context
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {hypotheses.map((hypo, idx) => (
                  <motion.div 
                    key={hypo.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="bg-white rounded-xl border border-slate-200 p-6 card-shadow hover:card-shadow-hover transition-all flex flex-col group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex gap-2">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border",
                          hypo.impact === 'High' ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-700 border-slate-200"
                        )}>
                          {hypo.impact} Impact
                        </span>
                      </div>
                    </div>

                    <h3 className="font-bold text-slate-900 mb-2 leading-tight">{hypo.title}</h3>
                    <p className="text-sm text-slate-600 mb-6 flex-1 italic line-clamp-3">"{hypo.statement}"</p>

                    <div className="space-y-4 pt-4 border-t border-slate-50">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        <span>Confidence</span>
                        <span className="text-slate-900">{hypo.confidence}%</span>
                      </div>
                      <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-slate-900 rounded-full" style={{ width: `${hypo.confidence}%` }} />
                      </div>
                      <button 
                        onClick={() => handleExpandToPRD(hypo)}
                        className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-xs flex items-center justify-center gap-2 transition-all"
                      >
                        Expand to PRD <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

          {view === 'prd' && (
            <motion.div 
              key="prd"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex overflow-hidden"
            >
              {/* Sidebar */}
              <div className="w-64 border-r bg-slate-50 flex flex-col">
                <div className="p-4 border-b bg-white">
                  <button 
                    onClick={() => setView('dashboard')}
                    className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors uppercase tracking-widest"
                  >
                    <ChevronLeft className="w-4 h-4" /> Dashboard
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 space-y-6">
                  <div>
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 px-2">History</h3>
                    <div className="space-y-1">
                      {versions.map((v) => (
                        <button 
                          key={v.id}
                          onClick={() => setPrd(v.content)}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-white hover:card-shadow transition-all flex flex-col"
                        >
                          <span className="text-xs font-bold text-slate-900">{v.version_id}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(v.created_at).toLocaleDateString()} • {new Date(v.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </button>
                      ))}
                      {versions.length === 0 && (
                        <p className="text-[10px] text-slate-400 italic px-3">No versions saved</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200">
                    <button onClick={downloadPDF} className="w-full text-left px-3 py-2 rounded-lg hover:bg-white hover:card-shadow transition-all flex items-center gap-3 text-xs font-medium text-slate-700">
                      <Download className="w-4 h-4 text-slate-400" /> Download PDF
                    </button>
                    <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-white hover:card-shadow transition-all flex items-center gap-3 text-xs font-medium text-slate-700">
                      <Share2 className="w-4 h-4 text-slate-400" /> Share
                    </button>
                  </div>
                </div>
              </div>

              {/* Document Area */}
              <div className="flex-1 bg-slate-100 overflow-y-auto p-8">
                <div className="max-w-3xl mx-auto bg-white card-shadow rounded-lg min-h-full flex flex-col">
                  <div className="px-10 py-6 border-b flex items-center justify-between bg-white sticky top-0 z-10 rounded-t-lg">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 leading-none mb-1">
                        {isGeneratingPRD ? "Generating..." : selectedHypothesis?.title}
                      </h2>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Product Requirements Document</p>
                    </div>
                    
                    {!isGeneratingPRD && (
                      <button 
                        onClick={handleFinalize}
                        disabled={isFinalizing}
                        className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 transition-all flex items-center gap-2 disabled:opacity-50"
                      >
                        {isFinalizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        Commit Version
                      </button>
                    )}
                  </div>

                  <div className="flex-1 px-12 py-10" ref={prdRef}>
                    {isGeneratingPRD ? (
                      <div className="h-full flex flex-col items-center justify-center space-y-6 py-20">
                        <Loader2 className="w-8 h-8 text-slate-900 animate-spin" />
                        <div className="text-center">
                          <p className="text-sm font-bold text-slate-900">Drafting PRD</p>
                          <p className="text-xs text-slate-500">Synthesizing requirements and workflows...</p>
                        </div>
                      </div>
                    ) : (
                      <div className="markdown-body">
                        <Markdown>{prd || ""}</Markdown>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
