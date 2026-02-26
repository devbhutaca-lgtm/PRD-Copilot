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
  Trash2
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
    <div className="min-h-screen flex flex-col bg-white">
      {/* Google Style Header */}
      <header className="h-16 border-b bg-white flex items-center justify-between px-4 sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <button className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <Menu className="w-5 h-5 text-gray-600" />
          </button>
          <div className="flex items-center gap-1 cursor-pointer" onClick={reset}>
            <span className="text-2xl font-medium tracking-tight flex items-center">
              <span className="text-google-blue">P</span>
              <span className="text-google-red">R</span>
              <span className="text-google-yellow">D</span>
              <span className="ml-1 text-gray-600">Copilot</span>
            </span>
          </div>
        </div>
        
        <div className="flex-1 max-w-2xl mx-8 hidden md:block">
          {view !== 'setup' && (
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input 
                type="text"
                readOnly
                value={`${context.domain} • ${context.targetAudience}`}
                className="block w-full pl-10 pr-3 py-2 border border-transparent bg-gray-100 rounded-full text-sm leading-5 text-gray-900 focus:outline-none focus:bg-white focus:ring-1 focus:ring-google-blue focus:border-google-blue transition duration-150 ease-in-out"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <Settings className="w-5 h-5 text-gray-600" />
          </button>
          <button className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <Grid className="w-5 h-5 text-gray-600" />
          </button>
          <div className="h-8 w-8 rounded-full bg-google-blue text-white flex items-center justify-center font-medium text-sm ml-2">
            D
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        <AnimatePresence mode="wait">
          {view === 'setup' && (
            <motion.div 
              key="setup"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center px-6 -mt-16"
            >
              <div className="mb-8 text-center">
                <h1 className="text-7xl font-medium tracking-tight mb-8">
                  <span className="text-google-blue">P</span>
                  <span className="text-google-red">R</span>
                  <span className="text-google-yellow">D</span>
                  <span className="text-google-blue">C</span>
                  <span className="text-google-green">o</span>
                  <span className="text-google-red">p</span>
                  <span className="text-google-blue">i</span>
                  <span className="text-google-yellow">l</span>
                  <span className="text-google-green">o</span>
                  <span className="text-google-red">t</span>
                </h1>
              </div>

              <div className="w-full max-w-2xl space-y-6">
                <div className="google-shadow rounded-full bg-white flex items-center px-5 py-3 border border-transparent hover:border-gray-200 focus-within:border-transparent focus-within:google-shadow-hover transition-all">
                  <Search className="w-5 h-5 text-gray-400 mr-3" />
                  <input 
                    type="text"
                    placeholder="Enter product domain (e.g. Fintech, EdTech)..."
                    className="flex-1 outline-none text-lg text-gray-800"
                    value={context.domain}
                    onChange={(e) => setContext({...context, domain: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="google-shadow rounded-2xl bg-white p-4 border border-gray-100">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">Target Audience</label>
                    <input 
                      type="text"
                      placeholder="Who is this for?"
                      className="w-full outline-none text-gray-800"
                      value={context.targetAudience}
                      onChange={(e) => setContext({...context, targetAudience: e.target.value})}
                    />
                  </div>
                  <div className="google-shadow rounded-2xl bg-white p-4 border border-gray-100">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">Strategic Goals</label>
                    <input 
                      type="text"
                      placeholder="What is the goal?"
                      className="w-full outline-none text-gray-800"
                      value={context.goals}
                      onChange={(e) => setContext({...context, goals: e.target.value})}
                    />
                  </div>
                </div>

                <div className="google-shadow rounded-2xl bg-white p-4 border border-gray-100">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">Key Pain Points</label>
                  <textarea 
                    placeholder="Describe the problems you're solving..."
                    rows={2}
                    className="w-full outline-none text-gray-800 resize-none"
                    value={context.painPoints}
                    onChange={(e) => setContext({...context, painPoints: e.target.value})}
                  />
                </div>

                <div className="flex justify-center gap-3 pt-4">
                  <button 
                    onClick={handleGenerateHypotheses}
                    disabled={isGenerating || !context.domain || !context.targetAudience}
                    className="px-6 py-2.5 bg-gray-50 text-gray-700 font-medium rounded hover:bg-gray-100 border border-transparent hover:border-gray-300 transition-all disabled:opacity-50"
                  >
                    {isGenerating ? "Generating..." : "Generate Hypotheses"}
                  </button>
                  <button className="px-6 py-2.5 bg-gray-50 text-gray-700 font-medium rounded hover:bg-gray-100 border border-transparent hover:border-gray-300 transition-all">
                    I'm Feeling Lucky
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="p-8 max-w-7xl mx-auto w-full"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 bg-google-blue rounded-xl flex items-center justify-center text-white">
                    <LayoutDashboard className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-medium text-gray-900">Roadmap Hypotheses</h2>
                    <p className="text-sm text-gray-500">Prioritize your strategic opportunities</p>
                  </div>
                </div>
                <button 
                  onClick={() => setView('setup')}
                  className="px-4 py-2 text-google-blue font-medium hover:bg-blue-50 rounded-lg transition-colors"
                >
                  Edit Context
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {hypotheses.map((hypo, idx) => (
                  <motion.div 
                    key={hypo.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.05 }}
                    className="google-shadow bg-white rounded-2xl p-6 border border-gray-100 hover:google-shadow-hover transition-all flex flex-col group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex gap-2">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                          hypo.impact === 'High' ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"
                        )}>
                          {hypo.impact} Impact
                        </span>
                      </div>
                      <button className="p-1 text-gray-400 hover:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>

                    <h3 className="text-lg font-medium text-gray-900 mb-3 leading-tight">{hypo.title}</h3>
                    <p className="text-sm text-gray-600 mb-6 flex-1 line-clamp-4 italic">"{hypo.statement}"</p>

                    <div className="space-y-4 pt-4 border-t border-gray-50">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-500 font-medium">Confidence Score</span>
                        <span className="text-google-blue font-bold">{hypo.confidence}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-google-blue rounded-full" style={{ width: `${hypo.confidence}%` }} />
                      </div>
                      <button 
                        onClick={() => handleExpandToPRD(hypo)}
                        className="w-full py-2 bg-google-blue text-white rounded-lg font-medium text-sm hover:bg-brand-600 transition-colors flex items-center justify-center gap-2"
                      >
                        Create PRD <ArrowRight className="w-4 h-4" />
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
              <div className="w-72 border-r bg-gray-50 flex flex-col">
                <div className="p-6 border-b bg-white">
                  <button 
                    onClick={() => setView('dashboard')}
                    className="flex items-center gap-2 text-sm text-gray-600 hover:text-google-blue transition-colors font-medium"
                  >
                    <ArrowRight className="w-4 h-4 rotate-180" /> Back to Dashboard
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 space-y-6">
                  <div>
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 px-2">Versions</h3>
                    <div className="space-y-1">
                      {versions.map((v) => (
                        <button 
                          key={v.id}
                          onClick={() => setPrd(v.content)}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-200 transition-colors flex items-center justify-between group"
                        >
                          <div className="flex items-center gap-3">
                            <Clock className="w-4 h-4 text-gray-400" />
                            <span className="text-sm font-medium text-gray-700">{v.version_id}</span>
                          </div>
                          <span className="text-[10px] text-gray-400 group-hover:text-gray-600">
                            {new Date(v.created_at).toLocaleDateString()}
                          </span>
                        </button>
                      ))}
                      {versions.length === 0 && (
                        <p className="text-xs text-gray-400 italic px-3">No saved versions</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 px-2">Actions</h3>
                    <div className="space-y-1">
                      <button onClick={downloadPDF} className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-3 text-sm text-gray-700">
                        <Download className="w-4 h-4 text-gray-400" /> Download PDF
                      </button>
                      <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-3 text-sm text-gray-700">
                        <Share2 className="w-4 h-4 text-gray-400" /> Share Document
                      </button>
                      <button className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-3 text-sm text-gray-700">
                        <Trash2 className="w-4 h-4 text-gray-400" /> Delete Draft
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Document Area */}
              <div className="flex-1 bg-gray-100 overflow-y-auto p-8">
                <div className="max-w-4xl mx-auto bg-white google-shadow rounded-sm min-h-full flex flex-col">
                  <div className="h-1 bg-google-blue w-full" />
                  
                  <div className="px-12 py-8 border-b flex items-center justify-between bg-white sticky top-0 z-10">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-blue-50 rounded-lg">
                        <FileText className="w-6 h-6 text-google-blue" />
                      </div>
                      <div>
                        <h2 className="text-xl font-medium text-gray-900 leading-none mb-1">
                          {isGeneratingPRD ? "Drafting..." : selectedHypothesis?.title}
                        </h2>
                        <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Product Requirements Document</p>
                      </div>
                    </div>
                    
                    {!isGeneratingPRD && (
                      <button 
                        onClick={handleFinalize}
                        disabled={isFinalizing}
                        className="px-6 py-2 bg-google-blue text-white rounded font-medium hover:bg-brand-600 transition-all flex items-center gap-2 disabled:opacity-50"
                      >
                        {isFinalizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Finalize Version
                      </button>
                    )}
                  </div>

                  <div className="flex-1 px-16 py-12" ref={prdRef}>
                    {isGeneratingPRD ? (
                      <div className="h-full flex flex-col items-center justify-center space-y-6 py-20">
                        <div className="flex gap-1">
                          <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0 }} className="w-3 h-3 rounded-full bg-google-blue" />
                          <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.2 }} className="w-3 h-3 rounded-full bg-google-red" />
                          <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.4 }} className="w-3 h-3 rounded-full bg-google-yellow" />
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-medium text-gray-900">Gemini is writing your document</p>
                          <p className="text-sm text-gray-500">Applying product management best practices...</p>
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
