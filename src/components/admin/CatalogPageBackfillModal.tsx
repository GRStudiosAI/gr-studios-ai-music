import { apiFetch } from "../../../../packages/api-client/index.mjs";
import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  X, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle,
  Disc, 
  Music, 
  ListMusic, 
  ArrowRight, 
  Play, 
  RotateCcw,
  Clock,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface CatalogPageBackfillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
}

interface BackfillSummary {
  albums: { total: number; correct: number; needsBackfill: number };
  tracks: { total: number; correct: number; needsBackfill: number };
  playlists: { total: number; correct: number; needsBackfill: number };
  totalRecords: number;
  totalNeedsBackfill: number;
  totalCorrect: number;
  isBackfillRunning?: boolean;
}

interface BackfillItemDetail {
  id: string;
  type: 'album' | 'track' | 'playlist';
  title: string;
  slug: string;
  expectedSlug: string;
  needsBackfill: boolean;
  reasons: string[];
  trackCount?: number;
  missingEmbeddedTracksCount?: number;
}

interface ExecutionRecord {
  id: string;
  timestamp: string;
  durationMs: number;
  executedBy: string;
  status: 'completed' | 'partial_failure';
  stats: {
    albums: { processed: number; updated: number; skipped: number; failed: number };
    tracks: { processed: number; updated: number; skipped: number; failed: number };
    playlists: { processed: number; updated: number; skipped: number; failed: number };
    totalProcessed: number;
    totalUpdated: number;
    totalSkipped: number;
    totalFailed: number;
    failures: Array<{ id: string; type: string; title: string; error: string }>;
  };
}

