import { motion } from 'motion/react';
import { Globe, Cpu, Layers, Radio, Users, Target } from 'lucide-react';

import { useBranding } from '../contexts/BrandingContext';

const features = [
  {
    title: 'Cloud Infrastructure',
    description: 'Ultra-low latency storage and compute nodes distributed across global edge locations. GR Cloud provides the backbone for the next generation of digital utility.',
    icon: Globe,
  },
  {
    title: 'AI Processing',
    description: 'Neural core integration for enterprise-grade generative tasks and data analysis. Our AI tools are built with safety and performance at the forefront.',
    icon: Cpu,
  },
  {
    title: 'Media Streaming',
    description: 'Proprietary compression and transmission protocols for 8K streaming and real-time interactive media hosting.',
    icon: Radio,
  },
];

export default function About() {
  const { branding } = useBranding();
  const { content } = branding;

  return (
    <div className="relative py-8 md:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full overflow-hidden">
       <div className="absolute top-0 right-0 w-full md:w-1/3 h-1/3 bg-cyber-cyan/5 blur-[80px] md:blur-[120px] rounded-full pointer-events-none" />
       
       <motion.div
         initial={{ opacity: 0, y: 15 }}
         animate={{ opacity: 1, y: 0 }}
         className="mb-12 md:mb-24"
       >
         <div className="flex items-center gap-3 md:gap-4 mb-4 md:mb-6">
           <div className="h-[1px] w-12 md:w-20 bg-cyber-purple" />
           <span className="font-display text-[10px] md:text-xs uppercase tracking-[0.2em] md:tracking-[0.4em] text-cyber-purple font-bold">Origin Story</span>
         </div>
         <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black uppercase mb-4 md:mb-8 leading-[1.1] md:leading-tight italic">
           Pioneering the <br />
           <span className="text-cyber-cyan block mt-1 md:mt-0">Digital Frontier</span>
         </h1>
         <p className="text-sm sm:text-base md:text-xl text-gray-400 max-w-3xl leading-relaxed italic font-light">
           {content.about.hero}
         </p>
       </motion.div>

       <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-20 items-center mb-16 md:mb-32">
         <motion.div
           initial={{ opacity: 0, x: -15 }}
           whileInView={{ opacity: 1, x: 0 }}
           viewport={{ once: true }}
           className="relative"
         >
           <div className="aspect-video glass-panel overflow-hidden relative group rounded-xl md:rounded-2xl">
             <div className="absolute inset-0 bg-cyber-purple/20 mix-blend-overlay group-hover:bg-transparent transition-colors duration-700" />
             <img 
               src="https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&q=80&w=1000" 
               alt="Digital Grid" 
               className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-700 hover:scale-105"
             />
             <div className="absolute bottom-2 left-2 md:bottom-4 md:left-4 flex flex-wrap gap-1 md:gap-2">
               <span className="text-[8px] md:text-[10px] px-1.5 py-0.5 md:px-2 md:py-1 bg-black/80 text-cyber-cyan border border-cyber-cyan/30 uppercase font-mono">Archive_004</span>
               <span className="text-[8px] md:text-[10px] px-1.5 py-0.5 md:px-2 md:py-1 bg-black/80 text-cyber-purple border border-cyber-purple/30 uppercase font-mono">Location_Unknown</span>
             </div>
           </div>
           <div className="hidden md:block absolute -bottom-6 -right-6 w-32 h-32 border-r-2 border-b-2 border-cyber-cyan opacity-50" />
         </motion.div>

         <div className="space-y-4 md:space-y-8">
           <h2 className="text-2xl md:text-3xl font-bold uppercase italic">The Ecosystem</h2>
           <p className="text-xs sm:text-sm md:text-base text-gray-400 leading-relaxed italic">
             {content.about.mission}
           </p>
           <div className="grid grid-cols-2 gap-3 md:gap-4 mt-4 md:mt-0">
             <div className="p-3 md:p-4 glass-panel text-center rounded-lg md:rounded-xl">
               <div className="text-cyber-cyan font-display text-xl md:text-2xl font-black mb-0.5 md:mb-1">99.9%</div>
               <div className="text-[8px] md:text-[10px] uppercase tracking-widest text-gray-500">Uptime Reliability</div>
             </div>
             <div className="p-3 md:p-4 glass-panel text-center rounded-lg md:rounded-xl">
               <div className="text-cyber-purple font-display text-xl md:text-2xl font-black mb-0.5 md:mb-1">50M+</div>
               <div className="text-[8px] md:text-[10px] uppercase tracking-widest text-gray-500">Active Node Points</div>
             </div>
           </div>
         </div>
       </div>

       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-8 mb-16 md:mb-32">
         {features.map((feature, i) => (
           <motion.div
             key={feature.title}
             initial={{ opacity: 0, y: 15 }}
             whileInView={{ opacity: 1, y: 0 }}
             viewport={{ once: true }}
             transition={{ delay: i * 0.05 }}
             className="glass-panel p-5 md:p-8 group relative overflow-hidden rounded-xl md:rounded-2xl"
           >
             <div className="absolute top-0 right-0 w-16 h-16 md:w-24 md:h-24 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
             <feature.icon className="w-8 h-8 md:w-12 md:h-12 text-cyber-purple mb-4 md:mb-6 group-hover:neon-text-purple transition-all" />
             <h3 className="text-lg md:text-xl font-bold mb-2 md:mb-4 uppercase">{feature.title}</h3>
             <p className="text-xs md:text-sm text-gray-400 leading-relaxed italic font-light">
               {feature.description}
             </p>
           </motion.div>
         ))}
       </div>

       <motion.section 
         initial={{ opacity: 0, scale: 0.98 }}
         whileInView={{ opacity: 1, scale: 1 }}
         viewport={{ once: true }}
         className="glass-panel p-6 sm:p-8 md:p-16 text-center border-cyber-cyan/20 relative overflow-hidden mb-8 md:mb-20 rounded-2xl"
       >
         <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyber-cyan to-transparent" />
         <Target className="w-10 h-10 md:w-16 md:h-16 text-cyber-cyan mx-auto mb-4 md:mb-8 animate-pulse" />
         <h2 className="text-xl sm:text-2xl md:text-4xl font-black uppercase mb-3 md:mb-6 leading-tight">Our Future Commitments</h2>
         <p className="text-xs sm:text-sm md:text-base text-gray-400 max-w-2xl mx-auto italic font-light mb-6 md:mb-10 leading-relaxed">
           As we move toward the next decade, GR Studios AI is committed to absolute data sovereignty. 
           We are developing decentralized storage protocols that put total control back into 
           the hands of the individuals who build upon our platform.
         </p>
         <div className="flex flex-col sm:flex-row justify-center items-center gap-4 sm:gap-12">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 md:w-5 md:h-5 text-cyber-purple" />
              <span className="text-[10px] md:text-xs uppercase tracking-widest font-display text-white">Community Driven</span>
            </div>
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 md:w-5 md:h-5 text-cyber-cyan" />
              <span className="text-[10px] md:text-xs uppercase tracking-widest font-display text-white">Infinite Layers</span>
            </div>
         </div>
       </motion.section>
    </div>
  );
}
