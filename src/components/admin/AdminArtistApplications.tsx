import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, doc, updateDoc, orderBy } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { handleFirestoreError, OperationType } from '../../lib/firestore-errors';
import { useAuth } from '../../contexts/AuthContext';
import { UserCheck, Check, X, Clock, Mail, Globe, Sparkles, RefreshCw, FileText, ShieldAlert, AlertTriangle } from 'lucide-react';

interface ArtistApplication {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  artistName: string;
  artistBrand: string;
  primaryGenre: string;
  portfolioUrl: string;
  biography: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt?: any;
}

export const AdminArtistApplications: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [applications, setApplications] = useState<ArtistApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchApplications = async () => {
    setLoading(true);
    setError(null);
    try {
      const q = query(collection(db, 'artist_applications'));
      const querySnapshot = await getDocs(q);
      const apps: ArtistApplication[] = [];
      querySnapshot.forEach(docSnap => {
        apps.push({ id: docSnap.id, ...docSnap.data() } as ArtistApplication);
      });
      setApplications(apps);
    } catch (err: any) {
      console.error('Failed to fetch artist applications:', err);
      let errMsg = err?.message || String(err);
      if (errMsg.includes('Missing or insufficient permissions') || errMsg.includes('permission-denied')) {
        errMsg = `Missing or insufficient permissions to read 'artist_applications'. Ensure you are authenticated with an authorized administrator account (batmanbeyond349@gmail.com).`;
      }
      setError(errMsg);
      try {
        handleFirestoreError(err, OperationType.GET, 'artist_applications');
      } catch (_) {
        // error audit logged
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, [isAdmin]);

  const handleStatusChange = async (appId: string, newStatus: 'approved' | 'rejected') => {
    setUpdatingId(appId);
    try {
      const appRef = doc(db, 'artist_applications', appId);
      await updateDoc(appRef, { status: newStatus });
      setApplications(prev =>
        prev.map(a => (a.id === appId ? { ...a, status: newStatus } : a))
      );
    } catch (err: any) {
      console.error('Failed to update application status:', err);
      let errMsg = err?.message || 'Failed to update application status.';
      if (errMsg.includes('Missing or insufficient permissions') || errMsg.includes('permission-denied')) {
        errMsg = `Missing or insufficient permissions to update application ${appId}. Administrator privileges required.`;
      }
      setError(errMsg);
      try {
        handleFirestoreError(err, OperationType.WRITE, 'artist_applications');
      } catch (_) {
        // error audit logged
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-white/10 flex-wrap gap-3">
        <div>
          <h3 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
            <UserCheck className="text-purple-400" size={20} />
            Artist Profile Applications
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Review, approve, or reject user applications for verified artist profiles under GR Studios AI.
          </p>
        </div>

        <button
          onClick={fetchApplications}
          disabled={loading}
          className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 font-mono text-xs rounded-xl border border-white/10 flex items-center gap-2 cursor-pointer transition-colors"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 font-mono text-xs flex flex-col items-center justify-center gap-3 bg-slate-900/40 border border-white/5 rounded-2xl">
          <RefreshCw size={24} className="animate-spin text-cyan-400" />
          <span>Loading artist profile applications from Firestore...</span>
        </div>
      ) : error ? (
        <div className="p-6 bg-rose-950/40 border border-rose-500/30 rounded-2xl space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="text-rose-400 shrink-0 mt-0.5" size={24} />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-white uppercase tracking-wider">
                Firestore Permission or Connection Error
              </h4>
              <p className="text-xs text-rose-200 leading-relaxed">
                Could not retrieve applications from collection <code className="bg-black/50 px-1.5 py-0.5 rounded text-rose-300 font-mono">artist_applications</code>.
              </p>
            </div>
          </div>
          <div className="p-3 bg-black/60 border border-rose-500/20 rounded-xl text-[11px] font-mono text-rose-300 overflow-x-auto whitespace-pre-wrap">
            {error}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={fetchApplications}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs rounded-xl flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw size={14} /> Retry Query
            </button>
          </div>
        </div>
      ) : applications.length === 0 ? (
        <div className="p-12 bg-slate-900/50 border border-white/10 rounded-2xl text-center space-y-3">
          <Clock size={36} className="text-slate-600 mx-auto" />
          <h4 className="text-sm font-mono uppercase text-slate-300 font-bold">No Applications Found</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
            The database query completed successfully. There are currently no pending or reviewed artist profile applications in GR Studios AI.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app, idx) => (
            <div
              key={`app-${app.id || 'app'}-${idx}`}
              className="p-5 bg-slate-900/60 border border-white/10 rounded-2xl space-y-3 hover:border-purple-500/30 transition-colors"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-base font-black text-white">{app.artistBrand}</span>
                  <span className="text-xs text-slate-400">({app.artistName})</span>
                  <span
                    className={`px-2.5 py-0.5 text-[9px] font-mono uppercase font-bold rounded-full ${
                      app.status === 'approved'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : app.status === 'rejected'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {app.status}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                  <Mail size={12} className="text-cyan-400" />
                  <span>{app.userEmail}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-black/40 border border-white/5 rounded-xl space-y-1">
                  <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Primary Genre</span>
                  <p className="text-slate-200">{app.primaryGenre}</p>
                </div>

                <div className="p-3 bg-black/40 border border-white/5 rounded-xl space-y-1">
                  <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Portfolio / SoundCloud</span>
                  <a
                    href={app.portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-400 hover:underline flex items-center gap-1 font-mono truncate"
                  >
                    <Globe size={11} /> {app.portfolioUrl}
                  </a>
                </div>
              </div>

              {app.biography && (
                <div className="p-3 bg-black/40 border border-white/5 rounded-xl text-xs space-y-1">
                  <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Biography &amp; Background</span>
                  <p className="text-slate-300 leading-relaxed">{app.biography}</p>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-white/5">
                {app.status !== 'approved' && (
                  <button
                    onClick={() => handleStatusChange(app.id, 'approved')}
                    disabled={updatingId === app.id}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check size={13} /> Approve
                  </button>
                )}

                {app.status !== 'rejected' && (
                  <button
                    onClick={() => handleStatusChange(app.id, 'rejected')}
                    disabled={updatingId === app.id}
                    className="px-3.5 py-1.5 bg-rose-600/80 hover:bg-rose-500 text-white font-mono text-xs rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <X size={13} /> Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
