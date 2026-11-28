import { apiFetch } from "../../../../packages/api-client/index.mjs";
import React, { useState } from 'react';
import { Upload, RefreshCcw, AlertCircle, CheckCircle } from 'lucide-react';

export const AdminR2Migration: React.FC = () => {
  const [scanning, setScanning] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [status, setStatus] = useState<string>('Ready');
  const [filesToMigrate, setFilesToMigrate] = useState<any[]>([]);

  const handleScan = async () => {
    setScanning(true);
    setStatus('Scanning...');
    try {
        const idToken = await (await import('firebase/auth')).getAuth().currentUser?.getIdToken();
        const response = await apiFetch('/api/admin/r2-migration/scan', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${idToken}` }
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error + (data.diagnostics ? `\nDiagnostics: ${JSON.stringify(data.diagnostics, null, 2)}` : ''));
        
        const allDiscoveredFiles = [
            ...data.stats.profilePictures,
            ...data.stats.profileBanners,
            ...data.stats.covers,
            ...data.stats.otherImages
        ];
        setFilesToMigrate(allDiscoveredFiles);
        
        let statusMessage = data.message;
        if (data.stats) {
            statusMessage += `\n\nStats:\n- Avatars: ${data.stats.profilePictures.length}\n- Banners: ${data.stats.profileBanners.length}\n- Covers: ${data.stats.covers.length}\n- Other: ${data.stats.otherImages.length}`;
        }
        if (data.diagnostics) {
            statusMessage += `\n\nDiagnostics:\n`;
            statusMessage += `Bucket Check: ${JSON.stringify(data.diagnostics.bucketCheck)}\n`;
            statusMessage += `Root Listing: ${JSON.stringify(data.diagnostics.rootListing)}\n`;
            statusMessage += `Paths Scanned: ${data.diagnostics.scannedPaths.length}`;
        }
        setStatus(statusMessage + `\n\nReady to migrate ${allDiscoveredFiles.length} files.`);
    } catch (err: any) {
        setStatus('Scan failed: ' + err.message);
    } finally {
        setScanning(false);
    }
  };

  const handleMigrate = async () => {
    if (filesToMigrate.length === 0) {
        setStatus('No files to migrate. Please run scan first.');
        return;
    }
    setMigrating(true);
    setStatus(`Migrating ${filesToMigrate.length} files...`);
    try {
        const idToken = await (await import('firebase/auth')).getAuth().currentUser?.getIdToken();
        
        const response = await apiFetch('/api/admin/r2-migration/migrate', {
            method: 'POST',
            headers: { 
                'Authorization': `Bearer ${idToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ filesToMigrate })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setStatus(data.message);
        setFilesToMigrate([]);
    } catch (err: any) {
        setStatus('Migration failed: ' + err.message);
    } finally {
        setMigrating(false);
    }
  };

  return (
    <div className="bg-slate-900/50 border border-white/5 rounded-2xl p-8 backdrop-blur-xl">
      <div className="flex items-center gap-3 mb-6 text-orange-400">
        <Upload size={20} />
        <h2 className="font-bold uppercase tracking-widest text-sm">Data Migration to R2</h2>
      </div>

      <p className="text-slate-400 text-xs mb-6">
        Migrate user assets to Cloudflare R2 bucket: <code className="text-orange-300">grstudios-user-accounts</code>.
      </p>

      <div className="flex gap-4 mb-6">
        <button
            onClick={handleScan}
            disabled={scanning || migrating}
            className="px-6 py-2 bg-slate-800 text-white font-bold uppercase tracking-widest text-[11px] rounded hover:bg-slate-700 transition-colors"
        >
            {scanning ? <RefreshCcw className="animate-spin inline mr-2" size={14}/> : 'Scan Files'}
        </button>
        <button
            onClick={handleMigrate}
            disabled={scanning || migrating}
            className="px-6 py-2 bg-orange-500 text-black font-bold uppercase tracking-widest text-[11px] rounded hover:bg-orange-400 transition-colors"
        >
            {migrating ? <RefreshCcw className="animate-spin inline mr-2" size={14}/> : 'Start Migration'}
        </button>
      </div>

      <div className="bg-black/50 border border-white/10 rounded p-4 text-xs font-mono text-slate-400">
        <div className="flex items-center gap-2 mb-2">
            {status.includes('complete') ? <CheckCircle className="text-emerald-500" size={14}/> : <AlertCircle className="text-orange-500" size={14}/>}
            <span>Status: {status}</span>
        </div>
      </div>
    </div>
  );
};
