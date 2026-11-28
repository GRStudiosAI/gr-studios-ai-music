import { apiFetch } from "../../../packages/api-client/index.mjs";
import React, { createContext, useContext, useState } from 'react';
import { useAuth } from './AuthContext';

interface UploadContextType {
  uploadFileToR2: (
    file: File, 
    fileType: 'audio' | 'video' | 'artwork' | 'thumbnail' | 'caption' | 'album_audio' | 'album_artwork' | 'movie_poster',
    options?: { releaseType?: string; isAlbum?: boolean }
  ) => Promise<string>;
  isUploading: boolean;
  uploadStatus: string;
}

const UploadContext = createContext<UploadContextType | undefined>(undefined);

export const UploadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  const uploadFileToR2 = async (
    file: File, 
    fileType: 'audio' | 'video' | 'artwork' | 'thumbnail' | 'caption' | 'album_audio' | 'album_artwork' | 'movie_poster',
    options?: { releaseType?: string; isAlbum?: boolean }
  ): Promise<string> => {
    if (!user) throw new Error('Not authenticated');
    const token = await user.getIdToken();
    setIsUploading(true);
    setUploadStatus(`Uploading ${fileType} to Cloudflare R2...`);

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const base64 = reader.result as string;
          const res = await apiFetch('/api/r2/music/upload-media', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              userId: user.uid,
              dataBase64: base64,
              filename: file.name,
              contentType: file.type || 'application/octet-stream',
              fileType,
              releaseType: options?.releaseType,
              isAlbum: options?.isAlbum
            })
          });

          const resText = await res.text();
          let data: any = {};
          try {
            data = JSON.parse(resText);
          } catch (jsonErr) {
            const cleanText = resText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
            throw new Error(`Upload failed (${res.status}): ${cleanText.slice(0, 150) || 'Invalid server response'}`);
          }

          if (!res.ok || !data.success) {
            throw new Error(data.error || `Upload failed with status ${res.status}`);
          }
          setUploadStatus('Upload successful!');
          resolve(data.publicUrl);
        } catch (err) {
          setUploadStatus('Upload failed.');
          reject(err);
        } finally {
          setIsUploading(false);
        }
      };
      reader.onerror = (e) => {
        setUploadStatus('Upload failed: File read error.');
        reject(e);
      };
      reader.onabort = (e) => {
        setUploadStatus('Upload aborted.');
        reject(new Error('Upload aborted'));
      };
      reader.readAsDataURL(file);
    });
  };

  return (
    <UploadContext.Provider value={{ uploadFileToR2, isUploading, uploadStatus }}>
      {children}
    </UploadContext.Provider>
  );
};

export const useUpload = () => {
  const context = useContext(UploadContext);
  if (!context) {
    throw new Error('useUpload must be used within an UploadProvider');
  }
  return context;
};