export const CatalogPageBackfillModal: React.FC<CatalogPageBackfillModalProps> = ({
  isOpen,
  onClose,
  onComplete
}) => {
  const { user } = useAuth();
  const [step, setStep] = useState<'confirm_scan' | 'scanning' | 'review_scan' | 'executing' | 'summary'>('confirm_scan');
  const [summary, setSummary] = useState<BackfillSummary | null>(null);
  const [items, setItems] = useState<{
    albums: BackfillItemDetail[];
    tracks: BackfillItemDetail[];
    playlists: BackfillItemDetail[];
  } | null>(null);
  const [lastRun, setLastRun] = useState<any>(null);
  const [executionRecord, setExecutionRecord] = useState<ExecutionRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'albums' | 'tracks' | 'playlists'>('all');
  const [showNeedsOnly, setShowNeedsOnly] = useState<boolean>(true);
  const [isRetrying, setIsRetrying] = useState<boolean>(false);

  // Automatically start initial scan when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep('confirm_scan');
      setErrorMessage(null);
      handleScan();
    }
  }, [isOpen]);

  const handleScan = async () => {
    setStep('scanning');
    setErrorMessage(null);
    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error('Authentication required. Please sign in as Founder.');

      const res = await apiFetch('/api/music/admin/backfill/scan', {
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to scan catalog pages');
      }

      setSummary(data.summary);
      setItems(data.items);
      setLastRun(data.lastRun);
      setStep('review_scan');
    } catch (err: any) {
      console.error('[CatalogBackfill] Scan error:', err);
      setErrorMessage(err.message || 'Catalog scan failed');
      setStep('confirm_scan');
    }
  };

  const handleExecute = async (retryItemIds?: string[]) => {
    setStep('executing');
    setErrorMessage(null);
    if (retryItemIds) setIsRetrying(true);

    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error('Authentication required. Please sign in as Founder.');

      const res = await apiFetch('/api/music/admin/backfill/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          types: ['albums', 'tracks', 'playlists'],
          itemIds: retryItemIds || undefined
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Backfill execution failed');
      }

      setExecutionRecord(data.record);
      setStep('summary');
      if (onComplete) onComplete();
    } catch (err: any) {
      console.error('[CatalogBackfill] Execution error:', err);
      setErrorMessage(err.message || 'Backfill execution failed');
      setStep('review_scan');
    } finally {
      setIsRetrying(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-900 border border-cyan-500/30 rounded-3xl w-full max-w-4xl my-8 overflow-hidden shadow-2xl font-mono text-white flex flex-col max-h-[90vh]">
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 rounded text-[9px] font-bold uppercase tracking-wider">
                  Founder Maintenance Tool
                </span>
                <span className="text-xs text-slate-400">Idempotent & Reusable</span>
              </div>
              <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-white mt-0.5">
                Backfill Album, Track &amp; Playlist Pages
              </h2>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* ERROR BANNER */}
        {errorMessage && (
          <div className="px-6 py-3 bg-rose-500/20 border-b border-rose-500/30 flex items-center gap-3 text-rose-300 text-xs">
            <AlertCircle size={16} className="shrink-0 text-rose-400" />
            <div className="flex-1">{errorMessage}</div>
            <button 
              onClick={() => setErrorMessage(null)} 
              className="text-rose-400 hover:text-white text-xs underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* MODAL BODY */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* STEP 1: SCANNING STATE */}
          {step === 'scanning' && (
            <div className="py-16 text-center space-y-4">
              <RefreshCw size={36} className="animate-spin text-cyan-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                  Scanning Production Catalog...
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Inspecting all albums, tracks, and playlists for missing individual page routes, canonical slugs, metadata, and track associations.
                </p>
              </div>
            </div>
          )}

          {/* STEP 2: EXECUTING STATE */}
          {step === 'executing' && (
            <div className="py-16 text-center space-y-4">
              <RefreshCw size={36} className="animate-spin text-purple-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                  {isRetrying ? 'Retrying Failed Records...' : 'Synchronizing & Backfilling Pages...'}
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Applying canonical slugs, individual track catalog entries, and missing page metadata in safe batches. Existing valid records remain untouched.
                </p>
              </div>
              <div className="w-full max-w-md mx-auto bg-slate-800 h-2 rounded-full overflow-hidden">
                <div className="bg-gradient-to-r from-cyan-400 to-purple-500 h-full w-full animate-pulse" />
              </div>
            </div>
          )}

          {/* STEP 3: REVIEW SCAN RESULTS */}
          {step === 'review_scan' && summary && items && (
            <div className="space-y-6">
              {/* STATUS SUMMARY CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* ALBUMS CARD */}
                <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase">
                    <span className="flex items-center gap-1.5"><Disc size={14} className="text-cyan-400" /> Albums</span>
                    <span className="text-white">{summary.albums.total} Total</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <span className="text-2xl font-black text-cyan-300">{summary.albums.needsBackfill}</span>
                      <span className="text-[10px] text-slate-400 block uppercase">Needs Backfill</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold text-emerald-400">{summary.albums.correct}</span>
                      <span className="text-[10px] text-slate-400 block uppercase">Already Correct</span>
                    </div>
                  </div>
                </div>

                {/* TRACKS CARD */}
                <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase">
                    <span className="flex items-center gap-1.5"><Music size={14} className="text-purple-400" /> Standalone Tracks</span>
                    <span className="text-white">{summary.tracks.total} Total</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <span className="text-2xl font-black text-purple-300">{summary.tracks.needsBackfill}</span>
                      <span className="text-[10px] text-slate-400 block uppercase">Needs Backfill</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold text-emerald-400">{summary.tracks.correct}</span>
                      <span className="text-[10px] text-slate-400 block uppercase">Already Correct</span>
                    </div>
                  </div>
                </div>

                {/* PLAYLISTS CARD */}
                <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase">
                    <span className="flex items-center gap-1.5"><ListMusic size={14} className="text-amber-400" /> Playlists</span>
                    <span className="text-white">{summary.playlists.total} Total</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <span className="text-2xl font-black text-amber-300">{summary.playlists.needsBackfill}</span>
                      <span className="text-[10px] text-slate-400 block uppercase">Needs Backfill</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-bold text-emerald-400">{summary.playlists.correct}</span>
                      <span className="text-[10px] text-slate-400 block uppercase">Already Correct</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* OVERALL STATUS BANNER */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between gap-4 text-xs ${
                summary.totalNeedsBackfill > 0
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              }`}>
                <div className="flex items-center gap-3">
                  {summary.totalNeedsBackfill > 0 ? (
                    <AlertTriangle size={20} className="shrink-0 text-amber-400" />
                  ) : (
                    <CheckCircle2 size={20} className="shrink-0 text-emerald-400" />
                  )}
                  <div>
                    <span className="font-bold uppercase tracking-wider block">
                      {summary.totalNeedsBackfill > 0
                        ? `${summary.totalNeedsBackfill} of ${summary.totalRecords} catalog records require page metadata or route synchronization.`
                        : `All ${summary.totalRecords} albums, tracks, and playlists have canonical slugs and verified individual pages.`}
                    </span>
                    <span className="text-[11px] opacity-80">
                      {summary.totalNeedsBackfill > 0
                        ? 'Backfilling will generate canonical slugs and ensure individual pages are registered without altering existing audio or ownership.'
                        : 'You can still execute a full verification pass at any time.'}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleScan}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-white font-bold flex items-center gap-1.5 text-xs transition-colors shrink-0 cursor-pointer"
                >
                  <RefreshCw size={12} />
                  <span>Re-scan</span>
                </button>
              </div>

              {/* FILTER TABS & TOGGLES */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <div className="flex items-center gap-2">
                  {(['all', 'albums', 'tracks', 'playlists'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setActiveFilter(f)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase transition-colors cursor-pointer ${
                        activeFilter === f
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-800/50 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showNeedsOnly}
                    onChange={(e) => setShowNeedsOnly(e.target.checked)}
                    className="rounded bg-slate-800 border-white/20 text-cyan-500 focus:ring-0"
                  />
                  <span>Show only records needing backfill</span>
                </label>
              </div>

              {/* DETAILED ITEMS LIST */}
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {(() => {
                  const combined = [
                    ...(activeFilter === 'all' || activeFilter === 'albums' ? items.albums : []),
                    ...(activeFilter === 'all' || activeFilter === 'tracks' ? items.tracks : []),
                    ...(activeFilter === 'all' || activeFilter === 'playlists' ? items.playlists : []),
                  ].filter(i => (showNeedsOnly ? i.needsBackfill : true));

                  if (combined.length === 0) {
                    return (
                      <div className="p-8 text-center text-slate-400 text-xs bg-slate-800/30 rounded-2xl border border-white/5">
                        No records match the current filter.
                      </div>
                    );
                  }

                  return combined.map((item) => (
                    <div 
                      key={`${item.type}-${item.id}`}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-3 text-xs ${
                        item.needsBackfill
                          ? 'bg-slate-800/70 border-amber-500/20'
                          : 'bg-slate-800/30 border-white/5 opacity-70'
                      }`}
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider ${
                            item.type === 'album'
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                              : item.type === 'track'
                              ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}>
                            {item.type}
                          </span>
                          <span className="font-bold text-white truncate">{item.title}</span>
                          <span className="text-[10px] text-slate-400">ID: {item.id}</span>
                        </div>

                        {item.needsBackfill ? (
                          <div className="space-y-0.5 pt-0.5">
                            {item.reasons.map((r, idx) => (
                              <div key={idx} className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
                                <span className="w-1 h-1 rounded-full bg-amber-400 shrink-0" />
                                <span>{r}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[11px] text-emerald-400 flex items-center gap-1.5">
                            <CheckCircle2 size={12} />
                            <span>Canonical slug: <code className="text-slate-300">/{item.type}s/{item.slug}</code></span>
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        {item.needsBackfill ? (
                          <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded text-[9px] font-bold uppercase">
                            Pending
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded text-[9px] font-bold uppercase">
                            OK
                          </span>
                        )}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              {/* RECENT RUN DIAGNOSTICS */}
              {lastRun && (
                <div className="text-[11px] text-slate-400 pt-2 border-t border-white/5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Clock size={12} className="text-slate-500" />
                    Last executed: {new Date(lastRun.timestamp).toLocaleString()} by {lastRun.executedBy}
                  </span>
                  <span className="text-slate-400">
                    Status: <span className={lastRun.status === 'completed' ? 'text-emerald-400' : 'text-amber-400'}>{lastRun.status}</span> ({lastRun.durationMs}ms)
                  </span>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: SUMMARY & RESULTS */}
          {step === 'summary' && executionRecord && (
            <div className="space-y-6">
              <div className={`p-6 rounded-2xl border text-center space-y-3 ${
                executionRecord.stats.totalFailed === 0
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}>
                <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center bg-white/10">
                  {executionRecord.stats.totalFailed === 0 ? (
                    <CheckCircle2 size={28} className="text-emerald-400" />
                  ) : (
                    <AlertTriangle size={28} className="text-amber-400" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-tight text-white">
                    {executionRecord.stats.totalFailed === 0 ? 'Catalog Pages Successfully Backfilled' : 'Backfill Completed with Partial Failures'}
                  </h3>
                  <p className="text-xs text-slate-300 max-w-md mx-auto mt-1">
                    Processed {executionRecord.stats.totalProcessed} records across Albums, Tracks, and Playlists in {executionRecord.durationMs}ms.
                  </p>
                </div>
              </div>

              {/* STATS BREAKDOWN GRID */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-4">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Updated</span>
                  <span className="text-2xl font-black text-cyan-300">{executionRecord.stats.totalUpdated}</span>
                </div>
                <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-4">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Already Correct (Skipped)</span>
                  <span className="text-2xl font-black text-emerald-400">{executionRecord.stats.totalSkipped}</span>
                </div>
                <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-4">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Failed</span>
                  <span className={`text-2xl font-black ${executionRecord.stats.totalFailed > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                    {executionRecord.stats.totalFailed}
                  </span>
                </div>
                <div className="bg-slate-800/60 border border-white/10 rounded-2xl p-4">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Execution Time</span>
                  <span className="text-2xl font-black text-purple-300">{executionRecord.durationMs}ms</span>
                </div>
              </div>

              {/* FAILURES LIST & RETRY OPTION */}
              {executionRecord.stats.totalFailed > 0 && (
                <div className="space-y-3 p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-300 uppercase">
                      Failed Records ({executionRecord.stats.totalFailed})
                    </span>
                    <button
                      onClick={() => handleExecute(executionRecord.stats.failures.map(f => f.id))}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      <span>Retry Failed Records</span>
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {executionRecord.stats.failures.map((f, idx) => (
                      <div key={idx} className="p-2 bg-slate-900/60 rounded-lg text-xs flex justify-between items-center text-slate-300">
                        <span className="font-bold">{f.title} ({f.type})</span>
                        <span className="text-rose-400 text-[11px]">{f.error}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-white/10 bg-slate-800/60">
          <div className="text-[11px] text-slate-400">
            {step === 'review_scan' && (
              <span>Safe idempotent execution: existing data, playback links, and valid routes are strictly preserved.</span>
            )}
            {step === 'summary' && (
              <span className="text-cyan-400">Tool remains ready for future on-demand maintenance runs.</span>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {step === 'review_scan' && (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleExecute()}
                  disabled={!summary}
                  className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-purple-600 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold uppercase rounded-xl flex items-center gap-2 shadow-lg transition-all cursor-pointer"
                >
                  <Play size={14} />
                  <span>
                    {summary && summary.totalNeedsBackfill > 0
                      ? `Start Backfill (${summary.totalNeedsBackfill} Items)`
                      : 'Run Verification Pass'}
                  </span>
                </button>
              </>
            )}

            {step === 'summary' && (
              <>
                <button
                  type="button"
                  onClick={handleScan}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw size={12} />
                  <span>Scan Catalog Again</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-purple-600 text-white rounded-xl text-xs font-bold uppercase transition-all cursor-pointer"
                >
                  Done
                </button>
              </>
            )}

            {(step === 'confirm_scan' || step === 'scanning' || step === 'executing') && (
              <button
                type="button"
                onClick={onClose}
                disabled={step === 'executing'}
                className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

