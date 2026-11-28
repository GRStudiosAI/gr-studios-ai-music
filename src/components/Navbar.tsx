import { useNotificationInbox } from '../lib/useNotificationInbox';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  X,
  Info,
  Mail,
  Home,
  ShieldCheck,
  LayoutGrid,
  LogOut,
  Bell,
  User,
  Settings,
  Sparkles,
  MessageSquare,
  MoreVertical,
  HelpCircle,
  Scale,
  FileText,
  RefreshCw,
  Shield,
  Search,
  Bookmark,
  Upload,
  Plus,
  Heart,
  ListMusic,
  Radio,
  Users,
  UserPlus,
  Share2,
  Sliders,
  Video,
} from 'lucide-react';
import { createElement, useEffect, useState } from 'react';
import Logo from './Logo';
import { useAuth } from '../contexts/AuthContext';
import { useUserProfile } from '../contexts/UserProfileContext';
import { useArtist } from '../contexts/ArtistContext';

import { PWAInstallButton } from './PWAInstallButton';
import UserAvatar from './UserAvatar';
import { musicNavigation } from '../../../packages/shared-config/src/index.ts';

const getResizedAvatarUrl = (url?: string | null, targetSize: number = 64) => {
  if (!url) return '';
  if (url.includes('googleusercontent.com') && url.includes('=s96-c')) {
    return url.replace('=s96-c', `=s${targetSize}-c`);
  }
  return url;
};

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAdmin, isArtistPro, logout } = useAuth();
  const { resolveAuthor } = useUserProfile();
  const inbox = useNotificationInbox();


  const currentLiveUser = user
    ? resolveAuthor(user.uid, user.displayName || 'GR Studios User', user.email ? `@${user.email.split('@')[0]}` : '@user', user.photoURL || '')
    : null;

  const isFounder = isAdmin || (user as any)?.isFounder === true || (user?.emailVerified && user?.email?.toLowerCase().trim() === 'batmanbeyond349@gmail.com');
  const canAccessStudio = Boolean(user && (isArtistPro || isFounder));

  const publishedAnnouncements = inbox.items.map(item => ({...item,title:item.eventType==='patch'?'Patch notes':'New activity',content:item.message}));
  const readAnnouncementIds = inbox.items.filter(inbox.isRead).map(item=>item.id);
  const unreadCount = inbox.unreadCount;
  const markAllAsRead = inbox.markAll;
  const toggleNotification = inbox.markOne;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowProfileMenu(false);
        setShowNotifications(false);
        setShowMoreMenu(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    setShowProfileMenu(false);
    setShowNotifications(false);
    setShowMoreMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      // Keep menus open when interacting with a menu or its trigger.
      if (
        target.closest('[data-navbar-menu="true"]') ||
        target.closest(
          'button[aria-label="User Account"], button[aria-label="User profile"], button[aria-label="More Menu"], button[aria-label="Notifications"]'
        )
      ) return;

      setShowProfileMenu(false);
      setShowNotifications(false);
      setShowMoreMenu(false);
    };

    document.addEventListener('pointerdown', handleOutsidePointer);
    return () => document.removeEventListener('pointerdown', handleOutsidePointer);
  }, []);

  const closeAllMenus = () => {
    setShowProfileMenu(false);
    setShowNotifications(false);
    setShowMoreMenu(false);
  };

  const iconLinkClass = (active: boolean, accent = 'cyan') =>
    `relative p-2.5 rounded-xl transition-all flex items-center justify-center ${
      active
        ? accent === 'purple'
          ? 'bg-purple-500/20 text-purple-300 border border-purple-400/40 shadow-[0_0_15px_rgba(168,85,247,0.3)]'
          : 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 shadow-[0_0_15px_rgba(34,211,238,0.3)]'
        : 'bg-slate-900/80 text-slate-400 hover:text-white hover:bg-slate-900 border border-white/10 hover:border-cyan-500/30'
    }`;

  const renderDesktopNotificationsDropdown = () => (
    <AnimatePresence>
      {showNotifications && (
        <>
          {/* Backdrop overlay to close menu when clicking outside */}
          <div
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-xs"
            onClick={() => setShowNotifications(false)}
          />

          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            data-navbar-menu="true" className="absolute right-0 mt-3 w-80 sm:w-96 bg-slate-950 border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-50 backdrop-blur-2xl"
          >
            <div className="p-4 bg-slate-900 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell size={16} className="text-cyan-400" />
                <h4 className="text-xs font-black uppercase tracking-wider text-white">System Notifications</h4>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="text-[10px] font-mono text-cyan-400 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-white/5 p-2 space-y-2 custom-scrollbar">
              {publishedAnnouncements.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs font-mono">
                  <Bell size={24} className="mx-auto mb-2 opacity-30 text-slate-500" />
                  No new notifications at this time.
                </div>
              ) : (
                publishedAnnouncements.map((ann, annIdx) => {
                  const isUnread = !readAnnouncementIds.includes(ann.id);
                  return (
                    <div
                      key={`ann-menu-${ann.id || 'a'}-${annIdx}`}
                      onClick={() => toggleNotification(ann.id)}
                      className={`p-3 rounded-xl transition-colors cursor-pointer ${
                        isUnread ? 'bg-cyan-500/10 border border-cyan-500/20' : 'bg-black/40 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[9px] font-mono px-2 py-0.5 bg-purple-500/20 text-purple-300 rounded uppercase">
                          {ann.category}
                        </span>
                        <span className="text-[9px] font-mono text-slate-500">{ann.date}</span>
                      </div>
                      <h5 className="text-xs font-bold text-white mb-1">{ann.title}</h5>
                      <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{ann.content}</p>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 bg-slate-900 border-t border-white/10 text-center">
              <Link
                to="/notifications"
                onClick={() => setShowNotifications(false)}
                className="text-[10px] font-mono text-slate-400 hover:text-white uppercase tracking-wider"
              >
                View All Notifications &rarr;
              </Link>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  const renderMobileNotificationsDropdown = () => (
    <AnimatePresence>
      {showNotifications && (
        <>
          {/* Backdrop overlay to close menu when clicking outside */}
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs"
            onClick={() => setShowNotifications(false)}
          />

          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            data-navbar-menu="true" className="fixed top-18 left-3 right-3 sm:left-auto sm:right-6 w-auto sm:w-96 max-w-full sm:max-w-md max-h-[calc(100dvh-5.5rem)] bg-slate-950/98 border border-white/15 rounded-2xl shadow-2xl z-50 backdrop-blur-2xl overflow-hidden flex flex-col text-left"
          >
            <div className="p-3.5 sm:p-4 bg-slate-900 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Bell size={16} className="text-cyan-400 shrink-0" />
                <h4 className="text-xs font-black uppercase tracking-wider text-white truncate">System Notifications</h4>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="text-[10px] font-mono text-cyan-400 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/5 p-2 space-y-2 custom-scrollbar">
              {publishedAnnouncements.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs font-mono">
                  <Bell size={24} className="mx-auto mb-2 opacity-30 text-slate-500" />
                  No new notifications at this time.
                </div>
              ) : (
                publishedAnnouncements.map((ann, annIdx) => {
                  const isUnread = !readAnnouncementIds.includes(ann.id);
                  return (
                    <div
                      key={`ann-mob-${ann.id || 'a'}-${annIdx}`}
                      onClick={() => toggleNotification(ann.id)}
                      className={`p-3 rounded-xl transition-colors cursor-pointer ${
                        isUnread ? 'bg-cyan-500/10 border border-cyan-500/20' : 'bg-black/40 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[9px] font-mono px-2 py-0.5 bg-purple-500/20 text-purple-300 rounded uppercase">
                          {ann.category}
                        </span>
                        <span className="text-[9px] font-mono text-slate-500">{ann.date}</span>
                      </div>
                      <h5 className="text-xs font-bold text-white mb-1">{ann.title}</h5>
                      <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{ann.content}</p>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 bg-slate-900 border-t border-white/10 text-center shrink-0">
              <Link
                to="/notifications"
                onClick={() => setShowNotifications(false)}
                className="text-[10px] font-mono text-slate-400 hover:text-white uppercase tracking-wider"
              >
                View All Notifications &rarr;
              </Link>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  const renderDesktopMoreMenu = () => (
    <AnimatePresence>
      {showMoreMenu && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-xs"
            onClick={() => setShowMoreMenu(false)}
          />
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            data-navbar-menu="true" className="absolute right-0 mt-3 w-64 sm:w-68 bg-slate-950/98 border border-white/15 rounded-2xl shadow-2xl z-50 backdrop-blur-2xl p-3 space-y-1 text-left font-mono text-xs max-h-[80vh] overflow-y-auto custom-scrollbar"
          >
            {/* 1. About Us */}
            <Link to="/about" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>About Us</span>
            </Link>

            {/* 2. Legal */}
            <Link to="/terms" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Legal</span>
            </Link>

            {/* 3. Copyright */}
            <Link to="/copyright" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Copyright</span>
            </Link>

            <div className="my-1 border-t border-white/10" />

            <Link to="/mobile-apps" onClick={()=>setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">Mobile Apps</Link>
            {/* 6. Artist Membership */}
            <Link to="/membership" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Artist Membership</span>
            </Link>

            {/* 7. Newsroom */}
            <Link to="/newsroom" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Newsroom</span>
            </Link>

            {/* 8. Jobs */}
            <Link to="/jobs" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Jobs</span>
            </Link>

            {/* 9. Developers */}
            <Link to="/developers" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Developers</span>
            </Link>



            <div className="my-1 border-t border-white/10" />

            {/* 12. Support Center */}
            <Link to="/support" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Support Center</span>
            </Link>

            {/* 13. Keyboard Shortcuts */}
            <Link to="/shortcuts" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Keyboard Shortcuts</span>
            </Link>

            <div className="my-1 border-t border-white/10" />

            {/* 15. Settings */}
            <Link to="/settings" onClick={() => setShowMoreMenu(false)} className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-xl block transition-colors">
              <span>Settings</span>
            </Link>

            {/* 16/17. Log In / Log Out */}
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  logout();
                }}
                className="w-full text-left px-3 py-2 text-red-400 hover:text-white hover:bg-red-500/20 rounded-xl block transition-colors cursor-pointer"
              >
                Log Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  navigate('/sign-in');
                }}
                className="w-full text-left px-3 py-2 text-cyan-400 hover:text-white hover:bg-cyan-500/20 rounded-xl block transition-colors cursor-pointer"
              >
                Sign In / Register
              </button>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  const renderDesktopProfileDropdown = () => (
    <AnimatePresence>
      {showProfileMenu && (
        <>
          {/* Backdrop overlay to close menu when clicking outside */}
          <div
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-xs"
            onClick={() => setShowProfileMenu(false)}
          />

          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            data-navbar-menu="true" className="absolute right-0 mt-3 w-60 bg-slate-950/98 border border-white/15 rounded-xl shadow-2xl z-50 backdrop-blur-2xl p-1.5 space-y-0.5 text-left font-mono text-xs max-h-[85vh] overflow-y-auto custom-scrollbar"
          >
            {user ? (
              <>
                <Link
                  to="/profile"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Profile
                </Link>

                <Link
                  to="/music?tab=likes"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Likes
                </Link>

                <Link
                  to="/music?tab=playlists"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Playlists
                </Link>

                <Link
                  to="/music/radio-setup"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg flex items-center justify-between transition-colors"
                >
                  Stations
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-mono border border-amber-500/40">BETA</span>
                </Link>

                <Link
                  to="/music?tab=following"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Following
                </Link>

                <Link
                  to="/music?tab=discover"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Who to follow
                </Link>

                <div className="my-1 border-t border-white/10" />

                <Link
                  to="/music?tab=tracks"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Tracks
                </Link>

                <Link
                  to="/music?tab=insights"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Insights
                </Link>

                <Link
                  to="/music?tab=distribute"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Distribute
                </Link>

                <Link
                  to="/fan-support"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Fan Support
                </Link>
              </>
            ) : (
              <div className="p-3 text-center space-y-2">
                <p className="text-slate-400 text-xs">Sign in to access your profile and music tools.</p>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  const renderMobileProfileDropdown = () => (
    <AnimatePresence>
      {showProfileMenu && (
        <>
          {/* Backdrop overlay to close menu when clicking outside */}
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs"
            onClick={() => setShowProfileMenu(false)}
          />

          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            data-navbar-menu="true" className="fixed top-18 left-3 right-3 sm:left-auto sm:right-4 w-auto sm:w-80 max-h-[calc(100dvh-5.5rem)] overflow-y-auto bg-slate-950/98 border border-white/15 rounded-2xl shadow-2xl z-50 backdrop-blur-2xl p-4 space-y-3 text-left custom-scrollbar"
          >


            {/* Profile Items matching Desktop Profile Menu source of truth */}
            {user ? (
              <div className="space-y-1 font-mono text-xs">
                <Link
                  to="/profile"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Profile
                </Link>

                <Link
                  to="/music?tab=likes"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Likes
                </Link>

                <Link
                  to="/music?tab=playlists"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Playlists
                </Link>

                <Link
                  to="/music/radio-setup"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg flex items-center justify-between transition-colors"
                >
                  Stations
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-mono border border-amber-500/40">BETA</span>
                </Link>

                <Link
                  to="/music?tab=following"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Following
                </Link>

                <Link
                  to="/music?tab=discover"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Who to follow
                </Link>

                <div className="my-1 border-t border-white/10" />

                <Link
                  to="/music?tab=tracks"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Tracks
                </Link>

                <Link
                  to="/music?tab=insights"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Insights
                </Link>

                <Link
                  to="/music?tab=distribute"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Distribute
                </Link>

                <Link
                  to="/fan-support"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full text-left px-3 py-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-lg block transition-colors"
                >
                  Fan Support
                </Link>

                <div className="my-1 border-t border-white/10" />



                {canAccessStudio && (
                  <Link
                    to="/artist-studio"
                    onClick={() => setShowProfileMenu(false)}
                    className="hidden lg:flex w-full text-left px-3 py-2 text-purple-300 hover:text-white hover:bg-purple-500/20 rounded-lg items-center gap-2 transition-colors"
                  >
                    <Sparkles size={14} className="text-purple-400" />
                    <span>Artist Studio</span>
                  </Link>
                )}

                {Boolean(user) && (
                  <Link
                    to="/music/upload"
                    onClick={() => setShowProfileMenu(false)}
                    className="w-full text-left px-3 py-2 text-cyan-300 hover:text-white hover:bg-cyan-500/20 rounded-lg flex items-center gap-2 transition-colors"
                  >
                    <Upload size={14} className="text-cyan-400" />
                    <span>Upload Media</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="p-3 text-center space-y-2 font-mono text-xs">
                <p className="text-slate-400">Sign in to access your profile and music tools.</p>
              </div>
            )}

            {/* PWA Install Option */}
            <div className="pt-2 border-t border-white/10">
              <PWAInstallButton variant="full" />
            </div>

            {/* Authentication Actions */}
            <div className="pt-2 border-t border-white/10">
              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    navigate('/sign-in');
                  }}
                  className="w-full py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black font-mono uppercase tracking-wider transition-all shadow-[0_0_15px_rgba(34,211,238,0.3)] cursor-pointer"
                >
                  Sign In / Register
                </button>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full h-12">
      <div
        className={`w-full h-12 transition-colors duration-300 flex items-center ${
          scrolled
            ? 'bg-slate-950/95 backdrop-blur-xl border-b border-[var(--primary-color)]/30'
            : 'bg-slate-950/80 backdrop-blur-md border-b border-white/5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 w-full flex items-center justify-between h-12">
          {/* Logo icon only (28-32px) */}
          <div className="flex items-center">
            <Link
              to="/"
              className="group flex items-center justify-center w-8 h-8 rounded-lg hover:scale-105 transition-transform"
              aria-label="GR Studios Music home"
              title="GR Studios Music"
            >
              <Logo size="sm" hideText />
            </Link>
          </div>

          {/* Desktop navigation matching SoundCloud reference screenshot layout */}
          <nav aria-label="Main navigation" className="hidden xl:flex items-center space-x-3 w-full justify-end pr-2">
            <div className="flex items-center space-x-2 mr-2">
              {musicNavigation.desktopPrimary.map((key) => {
                const item = musicNavigation.items[key];
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={key}
                    to={item.path}
                    className={`px-2 py-1 text-xs font-mono transition-colors ${
                      active ? 'text-white font-bold' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {/* 4. Search field */}
            <div className="relative flex items-center mx-3 flex-1 max-w-xs">
              <input
                type="text"
                placeholder="Search"
                className="bg-slate-900 border border-white/15 rounded-md px-3 py-1 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 w-full transition-all font-mono"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    window.location.href = `/music?q=${encodeURIComponent((e.target as HTMLInputElement).value)}`;
                  }
                }}
              />
            </div>

            <div className="flex items-center space-x-3">
              {/* 5. Artist Studio */}
              {canAccessStudio && (
                <Link
                  to="/artist-studio"
                  className={`hidden lg:inline-block px-2 py-1 text-xs font-mono transition-colors ${
                    location.pathname.startsWith('/artist-studio') ? 'text-white font-bold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Artist Studio
                </Link>
              )}

              {/* 6. Upload */}
              <Link
                to="/music/upload"
                className={`px-2 py-1 text-xs font-mono transition-colors ${
                  location.pathname.startsWith('/music/upload') || location.pathname === '/upload' ? 'text-white font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                Upload
              </Link>

              {/* 7. Profile avatar */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(!showProfileMenu);
                    setShowNotifications(false);
                    setShowMoreMenu(false);
                  }}
                  className="flex items-center gap-1.5 p-0.5 text-slate-300 hover:text-white cursor-pointer"
                  title="User Account"
                  aria-label="User Account"
                >
                  <UserAvatar 
                    photoURL={currentLiveUser?.photoURL} 
                    displayName={currentLiveUser?.displayName} 
                    email={user?.email} 
                    size={24} 
                  />
                  <span className="text-[10px] text-slate-400">▼</span>
                </button>
                {renderDesktopProfileDropdown()}
              </div>

              {/* 8. Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications(!showNotifications);
                    setShowProfileMenu(false);
                    setShowMoreMenu(false);
                  }}
                  className="relative p-1 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  title="Notifications"
                  aria-label="Notifications"
                >
                  <Bell size={16} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-cyan-500 text-black text-[7px] font-black rounded-full flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {renderDesktopNotificationsDropdown()}
              </div>

              {/* 9. DMs */}
              <Link
                to="/messages"
                className="p-1 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Direct Messages"
                aria-label="Direct Messages"
              >
                <MessageSquare size={16} aria-hidden="true" />
              </Link>

              {/* 10. More (⋯) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(!showMoreMenu);
                    setShowNotifications(false);
                    setShowProfileMenu(false);
                  }}
                  className="p-1 text-slate-300 hover:text-white transition-colors cursor-pointer font-bold text-base leading-none"
                  title="More Menu"
                  aria-label="More Menu"
                >
                  ⋯
                </button>
                {renderDesktopMoreMenu()}
              </div>
            </div>
          </nav>

          {/* Mobile Header Controls: Direct Messages, Notification Bell, Three-Dot Menu, Profile Menu Trigger */}
          <div className="xl:hidden flex items-center gap-2">
            <Link
              to="/messages"
              className="relative p-2.5 rounded-lg text-slate-300 hover:text-cyan-400 bg-white/5 border border-white/10 active:scale-95 transition-all focus:outline-none flex items-center justify-center cursor-pointer"
              title="Direct Messages"
              aria-label="Direct messages"
            >
              <MessageSquare size={20} />
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowProfileMenu(false);
                }}
                className="relative p-2.5 rounded-lg text-slate-300 hover:text-cyan-400 bg-white/5 border border-white/10 active:scale-95 transition-all focus:outline-none cursor-pointer flex items-center justify-center"
                aria-label="Notifications"
                title="Notifications"
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-cyan-500 text-black text-[9px] font-black rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {renderMobileNotificationsDropdown()}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(!showMoreMenu);
                  setShowNotifications(false);
                  setShowProfileMenu(false);
                }}
                className="relative p-2.5 rounded-lg text-slate-300 hover:text-cyan-400 bg-white/5 border border-white/10 active:scale-95 transition-all focus:outline-none flex items-center justify-center cursor-pointer font-bold"
                aria-label="More Menu"
                title="More Menu"
              >
                ⋯
              </button>

              {renderDesktopMoreMenu()}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(!showProfileMenu);
                  setShowNotifications(false);
                  setShowMoreMenu(false);
                }}
                className="relative p-1 rounded-full text-slate-300 hover:text-cyan-400 bg-white/5 border border-white/10 active:scale-95 transition-all focus:outline-none flex items-center justify-center cursor-pointer"
                aria-label="User profile"
                title="User profile"
              >
                <UserAvatar 
                  photoURL={currentLiveUser?.photoURL} 
                  displayName={currentLiveUser?.displayName} 
                  email={user?.email} 
                  size={32} 
                />
              </button>

              {renderMobileProfileDropdown()}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
