/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Activity, 
  Cpu, 
  Database, 
  HardDrive, 
  ShieldAlert, 
  Zap, 
  Terminal, 
  RefreshCcw,
  Trophy,
  AlertCircle
} from 'lucide-react';

// Types
interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
}

interface NodeState {
  id: number;
  active: boolean;
  lastActive: number;
  cooldown: number; // 0 to 1
}

interface Anomaly {
  id: string;
  name: string;
  message: string;
  type: 'incoming' | 'system' | 'critical';
  endTime: number;
}

interface Upgrades {
  rangeExtensor: number; // Level 0-3
  coolingOptimization: number; // Level 0-3
  coreEfficiency: number; // Level 0-3
}

interface TutorialStep {
  title: string;
  content: string;
  targetId?: string;
  position: 'center' | 'top' | 'bottom' | 'left' | 'right';
}

const STABLE_MIN_BASE = 3;
const STABLE_MAX_BASE = 8;
const RECHARGE_INTERVAL_BASE = 5000;
const NODE_COOLDOWN_BASE = 1500;
const POINT_INTERVAL = 1000;
const ANOMALY_CHANCE = 0.25; // 25% chance every 20s

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: "INITIATING_ONBOARDING",
    content: "Welcome, Operator. You are now controlling the FLUX_CORE, our primary power distribution hub. Your mission is to maintain cluster stability through load balancing.",
    position: 'center'
  },
  {
    title: "THE_ENERGY_CORE",
    content: "This is the Flux Core. It represents the current power load in Gigawatts (GW). It automatically recharges by +1 GW every 5 seconds.",
    targetId: 'core-hub',
    position: 'bottom'
  },
  {
    title: "STABILITY_THRESHOLD",
    content: "System load must stay between 3 GW and 8 GW. If you drift outside this range, the cluster becomes unstable and Uptime Credits will stop regenerating.",
    targetId: 'stability-metrics',
    position: 'right'
  },
  {
    title: "CLUSTER_NODES",
    content: "Direct traffic to these Hexagonal Nodes to reduce core load. Each activation subtracts 1 GW. Use them to keep the core within the nominal range.",
    targetId: 'node-cluster',
    position: 'top'
  },
  {
    title: "UPTIME_CREDITS",
    content: "Maintaining a stable core generates Uptime Credits. Reach higher scores to unlock advanced sector monitoring protocols. Good luck, Operator.",
    targetId: 'score-display',
    position: 'bottom'
  }
];

