import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ImageIcon, 
  Sparkles, 
  Eye, 
  X, 
  CheckCircle, 
  Star, 
  Calendar, 
  Info,
  Maximize2
} from 'lucide-react';
import { useArtist } from '../../contexts/ArtistContext';
import { ArtistImage } from '../../types/artist';

export const ArtistGallerySection: React.FC = () => {
  const { images, featuredImage } = useArtist();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [lightboxImage, setLightboxImage] = useState<ArtistImage | null>(null);

  const categories = [
    { id: 'all', label: 'All Media' },
    { id: 'portraits', label: 'Portraits' },
    { id: 'albums', label: 'Album Artwork' },
    { id: 'promotional', label: 'Promotional' },
    { id: 'artwork', label: 'Creative Visuals' },
  ];

  const filteredImages = images.filter(img => {
    if (!img.published) return false;
    if (selectedCategory === 'all') return true;
    return img.category === selectedCategory;
  });

  return (
    <section id="artist-gallery" className="py-8 sm:py-12 lg:py-16 bg-black/40 relative border-b border-white/5">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 bg-cyan-500/10 border border-cyan-500/30 rounded-full text-cyan-300 text-[10px] sm:text-xs font-mono uppercase tracking-widest mb-2 sm:mb-3">
              <ImageIcon size={13} />
              Visual Architecture
            </div>
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight uppercase">
              Featured Artist Images
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 sm:mt-2">
              Official photographic portraits, album covers, and promotional media for ZPHRIS (Zephyris).
            </p>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap gap-2">
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-cyan-500 text-black font-bold shadow-lg shadow-cyan-500/20'
                    : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 border border-white/5'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Featured Image Hero Showcase */}
        {featuredImage && (
          <div className="mb-12 bg-gradient-to-r from-purple-950/40 via-slate-900/50 to-cyan-950/40 border border-purple-500/30 rounded-3xl p-6 sm:p-8 backdrop-blur-xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              
              <div className="lg:col-span-5 relative group overflow-hidden rounded-2xl aspect-[4/3] bg-black/60 border border-white/10">
                <img
                  src={featuredImage.url}
                  alt={featuredImage.altText || featuredImage.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 cursor-pointer"
                  onClick={() => setLightboxImage(featuredImage)}
                />
                <button
                  onClick={() => setLightboxImage(featuredImage)}
                  className="absolute bottom-3 right-3 p-2 bg-black/80 hover:bg-cyan-500 hover:text-black text-white rounded-lg transition-colors border border-white/20"
                  title="Expand view"
                >
                  <Maximize2 size={16} />
                </button>
                <div className="absolute top-3 left-3 px-2.5 py-1 bg-purple-600/90 text-white text-[10px] font-mono uppercase tracking-wider rounded-md flex items-center gap-1 shadow-lg">
                  <Star size={11} fill="currentColor" /> Primary Featured Image
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 rounded text-[10px] font-mono uppercase">
                    {featuredImage.category}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                    <Calendar size={12} /> {featuredImage.uploadDate || '2026'}
                  </span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight">
                  {featuredImage.title}
                </h3>

                <p className="text-slate-300 text-sm leading-relaxed">
                  {featuredImage.caption}
                </p>

                {featuredImage.description && (
                  <p className="text-slate-400 text-xs leading-relaxed border-t border-white/5 pt-3 font-mono">
                    {featuredImage.description}
                  </p>
                )}

                <div className="pt-2 flex items-center justify-between text-xs font-mono text-slate-500">
                  <span>Credit: <strong className="text-slate-300">{featuredImage.credit || 'GR Studios AI'}</strong></span>
                  <button
                    onClick={() => setLightboxImage(featuredImage)}
                    className="text-cyan-400 hover:text-cyan-300 underline underline-offset-4 flex items-center gap-1 cursor-pointer"
                  >
                    <Eye size={13} /> View Full Resolution
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Gallery Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredImages.map((img, idx) => (
            <motion.div
              key={`gal-img-${img.id || 'img'}-${idx}`}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="group bg-slate-900/40 border border-white/10 hover:border-cyan-500/40 rounded-2xl overflow-hidden transition-all backdrop-blur-md flex flex-col"
            >
              <div 
                className="relative aspect-[4/3] bg-black/60 overflow-hidden cursor-pointer"
                onClick={() => setLightboxImage(img)}
              >
                <img
                  src={img.url}
                  alt={img.altText || img.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="px-3.5 py-1.5 bg-cyan-500 text-black font-black uppercase text-xs rounded-lg flex items-center gap-1.5 shadow-lg">
                    <Eye size={13} /> Preview
                  </div>
                </div>
                {img.featured && (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-purple-600 text-white text-[9px] font-mono uppercase tracking-wider rounded">
                    Featured
                  </span>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mb-1">
                    <span className="uppercase text-cyan-400">{img.category}</span>
                    <span>{img.uploadDate}</span>
                  </div>
                  <h4 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors line-clamp-1">
                    {img.title}
                  </h4>
                  <p className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                    {img.caption}
                  </p>
                </div>
                <div className="text-[10px] font-mono text-slate-500 border-t border-white/5 pt-2 flex items-center justify-between">
                  <span>{img.credit}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {lightboxImage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/90 backdrop-blur-xl">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="max-w-4xl w-full bg-slate-900 border border-white/20 rounded-2xl overflow-hidden shadow-2xl relative max-h-[90vh] flex flex-col"
            >
              <div className="p-4 bg-slate-950 border-b border-white/10 flex items-center justify-between">
                <div>
                  <h4 className="text-white font-bold text-sm sm:text-base">{lightboxImage.title}</h4>
                  <p className="text-xs text-slate-400 font-mono">Category: {lightboxImage.category}</p>
                </div>
                <button
                  onClick={() => setLightboxImage(null)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-auto bg-black flex items-center justify-center p-4 min-h-[300px]">
                <img
                  src={lightboxImage.url}
                  alt={lightboxImage.altText || lightboxImage.title}
                  className="max-h-[60vh] max-w-full object-contain rounded-lg"
                />
              </div>

              <div className="p-4 bg-slate-950 border-t border-white/10 text-xs text-slate-300 space-y-2">
                <p><strong>Caption:</strong> {lightboxImage.caption}</p>
                {lightboxImage.description && (
                  <p className="text-slate-400 font-mono text-[11px]"><strong>Description:</strong> {lightboxImage.description}</p>
                )}
                <div className="flex justify-between items-center text-[10px] font-mono text-slate-500 pt-1">
                  <span>Credit: {lightboxImage.credit}</span>
                  <span>Alt: {lightboxImage.altText}</span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </section>
  );
};
