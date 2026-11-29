import React, { useState, useEffect } from 'react';
import { Film, Play, Sparkles, Clock, Calendar, ShieldCheck, Film as FilmIcon } from 'lucide-react';
import { fetchMovies } from '../../lib/r2Client';
import { MovieRecord } from '../../types/artist';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';

export const MoviesSection: React.FC = () => {
  const [movies, setMovies] = useState<MovieRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const { playTrack, currentTrack, isPlaying } = useMusicPlayer();

  useEffect(() => {
    loadMovies();
  }, []);

  const loadMovies = async () => {
    setLoading(true);
    const data = await fetchMovies();
    const published = data.filter((m) => m.published === true || m.publicationStatus === 'published');
    setMovies(published);
    setLoading(false);
  };

  const handlePlayMovie = (movie: MovieRecord) => {
    playTrack({
      id: movie.id,
      songTitle: movie.title,
      album: 'GR Studios AI Cinema',
      releaseType: 'Promotional',
      releaseDate: movie.releaseDate,
      genre: movie.genre,
      musicStyle: 'Movie / Film',
      description: movie.synopsis,
      lyricsStatus: 'Vocal / Beatbox',
      videoUrl: movie.videoUrl,
      mediaType: 'video',
      coverArtwork: movie.posterUrl,
      explicit: false,
      copyright: '© 2026 GR Studios AI',
      credits: movie.director || 'GR Studios AI',
      published: true,
      displayOrder: 1,
    });
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 font-mono text-xs flex items-center justify-center gap-3">
        <Film className="animate-spin text-cyan-400" size={20} />
        <span>Loading GR Studios AI Cinema Catalog...</span>
      </div>
    );
  }

  if (movies.length === 0) {
    return (
      <div className="p-12 rounded-2xl bg-slate-900/60 border border-white/10 text-center space-y-3 font-mono">
        <FilmIcon size={36} className="mx-auto text-cyan-400/40" />
        <h3 className="text-sm font-bold text-white uppercase">GR Studios AI Cinema Catalog</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
          Full-length film productions, visual scoring, and motion picture releases hosted on Cloudflare R2 will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-[10px] font-mono uppercase font-bold mb-1">
            <Sparkles size={11} /> Cinema & Visual Features
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
            GR Studios AI Motion Pictures
          </h2>
        </div>
        <span className="text-xs font-mono text-slate-400">Hosted on Cloudflare R2 Storage</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {movies.map((movie) => {
          const isCurrentMovie = currentTrack?.id === movie.id;

          return (
            <div
              key={movie.id}
              className="bg-slate-950/80 border border-white/10 hover:border-cyan-500/40 rounded-2xl overflow-hidden transition-all group flex flex-col justify-between shadow-2xl"
            >
              {/* Poster Header */}
              <div className="relative h-60 bg-black overflow-hidden">
                <img
                  src={movie.posterUrl || undefined}
                  alt={movie.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />

                <button
                  onClick={() => handlePlayMovie(movie)}
                  className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 hover:scale-110 text-slate-950 flex items-center justify-center shadow-2xl transition-all cursor-pointer group-hover:shadow-[0_0_25px_rgba(34,211,238,0.5)]"
                  title="Watch Film in Universal Player"
                >
                  <Play size={24} className="fill-current ml-1" />
                </button>

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-slate-300">
                  <span className="bg-black/60 px-2 py-0.5 rounded border border-white/10 flex items-center gap-1">
                    <Clock size={10} /> {movie.runtime}
                  </span>
                  <span className="bg-black/60 px-2 py-0.5 rounded border border-white/10 flex items-center gap-1">
                    <Calendar size={10} /> {movie.releaseDate}
                  </span>
                </div>
              </div>

              {/* Info Body */}
              <div className="p-5 space-y-2 flex-1">
                <div className="text-[10px] font-mono text-cyan-400 font-bold uppercase">{movie.genre}</div>
                <h3 className="text-base font-black text-white group-hover:text-cyan-300 transition-colors">
                  {movie.title}
                </h3>
                <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">{movie.synopsis}</p>
              </div>

              {/* Watch Action */}
              <div className="p-4 bg-slate-900/60 border-t border-white/5 flex items-center justify-between">
                <div className="text-[10px] font-mono text-slate-400">Director: {movie.director || 'GR Studios AI'}</div>

                <button
                  onClick={() => handlePlayMovie(movie)}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-slate-950 font-bold text-xs font-mono rounded-xl flex items-center gap-2 shadow-lg transition-all cursor-pointer"
                >
                  <Play size={14} className="fill-current" />
                  <span>{isCurrentMovie && isPlaying ? 'Playing' : 'Watch Film'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