export default function App() {
  const [coreValue, setCoreValue] = useState(10);
  const [score, setScore] = useState(0);
  const [nodes, setNodes] = useState<NodeState[]>(
    Array.from({ length: 6 }, (_, i) => ({ id: i, active: false, lastActive: 0, cooldown: 0 }))
  );
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [status, setStatus] = useState<'nominal' | 'diverging' | 'critical'>('nominal');
  const [rechargeProgress, setRechargeProgress] = useState(0);
  
  // Upgrades & Anomalies
  const [upgrades, setUpgrades] = useState<Upgrades>({
    rangeExtensor: 0,
    coolingOptimization: 0,
    coreEfficiency: 0
  });
  const [activeAnomaly, setActiveAnomaly] = useState<Anomaly | null>(null);
  const [glitchActive, setGlitchActive] = useState(false);

  // Derived Values
  const STABLE_MIN = STABLE_MIN_BASE;
  const STABLE_MAX = STABLE_MAX_BASE + (upgrades.rangeExtensor * 1);
  const RECHARGE_INTERVAL = RECHARGE_INTERVAL_BASE + (upgrades.coreEfficiency * 1000);
  const NODE_COOLDOWN = NODE_COOLDOWN_BASE - (upgrades.coolingOptimization * 300);

  // Tutorial State
  const [showTutorial, setShowTutorial] = useState(true);
  const [currentStep, setCurrentStep] = useState(0);
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Check if user already saw tutorial
    const hasSeenTutorial = localStorage.getItem('flux_core_tutorial_seen');
    if (hasSeenTutorial) {
      setShowTutorial(false);
    }
  }, []);

  const dismissTutorial = () => {
    setShowTutorial(false);
    localStorage.setItem('flux_core_tutorial_seen', 'true');
    addLog('Tutorial Dismissed. Manual protocols active.', 'success');
  };

  const nextStep = () => {
    if (currentStep < TUTORIAL_STEPS.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      dismissTutorial();
    }
  };

  const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    const newLog: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      message,
      type
    };
    setLogs(prev => [newLog, ...prev].slice(0, 8));
  }, []);

  // Core Value Handling
  useEffect(() => {
    if (coreValue < STABLE_MIN || coreValue > STABLE_MAX) {
      setStatus(coreValue === 0 || coreValue > 12 ? 'critical' : 'diverging');
    } else {
      setStatus('nominal');
    }
  }, [coreValue]);

  // Recharge Loop
  useEffect(() => {
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const progress = (elapsed % RECHARGE_INTERVAL) / RECHARGE_INTERVAL;
      setRechargeProgress(progress * 100);
      
      if (elapsed >= RECHARGE_INTERVAL) {
        // This is handled by a separate interval to keep progress smooth
      }
    }, 50);

    const rechargeInterval = setInterval(() => {
        setCoreValue(prev => {
            const newVal = prev + 1;
            addLog(`Core Recharge: +1 GW (Total: ${newVal} GW)`, 'info');
            return newVal;
        });
    }, RECHARGE_INTERVAL);

    return () => {
      clearInterval(interval);
      clearInterval(rechargeInterval);
    };
  }, [addLog]);

  // Scoring Engine
  useEffect(() => {
    const scoringTimer = setInterval(() => {
      if (coreValue >= STABLE_MIN && coreValue <= STABLE_MAX) {
        setScore(prev => prev + 10);
      }
    }, POINT_INTERVAL);

    return () => clearInterval(scoringTimer);
  }, [coreValue]);

  const handleNodeClick = (id: number) => {
    const node = nodes.find(n => n.id === id);
    if (!node || node.cooldown > 0) return;

    if (coreValue > 0) {
      setCoreValue(prev => Math.max(0, prev - 1));
      setNodes(prev => prev.map(n => n.id === id ? { ...n, lastActive: Date.now(), cooldown: 1 } : n));
      addLog(`Node ${id} Request: Core Energy -1 GW`, 'warning');
    } else {
      addLog('Critical Failure: Core Energy Depleted', 'error');
    }
  };

  const purchaseUpgrade = (key: keyof Upgrades) => {
    if (upgrades[key] >= 3) return;
    const cost = (upgrades[key] + 1) * 1500;
    
    if (score >= cost) {
      setScore(prev => prev - cost);
      setUpgrades(prev => ({ ...prev, [key]: prev[key] + 1 }));
      addLog(`Upgrade Purchased: ${key.replace(/([A-Z])/g, ' $1').toUpperCase()} Lvl ${upgrades[key] + 1}`, 'success');
    } else {
      addLog(`Insufficient Credits: Need ${cost} UC`, 'error');
    }
  };

  // Node Cooldown Loop
  useEffect(() => {
    const interval = setInterval(() => {
      setNodes(prev => prev.map(node => {
        if (node.cooldown > 0) {
          const elapsed = Date.now() - node.lastActive;
          const remaining = Math.max(0, 1 - (elapsed / NODE_COOLDOWN));
          return { ...node, cooldown: remaining };
        }
        return node;
      }));
    }, 50);
    return () => clearInterval(interval);
  }, [NODE_COOLDOWN]);

  // Anomaly Engine
  useEffect(() => {
    const anomalyTimer = setInterval(() => {
      if (Math.random() < ANOMALY_CHANCE && !activeAnomaly) {
        const types: Anomaly[] = [
          { id: '1', name: 'PACKET_STORM', message: 'Heavy Influx: +3 GW Load Detected', type: 'incoming', endTime: Date.now() + 5000 },
          { id: '2', name: 'THERMAL_SPIKE', message: 'Heat Warning: Node Efficiency -50%', type: 'critical', endTime: Date.now() + 8000 },
          { id: '3', name: 'LOGIC_GLITCH', message: 'Interface Degradation Detected', type: 'system', endTime: Date.now() + 6000 }
        ];
        const selected = types[Math.floor(Math.random() * types.length)];
        setActiveAnomaly(selected);
        addLog(`ALERT: ${selected.name} ACTIVE`, 'error');
        
        if (selected.name === 'PACKET_STORM') {
          setCoreValue(prev => prev + 3);
        }
        if (selected.name === 'LOGIC_GLITCH') {
          setGlitchActive(true);
          setTimeout(() => setGlitchActive(false), 6000);
        }
      }
    }, 15000);

    return () => clearInterval(anomalyTimer);
  }, [activeAnomaly, addLog]);

  // Clean up anomalies
  useEffect(() => {
    if (activeAnomaly) {
      const timer = setTimeout(() => {
        setActiveAnomaly(null);
        addLog(`Protocol Resolved: ${activeAnomaly.name}`, 'info');
      }, activeAnomaly.endTime - Date.now());
      return () => clearTimeout(timer);
    }
  }, [activeAnomaly, addLog]);

  return (
    <div className={`min-h-screen bg-[#0a0a0b] text-zinc-400 font-mono p-4 md:p-8 flex flex-col gap-6 select-none overflow-hidden transition-all duration-300 ${glitchActive ? 'skew-x-1 grayscale opacity-90' : ''}`}>
      {/* Tutorial Overlay */}
      <AnimatePresence>
        {showTutorial && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 pointer-events-none"
          >
            <div className="absolute inset-0 bg-black/60 pointer-events-auto" onClick={dismissTutorial} />
            
            <motion.div 
              key={currentStep}
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="relative z-10 w-full max-w-md bg-zinc-900 border border-emerald-500/50 p-6 shadow-2xl pointer-events-auto"
            >
              <div className="flex justify-between items-center mb-4">
                <span className="text-[10px] text-emerald-500 font-bold tracking-widest uppercase">
                  {TUTORIAL_STEPS[currentStep].title}
                </span>
                <span className="text-[10px] text-zinc-600 font-mono">
                  STEP_{currentStep + 1}/{TUTORIAL_STEPS.length}
                </span>
              </div>
              
              <p className="text-sm text-zinc-300 leading-relaxed font-sans mt-2">
                {TUTORIAL_STEPS[currentStep].content}
              </p>
              
              <div className="mt-8 flex justify-between items-center">
                <button 
                  onClick={dismissTutorial}
                  className="text-[10px] text-zinc-500 hover:text-zinc-100 uppercase tracking-tighter transition-colors"
                >
                  SKIP_PROCEDURE
                </button>
                <div className="flex gap-2">
                  {currentStep > 0 && (
                    <button 
                      onClick={() => setCurrentStep(prev => prev - 1)}
                      className="px-4 py-2 border border-zinc-800 text-[10px] text-zinc-400 hover:bg-zinc-800 uppercase"
                    >
                      BACK
                    </button>
                  )}
                  <button 
                    onClick={nextStep}
                    className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-zinc-100 uppercase shadow-[0_0_15px_rgba(16,185,129,0.3)] transition-all"
                  >
                    {currentStep === TUTORIAL_STEPS.length - 1 ? 'START_MISSION' : 'CONTINUE'}
                  </button>
                </div>
              </div>

              {/* Spotlight Effect helper */}
              <div className="absolute -top-1 -left-1 w-2 h-2 border-t border-l border-emerald-500" />
              <div className="absolute -top-1 -right-1 w-2 h-2 border-t border-r border-emerald-500" />
              <div className="absolute -bottom-1 -left-1 w-2 h-2 border-b border-l border-emerald-500" />
              <div className="absolute -bottom-1 -right-1 w-2 h-2 border-b border-r border-emerald-500" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-zinc-800 pb-6 relative z-10">
        <div>
          <h1 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-emerald-500" />
            FLUX_CORE_V2.4
          </h1>
          <p className="text-xs text-zinc-500 mt-1 uppercase tracking-widest">
            Cluster Stability Monitor // Sector {Math.floor(score / 500) + 1}
          </p>
        </div>
        
        <div className="flex gap-4 w-full md:w-auto">
          <div id="score-display" className={`px-4 py-2 bg-zinc-900 border rounded-sm flex flex-col gap-1 min-w-[140px] transition-colors ${TUTORIAL_STEPS[currentStep].targetId === 'score-display' && showTutorial ? 'border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.2)] bg-emerald-950/20' : 'border-zinc-800'}`}>
            <span className="text-[10px] text-zinc-500 uppercase">Uptime Credits</span>
            <span className="text-xl font-bold text-emerald-400 tabular-nums">
              {score.toLocaleString()}
            </span>
          </div>
          <div className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm flex flex-col gap-1 min-w-[140px]">
            <span className="text-[10px] text-zinc-500 uppercase">System Load</span>
            <span className={`text-xl font-bold tabular-nums ${status === 'nominal' ? 'text-emerald-400' : status === 'diverging' ? 'text-amber-400' : 'text-red-500'}`}>
              {coreValue} GW
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Grid */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 relative">
        
        {/* Left Panel: Metrics */}
        <div id="stability-metrics" className={`lg:col-span-3 flex flex-col gap-4 transition-all ${TUTORIAL_STEPS[currentStep].targetId === 'stability-metrics' && showTutorial ? 'scale-105 z-40 bg-zinc-900 ring-1 ring-emerald-500 shadow-[0_0_30px_rgba(16,185,129,0.2)] rounded-sm' : ''}`}>
          <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-sm">
            <h3 className="text-xs font-bold text-zinc-500 uppercase mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4" /> Stability Range
            </h3>
            <div className="flex justify-between text-xs mb-2">
              <span>CRITICAL_LOW</span>
              <span>NOMINAL</span>
              <span>CRITICAL_HIGH</span>
            </div>
            <div className="h-4 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800 relative">
              {/* Safe zone indicator */}
              <div 
                className="absolute h-full bg-emerald-500/20 border-x border-emerald-500/40" 
                style={{ left: `${(STABLE_MIN / 15) * 100}%`, width: `${((STABLE_MAX - STABLE_MIN) / 15) * 100}%` }}
              />
              <motion.div 
                className={`h-full ${status === 'nominal' ? 'bg-emerald-500' : status === 'diverging' ? 'bg-amber-400' : 'bg-red-500'}`}
                initial={false}
                animate={{ width: `${Math.min(coreValue / 15 * 100, 100)}%` }}
                transition={{ type: 'spring', stiffness: 100 }}
              />
            </div>
            <p className="text-[10px] mt-4 text-zinc-500 leading-relaxed italic">
              * Maintain load between {STABLE_MIN} and {STABLE_MAX} GW to generate uptime credits.
            </p>
          </div>

          <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-sm">
            <h3 className="text-xs font-bold text-zinc-500 uppercase mb-4 flex items-center gap-2">
              <RefreshCcw className="w-4 h-4" /> Next Recharge
            </h3>
            <div className="h-1.5 bg-zinc-950 rounded-full overflow-hidden">
               <div 
                className="h-full bg-emerald-500 transition-all duration-75"
                style={{ width: `${rechargeProgress}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[10px]">
              <span className="text-zinc-600">HEARTBEAT_SYNC</span>
              <span className="text-emerald-500 font-bold">{Math.ceil((100 - rechargeProgress) / 100 * (RECHARGE_INTERVAL/1000))}s</span>
            </div>
          </div>

          <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-sm">
            <h3 className="text-xs font-bold text-zinc-500 uppercase mb-4 flex items-center gap-2">
              <Database className="w-4 h-4" /> Hardware Upgrades
            </h3>
            <div className="space-y-3">
              {[
                { name: 'Range Extensor', key: 'rangeExtensor' as keyof Upgrades, desc: '+1 Max Stability' },
                { name: 'Coolant Flow', key: 'coolingOptimization' as keyof Upgrades, desc: '-0.3s Cooldown' },
                { name: 'Efficiency', key: 'coreEfficiency' as keyof Upgrades, desc: '+1s Cycle Time' }
              ].map(u => (
                <button
                  key={u.key}
                  disabled={upgrades[u.key] >= 3 || score < (upgrades[u.key] + 1) * 1500}
                  onClick={() => purchaseUpgrade(u.key)}
                  className="w-full text-left p-2 bg-zinc-950 border border-zinc-800 hover:border-emerald-500/50 group transition-all disabled:opacity-50"
                >
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-zinc-300 font-bold">{u.name}</span>
                    <span className="text-emerald-500">Lv {upgrades[u.key]}/3</span>
                  </div>
                  <p className="text-[9px] text-zinc-600 mb-2 uppercase">{u.desc}</p>
                  <div className="text-[9px] text-zinc-500 uppercase flex justify-between">
                    <span>{upgrades[u.key] >= 3 ? 'MAX' : `Cost: ${(upgrades[u.key] + 1) * 1500}`}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 bg-zinc-950 border border-zinc-900 rounded-sm p-4 overflow-hidden flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xs font-bold text-zinc-600 uppercase flex items-center gap-2">
                <Terminal className="w-4 h-4" /> System_Terminal
              </h3>
              {!showTutorial && (
                <button 
                  onClick={() => {
                    setCurrentStep(0);
                    setShowTutorial(true);
                    addLog('Relaunching Tutorial Protocols...', 'info');
                  }}
                  className="text-[9px] text-zinc-700 hover:text-emerald-500 transition-colors uppercase"
                >
                  [REPLAY_GUIDE]
                </button>
              )}
            </div>
            <div className="flex-1 space-y-2 font-mono text-[11px] overflow-hidden">
              <AnimatePresence initial={false}>
                {logs.map((log) => (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex gap-2"
                  >
                    <span className="text-zinc-700">[{log.timestamp}]</span>
                    <span className={
                      log.type === 'error' ? 'text-red-500' : 
                      log.type === 'warning' ? 'text-amber-500' : 
                      log.type === 'success' ? 'text-emerald-500' : 'text-zinc-400'
                    }>
                      {log.message}
                    </span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Center: Interactive Hub */}
        <div id="node-cluster" className={`lg:col-span-6 flex items-center justify-center relative p-12 transition-all ${TUTORIAL_STEPS[currentStep].targetId === 'node-cluster' && showTutorial ? 'scale-105 z-40 bg-zinc-900/40 rounded-full shadow-[0_0_40px_rgba(16,185,129,0.1)]' : ''}`}>
          {/* Background Grid */}
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle, #2d2d2d 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
          
          <div className="relative w-full max-w-[500px] aspect-square flex items-center justify-center">
            
            {/* Anomaly Indicator */}
            <AnimatePresence>
              {activeAnomaly && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute top-4 left-1/2 -translate-x-1/2 z-40 bg-red-950/20 border border-red-500 p-2 rounded-sm flex items-center gap-3 backdrop-blur-md"
                >
                  <AlertCircle className="w-4 h-4 text-red-500 animate-pulse" />
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-red-500 tracking-widest">{activeAnomaly.name}</span>
                    <span className="text-[9px] text-zinc-400 capitalize">{activeAnomaly.message}</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            
            {/* Core Hub */}
            <motion.div 
              id="core-hub"
              className={`relative z-20 w-48 h-48 hex-clip flex items-center justify-center text-5xl font-black shadow-2xl transition-all duration-300 ${
                TUTORIAL_STEPS[currentStep].targetId === 'core-hub' && showTutorial ? 'ring-4 ring-white ring-offset-4 ring-offset-zinc-900 scale-110' : ''
              } ${
                status === 'nominal' ? 'bg-emerald-600/20 text-emerald-400 border-2 border-emerald-500 shadow-emerald-500/20' : 
                status === 'diverging' ? 'bg-amber-600/20 text-amber-400 border-2 border-amber-500 shadow-amber-500/20' : 
                'bg-red-600/20 text-red-500 border-2 border-red-500 shadow-red-500/20'
              }`}
            >
              <div className="absolute inset-0 animate-pulse-glow bg-inherit z-[-1]" />
              {coreValue}
            </motion.div>

            {/* Hexagon Nodes */}
            {nodes.map((node, index) => {
              const angle = (index * 60) * (Math.PI / 180);
              const radius = 180;
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;

              return (
                <motion.div
                  key={node.id}
                  id={`node-${node.id}`}
                  className={`absolute z-30 w-24 h-24 hex-clip flex flex-col items-center justify-center cursor-pointer transition-all active:scale-95 group overflow-hidden ${
                    node.cooldown > 0 ? 'bg-zinc-950 text-zinc-800' : 'bg-zinc-900 text-zinc-500 border border-zinc-800 hover:border-emerald-500/50 hover:bg-zinc-800'
                  }`}
                  style={{ x, y }}
                  onClick={() => handleNodeClick(node.id)}
                  whileHover={node.cooldown > 0 ? {} : { scale: 1.05 }}
                  whileTap={node.cooldown > 0 ? {} : { scale: 0.9 }}
                >
                  {/* Cooldown Ring */}
                  {node.cooldown > 0 && (
                    <svg className="absolute inset-0 w-full h-full rotate-[-90deg] opacity-40">
                      <circle 
                        cx="48" cy="48" r="40" 
                        fill="none" stroke="#ef4444" strokeWidth="4"
                        strokeDasharray={2 * Math.PI * 40}
                        strokeDashoffset={(1 - node.cooldown) * (2 * Math.PI * 40)}
                      />
                    </svg>
                  )}
                  
                  <motion.div 
                    className="absolute inset-0 bg-emerald-400/10 opacity-0 group-hover:opacity-100 transition-opacity"
                  />
                  {index % 3 === 0 ? <Database className="w-5 h-5 mb-1" /> : 
                   index % 3 === 1 ? <HardDrive className="w-5 h-5 mb-1" /> : 
                   <ShieldAlert className="w-5 h-5 mb-1" />}
                  <span className="text-[10px] font-bold">NODE_{node.id}</span>
                </motion.div>
              );
            })}
            
            {/* Connection Lines (SVGs) */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20">
              <defs>
                <linearGradient id="line-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#0a0a0b" />
                </linearGradient>
              </defs>
              {nodes.map((node, index) => {
                const angle = (index * 60) * (Math.PI / 180);
                const radius = 180;
                const tx = 250 + Math.cos(angle) * radius;
                const ty = 250 + Math.sin(angle) * radius;
                return (
                  <line 
                    key={node.id}
                    x1="250" y1="250" 
                    x2={tx} y2={ty} 
                    stroke={node.cooldown > 0 ? "#ef4444" : "#3f3f46"} 
                    strokeWidth={node.cooldown > 0 ? "3" : "1"}
                    className="transition-all duration-300"
                  />
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Panel: Analysis */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <div className="bg-zinc-900/50 border border-zinc-800 p-4 rounded-sm flex-1">
             <h3 className="text-xs font-bold text-zinc-500 uppercase mb-6 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" /> Stability Protocol
            </h3>
            
            <div className="space-y-6">
              <div className="flex gap-3">
                <div className={`p-2 rounded-sm ${coreValue < STABLE_MIN ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                   <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold uppercase text-zinc-100">Low Load Threshold</h4>
                  <p className="text-[10px] text-zinc-500 mt-1 uppercase leading-tight">Below {STABLE_MIN} GW results in node starvation. Credits frozen.</p>
                </div>
              </div>

              <div className="flex gap-3">
                <div className={`p-2 rounded-sm ${coreValue > STABLE_MAX ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                   <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold uppercase text-zinc-100">Optimal Stability</h4>
                  <p className="text-[10px] text-zinc-500 mt-1 uppercase leading-tight">Stay within [{STABLE_MIN}-{STABLE_MAX}] to accumulate uptime tokens.</p>
                </div>
              </div>

              <div className="flex gap-3">
                <div className={`p-2 rounded-sm ${coreValue > 12 ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
                   <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold uppercase text-zinc-100">Overload Hazard</h4>
                  <p className="text-[10px] text-zinc-500 mt-1 uppercase leading-tight">Above 12 GW causes cluster divergence. Deploy nodes immediately.</p>
                </div>
              </div>
            </div>
            
            <div className="mt-8 pt-8 border-t border-zinc-800">
               <button 
                onClick={() => {
                  setScore(0);
                  setCoreValue(10);
                  addLog('SYSTEM_REBOOT Initiated...', 'success');
                }}
                className="w-full py-3 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-500 hover:text-emerald-500 transition-colors flex items-center justify-center gap-2"
              >
                <RefreshCcw className="w-3 h-3 text-red-500" /> EMERGENCY_REBOOT
              </button>
            </div>
          </div>
          
          <div className="bg-zinc-900/50 border border-zinc-800 p-3 rounded-sm text-[9px] text-zinc-600 uppercase tracking-tighter">
            Hardware: Quantum_Thread_v1 // Host: local.ais.build // Status: Secure
          </div>
        </div>
      </main>

      {/* Global Status Footer */}
      <footer className="h-6 flex items-center justify-between px-2 bg-zinc-950 border-t border-zinc-900 text-[10px]">
        <div className="flex gap-4 items-center">
          <span className="flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${status === 'nominal' ? 'bg-emerald-500' : 'bg-red-500'} animate-pulse`} />
            CORE_HEALTH: {status.toUpperCase()}
          </span>
          <span className="text-zinc-700">|</span>
          <span className="text-zinc-500">ENV: PROD_STABLE_01</span>
        </div>
        <div className="text-zinc-700">
          SECURE_ENCRYPTION: AES-256-X
        </div>
      </footer>
    </div>
  );
}
