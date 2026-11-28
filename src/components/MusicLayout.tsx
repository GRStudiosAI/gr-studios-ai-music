import { Outlet, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';

export default function MusicLayout() {
  const location = useLocation();

  return (
    <div className="flex flex-col w-full min-w-0 max-w-full sm:max-w-7xl mx-auto relative min-h-screen pb-28 sm:pb-36 box-border">
      {/* Main Content Area */}
      <div className="flex-1 min-w-0 w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            className="min-w-0 w-full"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
