import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Database, Box, Circle, Triangle, Image as ImageIcon, Edit2 } from 'lucide-react';

export const Reservoir3D = ({ volume: initialVolume }: { volume: number }) => {
  const [shape, setShape] = useState<'cylinder' | 'sphere' | 'cone'>('cylinder');
  const [showDiagram, setShowDiagram] = useState(false);
  const [volume, setVolume] = useState(initialVolume);

  // Update local volume if prop changes
  useEffect(() => {
    setVolume(initialVolume);
  }, [initialVolume]);

  // Calculate dimensions based on volume (m3)
  // 1. Cylinder: V = pi * r^2 * h. Assume h = 2r (diameter = height)
  const cylR = Math.cbrt(volume / (2 * Math.PI));
  const cylD = 2 * cylR;
  const cylH = 2 * cylR;

  // 2. Sphere: V = 4/3 * pi * r^3
  const sphR = Math.cbrt((3 * volume) / (4 * Math.PI));
  const sphD = 2 * sphR;

  // 3. Cone: V = 1/3 * pi * r^2 * h. Assume h = 2r (diameter = height)
  const conR = Math.cbrt((3 * volume) / (2 * Math.PI));
  const conD = 2 * conR;
  const conH = 2 * conR;

  // Reset diagram view when shape changes
  const handleShapeChange = (newShape: 'cylinder' | 'sphere' | 'cone') => {
    setShape(newShape);
    setShowDiagram(false);
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-800/60 backdrop-blur-xl text-slate-200 border border-white/10 p-6 rounded-2xl shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] relative overflow-hidden min-h-[700px]">
      <div className="flex items-center justify-between mb-8 z-10">
        <div className="flex items-center gap-3">
          <Database size={28} className="text-cyan-400" />
          <h3 className="font-serif italic text-2xl">Modélisation 3D du Réservoir</h3>
        </div>
        
        <div className="flex bg-slate-900/80 p-1 rounded-lg border border-white/10 shadow-inner">
          <button 
            onClick={() => handleShapeChange('cylinder')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all ${shape === 'cylinder' ? 'bg-cyan-500 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
          >
            <Box size={14} />
            Cylindrique
          </button>
          <button 
            onClick={() => handleShapeChange('sphere')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all ${shape === 'sphere' ? 'bg-cyan-500 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
          >
            <Circle size={14} />
            Circulaire
          </button>
          <button 
            onClick={() => handleShapeChange('cone')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all ${shape === 'cone' ? 'bg-cyan-500 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
          >
            <Triangle size={14} />
            Conique
          </button>
        </div>
      </div>

      <div className="flex-1 w-full flex items-center justify-center relative perspective-[1000px] mb-20 mt-4">
        {/* Ambient light effects */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(6,182,212,0.15)_0%,transparent_60%)] pointer-events-none"></div>
        
        <AnimatePresence mode="wait">
          {shape === 'cylinder' && (
            <motion.div 
              key="cylinder"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 100, damping: 20 }}
              className="relative w-64 h-64 group flex items-center justify-center cursor-pointer"
              onClick={() => setShowDiagram(!showDiagram)}
              title="Cliquez pour voir le diagramme"
            >
              <img src={showDiagram ? "/hc.png" : "/cilindre.jpg"} alt="Réservoir Cylindrique" className={`w-full h-full object-contain drop-shadow-2xl transition-transform duration-700 group-hover:scale-105 rounded-xl ${showDiagram ? 'bg-white/10 p-4' : ''}`} />
              
              {/* Dimension lines */}
              <div className={`absolute -right-12 top-0 bottom-0 w-8 border-r-2 border-y-2 border-cyan-500/50 transition-opacity duration-500 flex items-center justify-end pr-2 ${showDiagram ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                <span className="text-cyan-300 font-mono text-xs rotate-90 whitespace-nowrap">H = {cylH.toFixed(2)}m</span>
              </div>
              <div className={`absolute -bottom-12 left-0 right-0 h-8 border-b-2 border-x-2 border-cyan-500/50 transition-opacity duration-500 flex items-end justify-center pb-1 ${showDiagram ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                <span className="text-cyan-300 font-mono text-xs">D = {cylD.toFixed(2)}m</span>
              </div>
              
              {!showDiagram && (
                <div className="absolute top-2 right-2 bg-black/50 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                  <ImageIcon size={16} className="text-white" />
                </div>
              )}
            </motion.div>
          )}
          
          {shape === 'sphere' && (
            <motion.div 
              key="sphere"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 100, damping: 20 }}
              className="relative w-64 h-64 group flex items-center justify-center cursor-pointer"
              onClick={() => setShowDiagram(!showDiagram)}
              title="Cliquez pour voir le diagramme"
            >
              <img src={showDiagram ? "/hs.png" : "/cercle.jpg"} alt="Réservoir Circulaire" className={`w-full h-full object-contain drop-shadow-2xl transition-transform duration-700 group-hover:scale-105 rounded-xl ${showDiagram ? 'bg-white/10 p-4' : ''}`} />
              
              {/* Dimension lines */}
              <div className={`absolute -right-8 top-0 bottom-0 w-6 border-r-2 border-y-2 border-cyan-500/50 transition-opacity duration-500 flex items-center justify-end pr-2 ${showDiagram ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                <span className="text-cyan-300 font-mono text-xs rotate-90 whitespace-nowrap">H = {sphD.toFixed(2)}m</span>
              </div>
              <div className={`absolute -bottom-8 left-0 right-0 h-6 border-b-2 border-x-2 border-cyan-500/50 transition-opacity duration-500 flex items-end justify-center pb-1 ${showDiagram ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                <span className="text-cyan-300 font-mono text-xs">D = {sphD.toFixed(2)}m</span>
              </div>
              
              {!showDiagram && (
                <div className="absolute top-2 right-2 bg-black/50 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                  <ImageIcon size={16} className="text-white" />
                </div>
              )}
            </motion.div>
          )}
          
          {shape === 'cone' && (
            <motion.div 
              key="cone"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 100, damping: 20 }}
              className="relative w-64 h-64 group flex items-center justify-center cursor-pointer"
              onClick={() => setShowDiagram(!showDiagram)}
              title="Cliquez pour voir le diagramme"
            >
              <img src={showDiagram ? "/hi.png" : "/cone.jpg"} alt="Réservoir Conique" className={`w-full h-full object-contain drop-shadow-2xl transition-transform duration-700 group-hover:scale-105 rounded-xl ${showDiagram ? 'bg-white/10 p-4' : ''}`} />
              
              {/* Dimension lines */}
              <div className={`absolute -right-8 top-0 bottom-0 w-6 border-r-2 border-y-2 border-cyan-500/50 transition-opacity duration-500 flex items-center justify-end pr-2 ${showDiagram ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                <span className="text-cyan-300 font-mono text-xs rotate-90 whitespace-nowrap">H = {conH.toFixed(2)}m</span>
              </div>
              <div className={`absolute -bottom-16 left-0 right-0 h-8 border-b-2 border-x-2 border-cyan-500/50 transition-opacity duration-500 flex items-end justify-center pb-1 ${showDiagram ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                <span className="text-cyan-300 font-mono text-xs">D = {conD.toFixed(2)}m</span>
              </div>
              
              {!showDiagram && (
                <div className="absolute top-2 right-2 bg-black/50 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                  <ImageIcon size={16} className="text-white" />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="w-full bg-slate-900/80 backdrop-blur-md p-6 rounded-xl border border-white/10 grid grid-cols-3 gap-6 text-center shadow-inner z-10 relative">
        <div className="flex flex-col items-center justify-center p-4 bg-white/5 rounded-lg border border-white/5 relative group">
          <p className="text-slate-400 text-[10px] uppercase tracking-widest mb-2">Volume Requis (Vr)</p>
          <div className="flex items-center justify-center relative">
            <input 
              type="number" 
              value={volume || ''} 
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-24 bg-transparent text-3xl font-black text-cyan-400 text-center focus:outline-none focus:border-b-2 focus:border-cyan-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
            />
            <span className="text-sm font-normal text-cyan-200 ml-1">m³</span>
            <Edit2 size={12} className="absolute -right-4 top-1 text-cyan-500/50 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </div>
        <div className="flex flex-col items-center justify-center p-4 bg-white/5 rounded-lg border border-white/5">
          <p className="text-slate-400 text-[10px] uppercase tracking-widest mb-2">Diamètre (D)</p>
          <p className="text-3xl font-black text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
            {shape === 'cylinder' ? cylD.toFixed(2) : shape === 'sphere' ? sphD.toFixed(2) : conD.toFixed(2)} <span className="text-sm font-normal text-slate-400">m</span>
          </p>
        </div>
        <div className="flex flex-col items-center justify-center p-4 bg-white/5 rounded-lg border border-white/5">
          <p className="text-slate-400 text-[10px] uppercase tracking-widest mb-2">Hauteur (H)</p>
          <p className="text-3xl font-black text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
            {shape === 'cylinder' ? cylH.toFixed(2) : shape === 'sphere' ? sphD.toFixed(2) : conH.toFixed(2)} <span className="text-sm font-normal text-slate-400">m</span>
          </p>
        </div>
      </div>
      
      <div className="absolute bottom-4 right-6 text-[10px] text-slate-500 font-mono">
        * Hypothèse de dimensionnement: H = D (pour cylindre et cône)
      </div>
    </div>
  );
};
