import { motion } from 'motion/react';
import ContactContent from '../components/ContactContent';

export default function Contact() {
  return (
    <div className="relative py-6 md:py-20 max-w-[100vw] sm:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-hidden w-full">
      <div className="absolute inset-0 cyber-grid opacity-[0.03] pointer-events-none" />
      
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-10 md:mb-20"
      >
        <span className="font-display text-[9px] md:text-xs uppercase tracking-[0.2em] md:tracking-[0.4em] text-cyber-cyan font-bold block mb-2 md:mb-4">Transmission Interface</span>
        <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black uppercase mb-3 md:mb-6 italic leading-tight">Connect <span className="text-cyber-purple block sm:inline">Core</span></h1>
        <p className="text-xs md:text-sm text-gray-400 max-w-2xl mx-auto italic font-light px-2 sm:px-0">
          Reach out to the GR Studios AI team for enterprise inquiries, legal matters, 
          or partnership opportunities across our digital ecosystem.
        </p>
      </motion.div>

      <ContactContent />
    </div>
  );
}
