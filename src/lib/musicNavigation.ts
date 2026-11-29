const items = {
  home: { label: 'Home', path: '/' },
  feed: { label: 'Feed', path: '/feed' },
  search: { label: 'Search', path: '/search' },
  videos: { label: 'Videos', path: '/videos' },
  library: { label: 'Library', path: '/library' },
  downloads: { label: 'Downloads', path: '/downloads' },
};

export const musicNavigation = {
  items,
  desktopPrimary: ['home', 'feed', 'search', 'videos', 'library', 'downloads'] as const,
  mobileBottom: ['home', 'feed', 'search', 'library', 'downloads'] as const,
};
