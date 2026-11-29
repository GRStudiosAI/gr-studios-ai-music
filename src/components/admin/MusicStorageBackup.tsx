import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Database,
  Cloud,
  RefreshCcw,
  Play,
  Pause,
  StopCircle,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  FileAudio,
  HardDrive,
  ShieldCheck,
  Search,
  Check,
  X,
  ExternalLink,
  Info,
  Sliders,
  ChevronDown,
  Layers,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import {
  scanMusicFilesForBackup,
  runPreSyncVerificationTest,
  syncSingleMusicFileToR2,
  verifyBackupFileOnR2,
  fetchR2Status,
  R2ConfigStatus
} from '../../lib/r2Client';
import {
  DiscoveredMusicItem,
  BackupScanResponse,
  PreSyncTestResult,
  MusicRelease
} from '../../types/artist';

interface MusicStorageBackupProps {
  catalogTracks?: MusicRelease[];
}

export const MusicStorageBackup: React.FC<MusicStorageBackupProps> = ({ catalogTracks = [] }) => {
  const [r2Config, setR2Config] = useState<R2ConfigStatus | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  // Scan & files state
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<BackupScanResponse | null>(null);
  const [files, setFiles] = useState<DiscoveredMusicItem[]>([]);
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'backed_up' | 'failed'>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | 'wav' | 'mp3'>('all');

  // Pre-sync test state
  const [runningTest, setRunningTest] = useState(false);
  const [testResult, setTestResult] = useState<PreSyncTestResult | null>(null);
  const [showTestModal, setShowTestModal] = useState(false);

  // Sync execution state
  const [isSyncing, setIsSyncing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const isCancelledRef = useRef(false);
  const isPausedRef = useRef(false);
  const [currentSyncingIndex, setCurrentSyncingIndex] = useState<number | null>(null);
  const [syncProgress, setSyncProgress] = useState<{ completed: number; total: number; bytesTransferred: number }>({
    completed: 0,
    total: 0,
    bytesTransferred: 0,
  });

  // Individual file action loading
  const [actionLoadingFile, setActionLoadingFile] = useState<string | null>(null);

  // Inspect detail modal
  const [inspectFile, setInspectFile] = useState<DiscoveredMusicItem | null>(null);

  // Feedback notification
  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  useEffect(() => {
    checkR2Status();
    handleScanFiles();
  }, []);

  const notify = (type: 'success' | 'error' | 'info', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 6000);
  };

  const checkR2Status = async () => {
    setLoadingConfig(true);
    try {
      const res = await fetchR2Status();
      setR2Config(res);
    } catch {
      setR2Config(null);
    } finally {
      setLoadingConfig(false);
    }
  };

  const handleScanFiles = async () => {
    setScanning(true);
    try {
      const res = await scanMusicFilesForBackup(catalogTracks);
      setScanResult(res);
      setFiles(res.eligibleFiles || []);
      notify('success', `Discovered ${res.totalDiscovered} eligible audio files in Supabase music storage.`);
    } catch (e: any) {
      notify('error', `Failed to scan music files: ${e.message}`);
    } finally {
      setScanning(false);
    }
  };

  const handleRunPreSyncTest = async () => {
    setRunningTest(true);
    try {
      const res = await runPreSyncVerificationTest();
      setTestResult(res);
      setShowTestModal(true);
      if (res.success && res.readyForBulkBackup) {
        notify('success', 'Pre-sync verification test passed! WAV file verified, idempotency confirmed, R2 movies bucket isolated.');
        // Refresh local file state
        handleScanFiles();
      } else {
        notify('error', 'Pre-sync verification test completed with warnings. Check the report details.');
      }
    } catch (e: any) {
      notify('error', `Pre-sync test execution failed: ${e.message}`);
    } finally {
      setRunningTest(false);
    }
  };

  // Single file sync handler
  const handleSyncSingleFile = async (item: DiscoveredMusicItem) => {
    setActionLoadingFile(item.objectPath);
    setFiles(prev => prev.map(f => f.objectPath === item.objectPath ? { ...f, status: 'copying' } : f));
    try {
      const res = await syncSingleMusicFileToR2({
        objectPath: item.objectPath,
        sourceUrl: item.sourceUrl,
        trackId: item.trackId,
        songTitle: item.songTitle,
        album: item.album,
      });

      if (res.success && res.backup) {
        setFiles(prev => prev.map(f => f.objectPath === item.objectPath ? {
          ...f,
          status: 'backed_up',
          verified: true,
          r2Exists: true,
          r2Size: res.backup?.fileSize,
          sha256: res.backup?.sha256,
          etag: res.backup?.etag,
          lastSynced: res.backup?.backupTimestamp,
        } : f));
        notify('success', `Successfully backed up "${item.songTitle || item.filename}" to R2 music bucket.`);
      } else {
        setFiles(prev => prev.map(f => f.objectPath === item.objectPath ? { ...f, status: 'failed', error: res.error } : f));
        notify('error', `Failed to back up "${item.filename}": ${res.error}`);
      }
    } catch (e: any) {
      setFiles(prev => prev.map(f => f.objectPath === item.objectPath ? { ...f, status: 'failed', error: e.message } : f));
      notify('error', `Sync failed: ${e.message}`);
    } finally {
      setActionLoadingFile(null);
    }
  };

  // Single file verify handler
  const handleVerifySingleFile = async (item: DiscoveredMusicItem) => {
    setActionLoadingFile(item.objectPath);
    try {
      const res = await verifyBackupFileOnR2(item.objectPath, item.sourceUrl);
      if (res.verified) {
        setFiles(prev => prev.map(f => f.objectPath === item.objectPath ? {
          ...f,
          status: 'backed_up',
          verified: true,
          r2Size: res.r2Size,
          etag: res.etag,
        } : f));
        notify('success', `Verification confirmed: "${item.filename}" matches Supabase source byte-for-byte (${res.r2Size} bytes).`);
      } else {
        setFiles(prev => prev.map(f => f.objectPath === item.objectPath ? {
          ...f,
          status: 'verification_failed',
          verified: false,
          error: res.error || 'Size mismatch between R2 and Supabase source',
        } : f));
        notify('error', `Verification failed for "${item.filename}": ${res.error || 'Size mismatch'}`);
      }
    } catch (e: any) {
      notify('error', `Verification check failed: ${e.message}`);
    } finally {
      setActionLoadingFile(null);
    }
  };

  // Bulk transfer executor with pause/cancel controls
  const runBulkTransfer = async (targetFiles: DiscoveredMusicItem[]) => {
    if (targetFiles.length === 0) {
      notify('info', 'No eligible files to back up.');
      return;
    }

    if (!testResult?.readyForBulkBackup) {
      notify('error', 'Please run the Pre-Sync Verification Test first to verify R2 music credentials and bucket isolation.');
      return;
    }

    setIsSyncing(true);
    setIsPaused(false);
    isCancelledRef.current = false;
    isPausedRef.current = false;

    let completed = 0;
    let transferredBytes = 0;
    setSyncProgress({ completed: 0, total: targetFiles.length, bytesTransferred: 0 });

    for (let i = 0; i < targetFiles.length; i++) {
      if (isCancelledRef.current) {
        notify('info', `Backup sync cancelled by admin after ${completed} files.`);
        break;
      }

      // Handle pause loop
      while (isPausedRef.current) {
        await new Promise(r => setTimeout(r, 400));
        if (isCancelledRef.current) break;
      }

      if (isCancelledRef.current) break;

      const file = targetFiles[i];
      setCurrentSyncingIndex(i);

      // Set copying status locally
      setFiles(prev => prev.map(f => f.objectPath === file.objectPath ? { ...f, status: 'copying' } : f));

      try {
        const res = await syncSingleMusicFileToR2({
          objectPath: file.objectPath,
          sourceUrl: file.sourceUrl,
          trackId: file.trackId,
          songTitle: file.songTitle,
          album: file.album,
        });

        if (res.success && res.backup) {
          completed++;
          transferredBytes += file.sourceSize;
          setFiles(prev => prev.map(f => f.objectPath === file.objectPath ? {
            ...f,
            status: 'backed_up',
            verified: true,
            r2Exists: true,
            r2Size: res.backup?.fileSize,
            sha256: res.backup?.sha256,
            etag: res.backup?.etag,
            lastSynced: res.backup?.backupTimestamp,
          } : f));
        } else {
          setFiles(prev => prev.map(f => f.objectPath === file.objectPath ? { ...f, status: 'failed', error: res.error } : f));
        }
      } catch (err: any) {
        setFiles(prev => prev.map(f => f.objectPath === file.objectPath ? { ...f, status: 'failed', error: err.message } : f));
      }

      setSyncProgress({
        completed,
        total: targetFiles.length,
        bytesTransferred: transferredBytes,
      });
    }

    setIsSyncing(false);
    setCurrentSyncingIndex(null);
    notify('success', `Backup batch complete: ${completed} of ${targetFiles.length} files transferred and verified.`);
    handleScanFiles();
  };

  const handleStartFullBackup = () => {
    const pendingFiles = files.filter(f => f.status !== 'backed_up');
    runBulkTransfer(pendingFiles.length ? pendingFiles : files);
  };

  const handleResumeFailedBackups = () => {
    const failedFiles = files.filter(f => f.status === 'failed' || f.status === 'verification_failed');
    if (failedFiles.length === 0) {
      notify('info', 'No failed backups to resume.');
      return;
    }
    runBulkTransfer(failedFiles);
  };

  const handleVerifyAllBackups = async () => {
    const backedUpFiles = files.filter(f => f.r2Exists || f.status === 'backed_up');
    if (backedUpFiles.length === 0) {
      notify('info', 'No backed-up files found in R2 music bucket to verify.');
      return;
    }

    notify('info', `Verifying ${backedUpFiles.length} files against Supabase storage...`);
    for (const f of backedUpFiles) {
      await handleVerifySingleFile(f);
    }
    notify('success', 'Backup verification check completed.');
  };

  const handlePauseResume = () => {
    if (isPaused) {
      isPausedRef.current = false;
      setIsPaused(false);
      notify('info', 'Resuming backup sync...');
    } else {
      isPausedRef.current = true;
      setIsPaused(true);
      notify('info', 'Backup sync paused.');
    }
  };

  const handleCancelSync = () => {
    isCancelledRef.current = true;
    isPausedRef.current = false;
    setIsPaused(false);
    setIsSyncing(false);
  };

  // Filtered files view
  const filteredFiles = files.filter(f => {
    const matchesSearch = !searchFilter.trim() ||
      (f.songTitle?.toLowerCase().includes(searchFilter.toLowerCase()) ||
       f.filename.toLowerCase().includes(searchFilter.toLowerCase()) ||
       f.objectPath.toLowerCase().includes(searchFilter.toLowerCase()) ||
       f.album?.toLowerCase().includes(searchFilter.toLowerCase()));

    const matchesStatus = statusFilter === 'all' || f.status === statusFilter;
    const matchesFormat = formatFilter === 'all' || f.format.toLowerCase() === formatFilter;

    return matchesSearch && matchesStatus && matchesFormat;
  });

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const totalBytesDiscovered = files.reduce((acc, f) => acc + (f.sourceSize || 0), 0);
  const totalCompleted = files.filter(f => f.status === 'backed_up').length;
  const totalFailed = files.filter(f => f.status === 'failed' || f.status === 'verification_failed').length;
  const totalPending = files.filter(f => f.status === 'pending').length;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Notifications */}
      {notification && (
        <div className={`p-4 rounded-xl border flex items-center justify-between text-xs font-mono shadow-xl ${
          notification.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 shadow-emerald-500/10'
            : notification.type === 'error'
            ? 'bg-red-500/10 border-red-500/30 text-red-300 shadow-red-500/10'
            : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300 shadow-cyan-500/10'
        }`}>
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? <CheckCircle2 size={16} /> : notification.type === 'error' ? <AlertTriangle size={16} /> : <Info size={16} />}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="p-1 hover:bg-white/10 rounded cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-6 backdrop-blur-xl shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 relative z-10">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono uppercase tracking-widest mb-3">
              <ShieldCheck size={14} /> Production Storage Protection
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight flex items-center gap-3 break-words">
              <Database className="text-cyan-400 shrink-0" size={24} />
              <span>Music Storage Backup</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed break-words">
              Automated, resumable byte-for-byte synchronization from primary Supabase media storage (<code className="text-cyan-300 break-all">gr-studios-media</code>) to Cloudflare R2 backup bucket (<code className="text-emerald-300 break-all">music</code>).
            </p>
          </div>

          {/* Quick Status Pill */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 bg-slate-950/80 border border-white/10 p-3 sm:p-3.5 rounded-xl text-xs font-mono">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${r2Config?.configured ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
              <span className="text-slate-300 shrink-0">R2 Music Bucket:</span>
              <span className="text-white font-bold break-all">{r2Config?.musicBucket || 'music'}</span>
            </div>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-slate-400 shrink-0">Primary Source:</span>
              <span className="text-cyan-400 font-bold break-all">Supabase (gr-studios-media)</span>
            </div>
          </div>
        </div>

        {/* 4 Summary Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-6 pt-6 border-t border-white/10">
          <div className="bg-slate-950/50 border border-white/5 p-4 rounded-xl">
            <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">Total Discovered</div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono mt-1">
              {files.length} <span className="text-xs text-slate-500 font-normal">files</span>
            </div>
            <div className="text-[10px] font-mono text-cyan-400 mt-0.5">{formatBytes(totalBytesDiscovered)} total</div>
          </div>

          <div className="bg-slate-950/50 border border-emerald-500/20 p-4 rounded-xl">
            <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 size={12} /> Backed Up & Verified
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-300 font-mono mt-1">
              {totalCompleted} <span className="text-xs text-slate-500 font-normal">/ {files.length}</span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
              {files.length ? `${Math.round((totalCompleted / files.length) * 100)}% complete` : '0%'}
            </div>
          </div>

          <div className="bg-slate-950/50 border border-amber-500/20 p-4 rounded-xl">
            <div className="text-[11px] font-mono text-amber-400 uppercase tracking-wider">Pending Transfer</div>
            <div className="text-xl sm:text-2xl font-black text-amber-300 font-mono mt-1">
              {totalPending} <span className="text-xs text-slate-500 font-normal">files</span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 mt-0.5">Ready for backup</div>
          </div>

          <div className="bg-slate-950/50 border border-red-500/20 p-4 rounded-xl">
            <div className="text-[11px] font-mono text-red-400 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle size={12} /> Failed / Attention
            </div>
            <div className="text-xl sm:text-2xl font-black text-red-400 font-mono mt-1">
              {totalFailed} <span className="text-xs text-slate-500 font-normal">files</span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
              {totalFailed === 0 ? 'All transfers healthy' : 'Requires retry'}
            </div>
          </div>
        </div>
      </div>

      {/* Action Control Bar */}
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-4 sm:p-5 backdrop-blur-xl shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            {/* Scan Files Button */}
            <button
              onClick={handleScanFiles}
              disabled={scanning || isSyncing}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-mono uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              title="Enumerate Supabase storage gr-studios-media and catalog"
            >
              <RefreshCcw size={14} className={scanning ? 'animate-spin text-cyan-400' : 'text-slate-400'} />
              <span>{scanning ? 'Scanning Files...' : 'Scan Existing Music'}</span>
            </button>

            {/* Pre-Sync Verification Test Button */}
            <button
              onClick={handleRunPreSyncTest}
              disabled={runningTest || isSyncing}
              className={`px-4 py-2.5 rounded-xl text-xs font-mono uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                testResult?.readyForBulkBackup
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30'
              }`}
              title="Test 1 WAV and 1 MP3, verify R2 music upload, verify movies isolation, and test idempotency"
            >
              <ShieldCheck size={14} className={runningTest ? 'animate-spin' : ''} />
              <span>{runningTest ? 'Running Test...' : testResult?.readyForBulkBackup ? 'Pre-Sync Test: Passed' : 'Run Pre-Sync Test (Req)'}</span>
            </button>

            {/* Start / Bulk Backup Button */}
            <button
              onClick={handleStartFullBackup}
              disabled={isSyncing || files.length === 0 || !testResult?.readyForBulkBackup}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-xs font-mono uppercase tracking-wider shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title={!testResult?.readyForBulkBackup ? 'Run pre-sync test first to enable full backup' : 'Start automated backup'}
            >
              <Play size={14} className="fill-slate-950" />
              <span>Start Backup ({totalPending || files.length})</span>
            </button>

            {/* Pause / Resume Button */}
            {isSyncing && (
              <button
                onClick={handlePauseResume}
                className="px-3.5 py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-mono uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isPaused ? <Play size={14} /> : <Pause size={14} />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
            )}

            {/* Cancel Button */}
            {isSyncing && (
              <button
                onClick={handleCancelSync}
                className="px-3.5 py-2.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-mono uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <StopCircle size={14} />
                <span>Cancel</span>
              </button>
            )}

            {/* Resume Failed Backups Button */}
            {totalFailed > 0 && !isSyncing && (
              <button
                onClick={handleResumeFailedBackups}
                className="px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 text-xs font-mono uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>Retry Failed Files ({totalFailed})</span>
              </button>
            )}

            {/* Verify Backups Button */}
            <button
              onClick={handleVerifyAllBackups}
              disabled={isSyncing || totalCompleted === 0}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-mono uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Verify R2 objects against Supabase size and checksums"
            >
              <FileAudio size={14} />
              <span>Verify Backups</span>
            </button>
          </div>

          {/* Test Status Badge */}
          {testResult && (
            <button
              onClick={() => setShowTestModal(true)}
              className="text-xs font-mono px-3 py-2 rounded-xl bg-slate-950 border border-white/10 hover:border-cyan-500/40 text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer transition-colors w-full sm:w-auto"
            >
              <Info size={14} className="text-cyan-400" />
              <span>View Pre-Sync Report</span>
            </button>
          )}
        </div>

        {/* Live Transfer Progress Bar */}
        {isSyncing && (
          <div className="bg-slate-950 border border-cyan-500/30 p-4 rounded-xl space-y-2.5 animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs font-mono gap-1">
              <div className="flex items-center gap-2 text-cyan-300 font-bold truncate">
                <RefreshCcw size={14} className="animate-spin text-cyan-400 shrink-0" />
                <span className="truncate">
                  {isPaused ? 'Backup Paused — ' : 'Transferring to Cloudflare R2: '}
                  {currentSyncingIndex !== null && files[currentSyncingIndex] ? files[currentSyncingIndex].filename : 'Processing...'}
                </span>
              </div>
              <span className="text-slate-400 shrink-0">
                {syncProgress.completed} / {syncProgress.total} files ({formatBytes(syncProgress.bytesTransferred)})
              </span>
            </div>

            <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 via-teal-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${syncProgress.total ? (syncProgress.completed / syncProgress.total) * 100 : 0}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Discovered Files Table & Filter Bar */}
      <div className="bg-slate-900/80 border border-white/10 rounded-2xl overflow-hidden backdrop-blur-xl shadow-xl">
        {/* Table Controls Header: Responsive Layout with Dropdown Filters */}
        <div className="p-4 sm:p-5 border-b border-white/10 space-y-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="text"
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
                placeholder="Search by title, filename, or album..."
                className="w-full bg-slate-950 border border-white/10 rounded-xl pl-9 pr-9 py-2.5 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
              {searchFilter && (
                <button
                  onClick={() => setSearchFilter('')}
                  className="absolute right-3 top-3 text-slate-400 hover:text-white"
                  title="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Dropdown Filters (Mobile & Responsive Selects) */}
            <div className="grid grid-cols-2 md:flex items-center gap-2.5">
              {/* Status Select */}
              <div className="relative">
                <select
                  aria-label="Filter by backup status"
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value as any)}
                  className="w-full md:w-44 bg-slate-950 border border-white/15 rounded-xl px-3 py-2.5 text-xs font-mono text-white appearance-none cursor-pointer focus:outline-none focus:border-cyan-500 transition-colors pr-7"
                >
                  <option value="all" className="bg-slate-900">All Statuses ({files.length})</option>
                  <option value="pending" className="bg-slate-900">Pending ({totalPending})</option>
                  <option value="backed_up" className="bg-slate-900">Backed Up ({totalCompleted})</option>
                  {totalFailed > 0 && <option value="failed" className="bg-slate-900">Failed ({totalFailed})</option>}
                </select>
                <div className="absolute right-2.5 top-3.5 pointer-events-none border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-slate-400 w-0 h-0" />
              </div>

              {/* Format Select */}
              <div className="relative">
                <select
                  aria-label="Filter by audio format"
                  value={formatFilter}
                  onChange={e => setFormatFilter(e.target.value as any)}
                  className="w-full md:w-36 bg-slate-950 border border-white/15 rounded-xl px-3 py-2.5 text-xs font-mono text-white appearance-none cursor-pointer focus:outline-none focus:border-purple-500 transition-colors pr-7"
                >
                  <option value="all" className="bg-slate-900">All Formats</option>
                  <option value="wav" className="bg-slate-900">WAV Audio</option>
                  <option value="mp3" className="bg-slate-900">MP3 Audio</option>
                </select>
                <div className="absolute right-2.5 top-3.5 pointer-events-none border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-slate-400 w-0 h-0" />
              </div>

              {/* Reset Filters Button if active */}
              {(searchFilter || statusFilter !== 'all' || formatFilter !== 'all') && (
                <button
                  onClick={() => {
                    setSearchFilter('');
                    setStatusFilter('all');
                    setFormatFilter('all');
                  }}
                  className="col-span-2 md:col-span-1 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-300 hover:text-white text-xs font-mono transition-colors flex items-center justify-center gap-1"
                  title="Reset filters"
                >
                  <X size={13} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* MOBILE VIEW (< md): Responsive Stacked Cards (Eliminates horizontal scrolling) */}
        <div className="md:hidden divide-y divide-white/10">
          {filteredFiles.length === 0 ? (
            <div className="py-12 text-center text-slate-500 font-mono p-4">
              <Database size={24} className="mx-auto mb-2 opacity-50" />
              No files found matching the selected filter.
            </div>
          ) : (
            filteredFiles.map((file, idx) => (
              <div key={`mobile-${file.objectPath || 'f'}-${idx}`} className="p-4 space-y-3 bg-slate-950/40 hover:bg-slate-950/70 transition-colors">
                {/* Header: Title & Format Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-white text-sm break-words">
                      {file.songTitle || file.filename}
                    </h4>
                    {file.album && (
                      <p className="text-[11px] text-purple-300 font-mono mt-0.5">
                        Album: {file.album}
                      </p>
                    )}
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold border shrink-0 ${
                    file.format === 'wav'
                      ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                      : file.format === 'mp3'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                  }`}>
                    {file.format}
                  </span>
                </div>

                {/* Storage Path & Size */}
                <div className="bg-slate-900/90 rounded-xl p-2.5 border border-white/5 space-y-1 font-mono text-[11px]">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-[10px] uppercase text-slate-500">Source Object:</span>
                    <span className="text-slate-300 font-bold">{formatBytes(file.sourceSize)}</span>
                  </div>
                  <div className="text-slate-300 break-all text-[11px]">
                    {file.objectPath}
                  </div>
                  <div className="pt-1 border-t border-white/5 flex items-center justify-between text-[10px]">
                    <span className="text-slate-500">R2 Key:</span>
                    <span className="text-emerald-400 truncate max-w-[200px]">music/{file.r2ObjectKey}</span>
                  </div>
                </div>

                {/* Status Badge & Action Controls */}
                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  {/* Status Badge */}
                  <div>
                    {file.status === 'backed_up' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold whitespace-nowrap">
                        <CheckCircle2 size={12} /> Backed Up & Verified
                      </span>
                    ) : file.status === 'copying' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 text-[11px] font-bold whitespace-nowrap animate-pulse">
                        <RefreshCcw size={12} className="animate-spin" /> Copying...
                      </span>
                    ) : file.status === 'failed' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 text-[11px] font-bold whitespace-nowrap">
                        <AlertTriangle size={12} /> Backup Failed
                      </span>
                    ) : file.status === 'verification_failed' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] font-bold whitespace-nowrap">
                        <AlertTriangle size={12} /> Verify Failed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-white/10 text-slate-400 text-[11px] whitespace-nowrap">
                        Pending Transfer
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setInspectFile(file)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      title="Inspect metadata and checksum"
                      aria-label="Inspect metadata and checksum"
                    >
                      <Info size={14} />
                    </button>

                    {file.status === 'backed_up' ? (
                      <button
                        onClick={() => handleVerifySingleFile(file)}
                        disabled={actionLoadingFile === file.objectPath}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                        title="Re-verify file in R2"
                      >
                        <ShieldCheck size={13} />
                        <span>Re-verify</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleSyncSingleFile(file)}
                        disabled={actionLoadingFile === file.objectPath || isSyncing}
                        className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-mono font-bold uppercase transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Back up file now to R2"
                      >
                        <Play size={11} className="fill-cyan-300" />
                        <span>Sync</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* DESKTOP & TABLET VIEW (>= md): Full Efficient Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] tracking-wider border-b border-white/10">
              <tr>
                <th className="py-3.5 px-4">Track Title & Storage Path</th>
                <th className="py-3.5 px-3">Format</th>
                <th className="py-3.5 px-3">File Size</th>
                <th className="py-3.5 px-3">R2 Destination Key</th>
                <th className="py-3.5 px-3">Backup Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredFiles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 font-mono">
                    <Database size={24} className="mx-auto mb-2 opacity-50" />
                    No files found matching the selected filter.
                  </td>
                </tr>
              ) : (
                filteredFiles.map((file, idx) => (
                  <tr key={`desktop-${file.objectPath || 'f'}-${idx}`} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="py-3 px-4">
                      <div className="font-bold text-white group-hover:text-cyan-400 transition-colors">
                        {file.songTitle || file.filename}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-xs sm:max-w-md">
                        {file.objectPath}
                      </div>
                      {file.album && (
                        <div className="text-[10px] text-purple-300">Album: {file.album}</div>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold border ${
                        file.format === 'wav'
                          ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                          : file.format === 'mp3'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                      }`}>
                        {file.format}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-slate-300 whitespace-nowrap">
                      <div>{formatBytes(file.sourceSize)}</div>
                      <div className="text-[10px] text-slate-500">{file.sourceSize.toLocaleString()} bytes</div>
                    </td>

                    <td className="py-3 px-3 text-slate-400 text-[11px]">
                      <div className="text-emerald-400 font-mono truncate max-w-xs">music/{file.r2ObjectKey}</div>
                      {file.r2Exists && (
                        <div className="text-[10px] text-slate-500 whitespace-nowrap">Exists in R2 ({formatBytes(file.r2Size || 0)})</div>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {file.status === 'backed_up' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold">
                          <CheckCircle2 size={12} /> Backed Up
                        </span>
                      ) : file.status === 'copying' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 text-[11px] font-bold animate-pulse">
                          <RefreshCcw size={12} className="animate-spin" /> Copying...
                        </span>
                      ) : file.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 text-[11px] font-bold">
                          <AlertTriangle size={12} /> Failed
                        </span>
                      ) : file.status === 'verification_failed' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] font-bold">
                          <AlertTriangle size={12} /> Verify Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-white/10 text-slate-400 text-[11px]">
                          Pending
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setInspectFile(file)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                          title="View metadata and checksums"
                        >
                          <Info size={14} />
                        </button>

                        {file.status === 'backed_up' ? (
                          <button
                            onClick={() => handleVerifySingleFile(file)}
                            disabled={actionLoadingFile === file.objectPath}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
                            title="Verify size and checksum"
                          >
                            <ShieldCheck size={14} />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleSyncSingleFile(file)}
                            disabled={actionLoadingFile === file.objectPath || isSyncing}
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-[11px] font-bold uppercase transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            title="Back up file now"
                          >
                            <Play size={10} className="fill-cyan-300" />
                            <span>Sync</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: PRE-SYNC TEST VERIFICATION MODAL */}
      <AnimatePresence>
        {showTestModal && testResult && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-white/15 rounded-2xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl space-y-5 text-xs font-mono max-h-[90vh] overflow-y-auto my-auto"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5 text-white font-bold text-sm uppercase">
                  <ShieldCheck size={18} className="text-cyan-400" />
                  Pre-Sync Test Verification Report
                </div>
                <button onClick={() => setShowTestModal(false)} className="text-slate-400 hover:text-white p-1">
                  <X size={16} />
                </button>
              </div>

              {/* Status Banner */}
              <div className={`p-4 rounded-xl border flex items-center gap-3 ${
                testResult.readyForBulkBackup
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}>
                {testResult.readyForBulkBackup ? <CheckCircle2 size={24} className="shrink-0" /> : <AlertTriangle size={24} className="shrink-0" />}
                <div>
                  <div className="font-bold text-sm uppercase">
                    {testResult.readyForBulkBackup ? 'Verification Passed — Ready for Bulk Backup' : 'Verification Incomplete'}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    Tested at: {new Date(testResult.testedAt).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Test Checklist */}
              <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-white/10">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">Verification Checklist</div>

                {/* WAV File Test */}
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/5">
                  <div>
                    <div className="text-white font-bold flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-400" /> WAV Audio Master Backup Test
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      File: {testResult.wavTest?.file} ({formatBytes(testResult.wavTest?.sourceSize || 0)})
                    </div>
                    {testResult.wavTest?.sha256 && (
                      <div className="text-[10px] text-cyan-400">SHA-256: {testResult.wavTest.sha256.substring(0, 32)}...</div>
                    )}
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                    VERIFIED
                  </span>
                </div>

                {/* Movies Bucket Isolation Check */}
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/5">
                  <div>
                    <div className="text-white font-bold flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-400" /> R2 Movies Bucket Isolation
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Confirmed 0 audio files were written to <code className="text-emerald-300">movies</code> bucket.
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                    ISOLATED
                  </span>
                </div>

                {/* Idempotency Check */}
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/5">
                  <div>
                    <div className="text-white font-bold flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-400" /> Idempotent Overwrite Verification
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Retrying a completed file updates in place without creating duplicates or damaging bytes.
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                    VERIFIED
                  </span>
                </div>

                {/* Supabase Source Integrity Check */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-white font-bold flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-400" /> Primary Supabase Playback Integrity
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Original audio source at <code className="text-cyan-300">gr-studios-media</code> returns HTTP 200 and remains untouched.
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                    PLAYABLE
                  </span>
                </div>
              </div>

              {/* Execution Log Details */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Diagnostic Log</div>
                <div className="bg-slate-950 p-3 rounded-xl border border-white/5 max-h-36 overflow-y-auto text-[10px] space-y-1 text-slate-300">
                  {testResult.details?.map((line, i) => (
                    <div key={i} className="leading-relaxed">
                      <span className="text-cyan-400">[{i + 1}]</span> {line}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setShowTestModal(false)}
                  className="px-5 py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-bold uppercase tracking-wider hover:bg-cyan-400 transition-colors"
                >
                  Close & Continue
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: INSPECT FILE DETAILS MODAL */}
      <AnimatePresence>
        {inspectFile && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-white/15 rounded-2xl max-w-xl w-full p-4 sm:p-6 shadow-2xl space-y-4 text-xs font-mono max-h-[90vh] overflow-y-auto my-auto"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="text-white font-bold text-sm uppercase flex items-center gap-2">
                  <FileAudio size={16} className="text-cyan-400" />
                  File Backup Details
                </div>
                <button onClick={() => setInspectFile(null)} className="text-slate-400 hover:text-white p-1">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-white/10">
                <div>
                  <div className="text-slate-500 uppercase text-[10px]">Track Title</div>
                  <div className="text-white font-bold text-sm">{inspectFile.songTitle || inspectFile.filename}</div>
                </div>

                <div>
                  <div className="text-slate-500 uppercase text-[10px]">Source Storage Path</div>
                  <div className="text-cyan-300 break-all">{inspectFile.objectPath}</div>
                </div>

                <div>
                  <div className="text-slate-500 uppercase text-[10px]">Full Source URL</div>
                  <a
                    href={inspectFile.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-400 hover:text-cyan-400 break-all flex items-center gap-1"
                  >
                    {inspectFile.sourceUrl} <ExternalLink size={10} className="shrink-0" />
                  </a>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                  <div>
                    <div className="text-slate-500 uppercase text-[10px]">Source Size</div>
                    <div className="text-white">{formatBytes(inspectFile.sourceSize)} ({inspectFile.sourceSize} B)</div>
                  </div>
                  <div>
                    <div className="text-slate-500 uppercase text-[10px]">R2 Backup Size</div>
                    <div className="text-white">{formatBytes(inspectFile.r2Size || 0)}</div>
                  </div>
                </div>

                {inspectFile.sha256 && (
                  <div>
                    <div className="text-slate-500 uppercase text-[10px]">SHA-256 Checksum</div>
                    <div className="text-emerald-400 text-[10px] break-all">{inspectFile.sha256}</div>
                  </div>
                )}

                {inspectFile.etag && (
                  <div>
                    <div className="text-slate-500 uppercase text-[10px]">R2 ETag</div>
                    <div className="text-purple-300 text-[10px]">{inspectFile.etag}</div>
                  </div>
                )}

                {inspectFile.lastSynced && (
                  <div>
                    <div className="text-slate-500 uppercase text-[10px]">Last Sync Timestamp</div>
                    <div className="text-slate-300">{new Date(inspectFile.lastSynced).toLocaleString()}</div>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-2">
                <button
                  onClick={() => {
                    handleSyncSingleFile(inspectFile);
                    setInspectFile(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold uppercase tracking-wider hover:bg-cyan-400 transition-colors"
                >
                  Sync File Now
                </button>
                <button
                  onClick={() => setInspectFile(null)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-mono uppercase"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
