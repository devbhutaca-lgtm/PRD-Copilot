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
  Save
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
  const [showVersions, setShowVersions] = useState(false);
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
      const data = await res.json();
      setVersions(data);
    } catch (error) {
      console.error("Error fetching versions:", error);
    }
  };

  const handleFinalize = async () => {
    if (!selectedHypothesis || !prd) return;
    setIsFinalizing(true);
    const versionId = `v${versions.length + 1}.0`;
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
        alert(`Version ${versionId} committed successfully!`);
      }
    } catch (error) {
      console.error("Error finalizing PRD:", error);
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
      {/* Header */}
      <header className="h-16 border-b bg-white flex items-center justify-between px-6 sticky top-0 z-10">
        <div className="flex items-center gap-2 cursor-pointer" onClick={reset}>
          <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
            <Sparkles className="text-white w-5 h-5" />
          </div>
          <h1 className="font-bold text-xl tracking-tight">PRD Copilot</h1>
        </div>
        
        <div className="flex items-center gap-4">
          {view !== 'setup' && (
            <button 
              onClick={reset}
              className="text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              New Project
            </button>
          )}
          <div className="h-8 w-8 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center">
            <Users className="w-4 h-4 text-slate-600" />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-6 md:p-10">
        <AnimatePresence mode="wait">
          {view === 'setup' && (
            <motion.div 
              key="setup"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto space-y-8"
            >
              <div className="text-center space-y-2">
                <h2 className="text-4xl font-bold text-slate-900">What are we building?</h2>
                <p className="text-slate-500 text-lg">Provide some context to help the AI generate high-impact roadmap hypotheses.</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-6">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <Target className="w-4 h-4 text-brand-600" /> Domain
                      </label>
                      <input 
                        type="text" 
                        placeholder="e.g. Fintech, EdTech, SaaS"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
                        value={context.domain}
                        onChange={(e) => setContext({...context, domain: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <Users className="w-4 h-4 text-brand-600" /> Target Audience
                      </label>
                      <input 
                        type="text" 
                        placeholder="e.g. SMB Owners, Gen Z Students"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
                        value={context.targetAudience}
                        onChange={(e) => setContext({...context, targetAudience: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-brand-600" /> Key Pain Points
                    </label>
                    <textarea 
                      placeholder="What problems are your users facing today?"
                      rows={3}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all resize-none"
                      value={context.painPoints}
                      onChange={(e) => setContext({...context, painPoints: e.target.value})}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-brand-600" /> Strategic Goals
                    </label>
                    <textarea 
                      placeholder="What does success look like for this roadmap?"
                      rows={3}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all resize-none"
                      value={context.goals}
                      onChange={(e) => setContext({...context, goals: e.target.value})}
                    />
                  </div>
                </div>

                <button 
                  onClick={handleGenerateHypotheses}
                  disabled={isGenerating || !context.domain || !context.targetAudience}
                  className="w-full py-4 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-bold rounded-xl shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Generating Hypotheses...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      Generate Roadmap Hypotheses
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}

          {view === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-brand-600 font-semibold text-sm uppercase tracking-wider">
                    <LayoutDashboard className="w-4 h-4" /> Roadmap Hypotheses
                  </div>
                  <h2 className="text-3xl font-bold text-slate-900">Strategic Opportunities</h2>
                  <p className="text-slate-500">Based on your {context.domain} context for {context.targetAudience}.</p>
                </div>
                
                <button 
                  onClick={() => setView('setup')}
                  className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" /> Refine Context
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {hypotheses.map((hypo, idx) => (
                  <motion.div 
                    key={hypo.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-all group flex flex-col"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="p-2 bg-brand-50 rounded-lg">
                        <Lightbulb className="w-5 h-5 text-brand-600" />
                      </div>
                      <div className="flex gap-1.5">
                        <Badge label={hypo.impact} type="impact" />
                        <Badge label={hypo.effort} type="effort" />
                      </div>
                    </div>

                    <h3 className="font-bold text-lg text-slate-900 mb-2 group-hover:text-brand-600 transition-colors">
                      {hypo.title}
                    </h3>
                    <p className="text-slate-600 text-sm line-clamp-3 mb-4 flex-1 italic">
                      "{hypo.statement}"
                    </p>

                    <div className="space-y-4 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                        <span className="flex items-center gap-1"><Zap className="w-3 h-3" /> Confidence</span>
                        <span className="text-slate-900">{hypo.confidence}%</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-brand-500 h-full rounded-full" 
                          style={{ width: `${hypo.confidence}%` }}
                        />
                      </div>

                      <button 
                        onClick={() => handleExpandToPRD(hypo)}
                        className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all"
                      >
                        Expand to PRD <ArrowRight className="w-4 h-4" />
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
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="max-w-4xl mx-auto flex gap-6"
            >
              <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden min-h-[70vh] flex flex-col">
                {/* PRD Header */}
                <div className="px-8 py-6 border-b bg-slate-50/50 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={() => setView('dashboard')}
                      className="p-2 hover:bg-white rounded-full transition-colors border border-transparent hover:border-slate-200"
                    >
                      <X className="w-5 h-5 text-slate-500" />
                    </button>
                    <div>
                      <h2 className="font-bold text-xl text-slate-900">
                        {isGeneratingPRD ? "Drafting PRD..." : selectedHypothesis?.title}
                      </h2>
                      <p className="text-xs text-slate-500 uppercase tracking-widest font-semibold flex items-center gap-1">
                        <FileText className="w-3 h-3" /> Product Requirements Document
                      </p>
                    </div>
                  </div>

                  {!isGeneratingPRD && (
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={downloadPDF}
                        className="p-2 hover:bg-white rounded-lg transition-colors border border-transparent hover:border-slate-200 text-slate-600"
                        title="Download PDF"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={handleFinalize}
                        disabled={isFinalizing}
                        className="px-4 py-2 bg-brand-600 text-white rounded-lg text-sm font-bold hover:bg-brand-700 transition-colors flex items-center gap-2"
                      >
                        {isFinalizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Finalize
                      </button>
                    </div>
                  )}
                </div>

                {/* PRD Content */}
                <div className="flex-1 p-8 md:p-12 overflow-y-auto" ref={prdRef}>
                  {isGeneratingPRD ? (
                    <div className="h-full flex flex-col items-center justify-center space-y-4 py-20">
                      <div className="relative">
                        <Loader2 className="w-12 h-12 text-brand-500 animate-spin" />
                        <Sparkles className="w-5 h-5 text-brand-400 absolute -top-1 -right-1 animate-pulse" />
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-slate-900">Gemini is drafting your PRD</p>
                        <p className="text-slate-500">Synthesizing requirements, user journey, and GTM strategy...</p>
                      </div>
                      <div className="w-64 space-y-2 mt-8">
                        <div className="flex justify-between text-xs font-medium text-slate-400">
                          <span>Progress</span>
                          <span>Thinking...</span>
                        </div>
                        <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                          <motion.div 
                            className="h-full bg-brand-500"
                            initial={{ width: "0%" }}
                            animate={{ width: "90%" }}
                            transition={{ duration: 15, ease: "linear" }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="markdown-body prose prose-slate max-w-none">
                      <Markdown>{prd || ""}</Markdown>
                    </div>
                  )}
                </div>
              </div>

              {/* Sidebar for Versions */}
              {!isGeneratingPRD && (
                <div className="w-64 space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                      <History className="w-4 h-4 text-brand-600" /> Version History
                    </h3>
                    <div className="space-y-3">
                      {versions.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">No versions committed yet.</p>
                      ) : (
                        versions.map((v) => (
                          <button 
                            key={v.id}
                            onClick={() => setPrd(v.content)}
                            className="w-full text-left p-2 rounded-lg hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100 group"
                          >
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-xs font-bold text-slate-700">{v.version_id}</span>
                              <span className="text-[10px] text-slate-400">{new Date(v.created_at).toLocaleDateString()}</span>
                            </div>
                            <p className="text-[10px] text-slate-500 truncate">{new Date(v.created_at).toLocaleTimeString()}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="py-6 border-t bg-white text-center">
        <p className="text-slate-400 text-sm">
          Powered by Gemini 1.5 Pro • Built for Product Leaders
        </p>
      </footer>
    </div>
  );
}

function Badge({ label, type }: { label: string, type: 'impact' | 'effort' }) {
  const colors = {
    impact: {
      High: 'bg-emerald-50 text-emerald-700 border-emerald-100',
      Medium: 'bg-blue-50 text-blue-700 border-blue-100',
      Low: 'bg-slate-50 text-slate-700 border-slate-100',
    },
    effort: {
      High: 'bg-rose-50 text-rose-700 border-rose-100',
      Medium: 'bg-amber-50 text-amber-700 border-amber-100',
      Low: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    }
  };

  return (
    <span className={cn(
      "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border",
      colors[type][label as keyof typeof colors['impact']]
    )}>
      {label}
    </span>
  );
}
