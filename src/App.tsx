import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, Music2, Volume2, VolumeX, Trophy, Ghost, Zap, Gift } from 'lucide-react';
import { MUSIC_TRACKS } from './data/tracks';
import { useSnakeGame, SpeedLevel, MapType } from './hooks/useSnakeGame';
import { audioManager } from './utils/audio';

type Skin = 'neon' | 'cyberpunk' | 'matrix' | 'vaporwave' | 'gold' | 'diamond';

const SKIN_COLORS: Record<Skin, { head: string; body: string }> = {
  neon: { head: 'bg-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.8)]', body: 'bg-cyan-600 shadow-[0_0_5px_rgba(8,145,178,0.5)]' },
  cyberpunk: { head: 'bg-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.8)]', body: 'bg-rose-500 shadow-[0_0_5px_rgba(244,63,94,0.5)]' },
  matrix: { head: 'bg-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.8)]', body: 'bg-emerald-700 shadow-[0_0_5px_rgba(4,120,87,0.5)]' },
  vaporwave: { head: 'bg-fuchsia-400 shadow-[0_0_15px_rgba(232,121,249,0.8)]', body: 'bg-purple-600 shadow-[0_0_5px_rgba(147,51,234,0.5)]' },
  gold: { head: 'bg-yellow-300 shadow-[0_0_20px_rgba(253,224,71,0.9)]', body: 'bg-yellow-600 shadow-[0_0_10px_rgba(202,138,4,0.6)]' },
  diamond: { head: 'bg-blue-300 shadow-[0_0_20px_rgba(147,197,253,0.9)]', body: 'bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.6)]' }
};

const SPIN_REWARDS = [
  { label: 'Gold Skin', id: 'gold', type: 'skin' },
  { label: 'Chaos Map', id: 'chaos', type: 'map' },
  { label: 'Diamond Skin', id: 'diamond', type: 'skin' },
  { label: '100 pts Start', id: 'start100', type: 'perk' },
  { label: 'Gold Skin', id: 'gold', type: 'skin' },
  { label: 'Chaos Map', id: 'chaos', type: 'map' },
] as const;

const POWER_UP_CONFIG: Record<string, { icon: string; color: string }> = {
  speed_boost: { icon: '⚡', color: 'text-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.8)]' },
  slow_time: { icon: '⏱️', color: 'text-blue-400 drop-shadow-[0_0_10px_rgba(96,165,250,0.8)]' },
  wall_pass: { icon: '👻', color: 'text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)]' },
  shield: { icon: '🛡️', color: 'text-slate-400 drop-shadow-[0_0_10px_rgba(148,163,184,0.8)]' },
  shrink: { icon: '✂️', color: 'text-pink-400 drop-shadow-[0_0_10px_rgba(244,114,182,0.8)]' },
  double_points: { icon: '2️⃣', color: 'text-purple-400 drop-shadow-[0_0_10px_rgba(192,132,252,0.8)]' },
  reverse_controls: { icon: '🤪', color: 'text-orange-400 drop-shadow-[0_0_10px_rgba(251,146,60,0.8)]' },
  extra_life: { icon: '❤️', color: 'text-rose-400 drop-shadow-[0_0_10px_rgba(251,113,133,0.8)]' },
  food_rain: { icon: '🌧️', color: 'text-green-400 drop-shadow-[0_0_10px_rgba(74,222,128,0.8)]' },
};

export default function App() {
  const [speedLevel, setSpeedLevel] = useState<SpeedLevel>('normal');
  const [mapType, setMapType] = useState<MapType>('classic');
  const [snakeName, setSnakeName] = useState('Snake');
  const [skin, setSkin] = useState<Skin>('neon');

  const [foodEmoji, setFoodEmoji] = useState(() => localStorage.getItem('coilx-emoji') || '');
  const [goldUnlocked, setGoldUnlocked] = useState(() => localStorage.getItem('coilx-gold') === 'true');
  const [diamondUnlocked, setDiamondUnlocked] = useState(() => localStorage.getItem('coilx-diamond') === 'true');
  const [chaosUnlocked, setChaosUnlocked] = useState(() => localStorage.getItem('coilx-chaos') === 'true');
  const [startPerk, setStartPerk] = useState(() => localStorage.getItem('coilx-perk') === 'true');
  const [lastSpin, setLastSpin] = useState(() => localStorage.getItem('coilx-spin') || '');

  const { 
    snake, foods, powerUp, activeEffects, shieldActive, extraLives, score, highScore, gameOver, isStarted, 
    resetGame, returnToMenu, GRID_SIZE, traps, movingWallsRef, portals, icePatches, currentSpeed
  } = useSnakeGame(speedLevel, mapType, startPerk ? 100 : 0);
  
  // Daily Spin State
  const [spinModalOpen, setSpinModalOpen] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<string | null>(null);
  const [spinRotation, setSpinRotation] = useState(0);

  // Music Player State
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [sfxVolume, setSfxVolume] = useState(0.5);
  const [musicVolume, setMusicVolume] = useState(0.3);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    audioManager.sfxVolume = sfxVolume;
    audioManager.musicVolume = musicVolume;
    audioManager.muted = isMuted;

    if (audioRef.current && !isMuted && isPlaying) {
      audioRef.current.volume = musicVolume;
    } else if (audioRef.current && isMuted) {
      audioRef.current.volume = 0;
    }
  }, [sfxVolume, musicVolume, isMuted, isPlaying]);

  const playClick = useCallback(() => {
    audioManager.playClick();
  }, []);

  const canSpin = new Date().toDateString() !== lastSpin;

  const performSpin = () => {
    if (isSpinning || !canSpin) return;
    playClick();
    setIsSpinning(true);
    setSpinResult(null);
    const stopIdx = Math.floor(Math.random() * SPIN_REWARDS.length);
    const extraSpins = 5;
    const currentBase = Math.ceil(spinRotation / 360) * 360;
    const targetAngle = currentBase + 360 * extraSpins + (360 - (stopIdx * 60 + 30));
    
    setSpinRotation(targetAngle);

    setTimeout(() => {
       setIsSpinning(false);
       const reward = SPIN_REWARDS[stopIdx];
       setSpinResult(reward.label);
       setLastSpin(new Date().toDateString());
       localStorage.setItem('coilx-spin', new Date().toDateString());

       if (reward.id === 'gold') { setGoldUnlocked(true); localStorage.setItem('coilx-gold', 'true'); }
       if (reward.id === 'diamond') { setDiamondUnlocked(true); localStorage.setItem('coilx-diamond', 'true'); }
       if (reward.id === 'chaos') { setChaosUnlocked(true); localStorage.setItem('coilx-chaos', 'true'); }
       if (reward.id === 'start100') { setStartPerk(true); localStorage.setItem('coilx-perk', 'true'); }
    }, 3000);
  };

  useEffect(() => {
    localStorage.setItem('coilx-emoji', foodEmoji);
  }, [foodEmoji]);

  const currentTrack = MUSIC_TRACKS[currentTrackIndex];

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.volume = 0;
        audioRef.current.play().then(() => {
          let v = 0;
          const target = isMuted ? 0 : musicVolume;
          const t = setInterval(() => {
            v = Math.min(target, v + 0.05);
            if (audioRef.current) audioRef.current.volume = v;
            if (v >= target) clearInterval(t);
          }, 50);
        }).catch((err) => {
          console.warn('Audio playback failed:', err);
          setIsPlaying(false);
        });
      } else {
        let v = audioRef.current.volume;
        const t = setInterval(() => {
          v = Math.max(0, v - 0.05);
          if (audioRef.current) audioRef.current.volume = v;
          if (v <= 0) {
            clearInterval(t);
            if (audioRef.current) {
              audioRef.current.pause();
            }
          }
        }, 50);
      }
    }
  }, [isPlaying, currentTrackIndex]);

  const togglePlay = () => {
    playClick();
    setIsPlaying(!isPlaying);
  };

  const playNext = () => {
    playClick();
    setCurrentTrackIndex((prev) => (prev + 1) % MUSIC_TRACKS.length);
    setIsPlaying(true);
  };

  const playPrev = () => {
    playClick();
    setCurrentTrackIndex((prev) => (prev - 1 + MUSIC_TRACKS.length) % MUSIC_TRACKS.length);
    setIsPlaying(true);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-cyan-50 font-mono flex flex-col items-center p-4 lg:p-8">
      {/* Background glow effects */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-fuchsia-600/20 rounded-full blur-[128px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-600/20 rounded-full blur-[128px]" />
      </div>

      <header className="w-full max-w-4xl flex justify-between items-center mb-6 relative z-10">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <Ghost className="w-8 h-8 text-fuchsia-400 drop-shadow-[0_0_8px_rgba(232,121,249,0.8)]" />
            <h1 className="text-3xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-fuchsia-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]">
              CoilX
            </h1>
          </div>
          <div className="text-sm font-medium text-cyan-300 opacity-80 pl-[2.75rem]">
            Player: {snakeName || 'Anonymous'}
          </div>
        </div>
        
        <div className="flex items-center gap-4 flex-wrap justify-end">
          {!isStarted && !gameOver && (
            <button 
              onClick={() => { playClick(); setSpinModalOpen(true); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border shadow-sm transition-all text-xs font-bold uppercase ${canSpin ? 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white border-fuchsia-400 shadow-[0_0_10px_rgba(217,70,239,0.5)] animate-bounce' : 'bg-slate-800 text-slate-500 border-slate-700'}`}
            >
              <Gift className="w-4 h-4" />
              <span>Daily Spin</span>
            </button>
          )}
          {activeEffects.includes('double_points') && (
            <div className="flex items-center gap-2 bg-purple-500/20 px-3 py-1.5 rounded-lg border border-purple-500/50 shadow-[0_0_15px_rgba(168,85,247,0.4)] animate-pulse">
              <Zap className="w-4 h-4 text-purple-400" />
              <span className="text-sm font-bold text-purple-400 uppercase tracking-wider">2x Points!</span>
            </div>
          )}
          {shieldActive && (
            <div className="flex items-center gap-2 bg-slate-500/20 px-3 py-1.5 rounded-lg border border-slate-500/50 shadow-[0_0_15px_rgba(100,116,139,0.4)]">
              <span className="text-sm">🛡️</span>
              <span className="text-sm font-bold text-slate-300 uppercase tracking-wider hidden sm:inline">Shield</span>
            </div>
          )}
          {extraLives > 0 && (
            <div className="flex items-center gap-2 bg-rose-500/20 px-3 py-1.5 rounded-lg border border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.4)]">
              <span className="text-sm text-rose-400 font-bold">{'❤️'.repeat(extraLives)}</span>
            </div>
          )}
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">Score</span>
            <div className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.2)] min-w-[4rem] justify-center">
              <span className="text-lg font-bold text-cyan-50">{score}</span>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-yellow-500/80 uppercase tracking-wider font-bold mb-1">Best</span>
            <div className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-yellow-500/30 shadow-[0_0_15px_rgba(234,179,8,0.2)] min-w-[5rem] justify-center">
              <Trophy className="w-4 h-4 text-yellow-400 drop-shadow-[0_0_5px_rgba(250,204,21,0.8)]" />
              <span className="text-lg font-bold text-yellow-400">{highScore}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Game Area */}
      <main className="flex-1 w-full max-w-4xl flex flex-col items-center justify-center relative z-10 min-h-[500px]">
        <div 
          className="relative bg-slate-900/50 backdrop-blur-sm border-2 border-fuchsia-500/50 rounded-xl overflow-hidden shadow-[0_0_30px_rgba(217,70,239,0.15),inset_0_0_20px_rgba(217,70,239,0.1)] w-full max-w-[500px] aspect-square"
        >
          {/* Grid lines (optional visual flair) */}
          <div className={`absolute inset-0 pattern-grid opacity-20 pointer-events-none transition-colors duration-1000 ${mapType === 'chaos' ? 'animate-pulse' : ''}`} 
               style={{ backgroundImage: `linear-gradient(to right, rgba(34,211,238,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(34,211,238,0.2) 1px, transparent 1px)`, backgroundSize: '5% 5%' }} />

          {/* Render Ice Patches */}
          {icePatches.map((ice, i) => (
             <div 
               key={`ice-${i}`}
               className="absolute bg-sky-200/20 backdrop-blur-md shadow-[0_0_10px_rgba(186,230,253,0.5)] border border-sky-300/30"
               style={{ 
                  width: `${100 / GRID_SIZE}%`, 
                  height: `${100 / GRID_SIZE}%`, 
                  left: `${(ice.x / GRID_SIZE) * 100}%`, 
                  top: `${(ice.y / GRID_SIZE) * 100}%` 
                }} 
             />
          ))}

          {/* Render Traps */}
          {traps.map((trap, i) => (
             <div 
               key={`trap-${i}`}
               className="absolute flex justify-center items-center"
               style={{ 
                  width: `${100 / GRID_SIZE}%`, 
                  height: `${100 / GRID_SIZE}%`, 
                  left: `${(trap.x / GRID_SIZE) * 100}%`, 
                  top: `${(trap.y / GRID_SIZE) * 100}%` 
                }} 
             >
               <div className="w-[80%] h-[80%] bg-red-600 rounded-sm shadow-[0_0_15px_rgba(220,38,38,0.8)] flex justify-center items-center">
                 <div className="w-1/2 h-1/2 rounded-full bg-red-950 animate-ping"></div>
               </div>
             </div>
          ))}

          {/* Render Moving Walls */}
          {movingWallsRef.current.map((mw, i) => (
             <div 
               key={`mw-${i}`}
               className="absolute bg-fuchsia-800 border-2 border-fuchsia-400 shadow-[0_0_15px_rgba(217,70,239,0.7)]"
               style={{ 
                  width: `${100 / GRID_SIZE}%`, 
                  height: `${100 / GRID_SIZE}%`, 
                  left: `${(mw.p.x / GRID_SIZE) * 100}%`, 
                  top: `${(mw.p.y / GRID_SIZE) * 100}%`,
                  transition: `all ${currentSpeed}ms linear`
                }} 
             />
          ))}

          {/* Render Portals */}
          {portals && (
            <>
              <div 
               className="absolute rounded-full border-4 border-indigo-500 shadow-[0_0_20px_rgba(99,102,241,1),inset_0_0_10px_rgba(67,56,202,0.8)] animate-spin"
               style={{ 
                  width: `${100 / GRID_SIZE}%`, 
                  height: `${100 / GRID_SIZE}%`, 
                  left: `${(portals[0].x / GRID_SIZE) * 100}%`, 
                  top: `${(portals[0].y / GRID_SIZE) * 100}%`,
                  animationDuration: '3s'
                }} 
             />
             <div 
               className="absolute rounded-full border-4 border-indigo-500 shadow-[0_0_20px_rgba(99,102,241,1),inset_0_0_10px_rgba(67,56,202,0.8)] animate-spin"
               style={{ 
                  width: `${100 / GRID_SIZE}%`, 
                  height: `${100 / GRID_SIZE}%`, 
                  left: `${(portals[1].x / GRID_SIZE) * 100}%`, 
                  top: `${(portals[1].y / GRID_SIZE) * 100}%`,
                  animationDuration: '3s',
                  animationDirection: 'reverse'
                }} 
             />
            </>
          )}

          {!isStarted && !gameOver && (
            <div className="absolute inset-0 flex flex-col bg-slate-950/90 backdrop-blur-md z-20 overflow-y-auto custom-scrollbar">
              <div className="m-auto flex flex-col items-center p-4 py-8 md:p-6 text-center w-full">
                <h2 className="text-3xl md:text-4xl font-bold text-fuchsia-400 mb-6 drop-shadow-[0_0_10px_rgba(232,121,249,0.8)] animate-pulse shrink-0">READY?</h2>
              
              <div className="w-full max-w-sm flex flex-col gap-4 mb-6">
                <div className="flex gap-4">
                  <div className="flex flex-col gap-2 flex-1">
                    <label className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider text-left">Snake Name</label>
                    <input 
                      type="text" 
                      value={snakeName}
                      onChange={(e) => setSnakeName(e.target.value)}
                      className="bg-slate-900/80 border border-cyan-500/50 rounded-lg px-4 py-2 text-sm text-cyan-50 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)]"
                      placeholder="Enter name..."
                      maxLength={15}
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                  </div>
                  <div className="flex flex-col gap-2 w-20 shrink-0">
                    <label className="text-[10px] text-orange-400 font-bold uppercase tracking-wider text-left truncate">Food</label>
                    <select
                      value={foodEmoji}
                      onChange={(e) => { playClick(); setFoodEmoji(e.target.value); }}
                      className="bg-slate-900/80 border border-orange-500/50 rounded-lg px-2 py-2 text-sm text-center text-cyan-50 focus:outline-none focus:border-orange-400 focus:ring-1 focus:ring-orange-400 appearance-none cursor-pointer"
                    >
                      <option value="">Glow</option>
                      <option value="🍎">🍎</option>
                      <option value="🍕">🍕</option>
                      <option value="🍔">🍔</option>
                      <option value="🌮">🌮</option>
                      <option value="🍣">🍣</option>
                      <option value="🍩">🍩</option>
                      <option value="🎂">🎂</option>
                      <option value="🍉">🍉</option>
                      <option value="🍇">🍇</option>
                      <option value="🍓">🍓</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                   <div className="flex flex-col gap-2">
                     <label className="text-[10px] text-fuchsia-400 font-bold uppercase tracking-wider text-left">Speed</label>
                     <div className="flex flex-col gap-1">
                       {(['slow', 'normal', 'fast', 'increasing'] as const).map(s => (
                         <button
                           key={s}
                           onClick={() => { playClick(); setSpeedLevel(s); }}
                           className={`w-full py-1.5 rounded border text-xs font-bold uppercase transition-all ${
                             speedLevel === s 
                               ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-300 shadow-[0_0_10px_rgba(232,121,249,0.3)]' 
                               : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-fuchsia-500/50 hover:text-fuchsia-200'
                           }`}
                         >
                           {s}
                         </button>
                       ))}
                     </div>
                   </div>
                   
                   <div className="flex flex-col gap-2">
                       <label className="text-[10px] text-yellow-400 font-bold uppercase tracking-wider text-left">Map</label>
                       <div className="flex flex-col gap-1 max-h-32 overflow-y-auto pr-1 custom-scrollbar">
                         {(['classic', 'portals', 'traps', 'ice', 'chaos'] as const).map((m: MapType) => {
                           const isLocked = m === 'chaos' && !chaosUnlocked;
                           return (
                             <button
                               key={m}
                               disabled={isLocked}
                               onClick={() => { playClick(); setMapType(m); }}
                               className={`w-full py-1.5 rounded border text-[10px] font-bold uppercase transition-all ${
                                 mapType === m 
                                   ? 'bg-yellow-500/20 border-yellow-400 text-yellow-300 shadow-[0_0_10px_rgba(250,204,21,0.3)]' 
                                   : isLocked ? 'bg-slate-900 border-slate-800 text-slate-600 opacity-50 cursor-not-allowed'
                                   : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-yellow-500/50 hover:text-yellow-200'
                               }`}
                             >
                               {m} {isLocked && '🔒'}
                             </button>
                           )
                         })}
                       </div>
                   </div>
                </div>

                <div className="flex flex-col gap-2">
                   <label className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider text-left">Skin</label>
                   <div className="flex gap-2 flex-wrap">
                       {(['neon', 'cyberpunk', 'matrix', 'vaporwave', 'gold', 'diamond'] as const).map(s => {
                         const isLocked = (s === 'gold' && !goldUnlocked) || (s === 'diamond' && !diamondUnlocked);
                         return (
                           <button
                             key={s}
                             disabled={isLocked}
                             onClick={() => { playClick(); setSkin(s); }}
                             className={`flex-1 min-w-[4rem] py-1.5 rounded border text-[10px] font-bold uppercase transition-all ${
                               skin === s 
                                 ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.3)]' 
                                 : isLocked ? 'bg-slate-900 border-slate-800 text-slate-600 opacity-50 cursor-not-allowed'
                                 : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-emerald-500/50 hover:text-emerald-200'
                             }`}
                           >
                             {s} {isLocked && '🔒'}
                           </button>
                         )
                       })}
                   </div>
                </div>
              </div>

              <div className="shrink-0 mb-4">
                 <button 
                   onClick={() => { playClick(); resetGame(); }}
                   className="px-8 py-3 bg-fuchsia-600 hover:bg-fuchsia-500 text-white rounded-lg font-bold tracking-widest transition-all shadow-[0_0_15px_rgba(217,70,239,0.5)] hover:shadow-[0_0_25px_rgba(217,70,239,0.8)] active:scale-95 border border-fuchsia-400"
                 >
                   START GAME
                 </button>
              </div>
              <p className="text-cyan-400 mb-1 text-xs shrink-0">Or press <kbd className="px-2 py-0.5 bg-slate-800 rounded border border-cyan-500/50 mx-1 inline-block">SPACE</kbd></p>
              <p className="text-slate-400 text-[10px] shrink-0 pb-2">Use arrow keys or WASD to move</p>
              </div>
            </div>
          )}

          {gameOver && (
            <div className="absolute inset-0 flex flex-col bg-slate-950/90 backdrop-blur-md z-20 overflow-y-auto custom-scrollbar">
              <div className="m-auto flex flex-col items-center p-6 text-center w-full">
                <h2 className="text-4xl font-black text-rose-500 mb-2 drop-shadow-[0_0_15px_rgba(244,63,94,0.8)]">GAME OVER</h2>
              <p className="text-xl text-cyan-50 mb-1">{snakeName || 'Anonymous'} crashed!</p>
              <p className="text-lg text-slate-300 mb-8">Score: <span className="text-yellow-400 font-bold">{score}</span></p>
              
              <div className="flex flex-col gap-3 w-full max-w-xs">
                <button 
                  onClick={() => { playClick(); resetGame(); }}
                  className="w-full py-3 bg-fuchsia-600 hover:bg-fuchsia-500 text-white rounded-lg font-bold tracking-widest transition-all shadow-[0_0_15px_rgba(217,70,239,0.5)] hover:shadow-[0_0_25px_rgba(217,70,239,0.8)] active:scale-95"
                >
                  PLAY AGAIN
                </button>
                <button 
                  onClick={() => { playClick(); returnToMenu(); }}
                  className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-cyan-400 rounded-lg font-bold tracking-widest transition-all border border-cyan-500/30 hover:border-cyan-400/60"
                >
                  SETTINGS
                </button>
              </div>
              </div>
            </div>
          )}

          {/* Snake, Food, PowerUps Render */}
          {isStarted && (
            <>
              {/* PowerUp */}
              {powerUp && (
                 <div className={`absolute flex justify-center items-center text-lg ${POWER_UP_CONFIG[powerUp.type]?.color || ''} animate-bounce`}
                   style={{ 
                    width: `${100 / GRID_SIZE}%`, 
                    height: `${100 / GRID_SIZE}%`, 
                    left: `${(powerUp.x / GRID_SIZE) * 100}%`, 
                    top: `${(powerUp.y / GRID_SIZE) * 100}%`,
                    zIndex: 25
                  }}>
                    {POWER_UP_CONFIG[powerUp.type]?.icon || '✨'}
                 </div>
              )}
              {/* Foods */}
              {foods.map((food, i) => (
                <div 
                  key={`food-${food.x}-${food.y}-${i}`}
                  className={`absolute ${foodEmoji ? 'flex items-center justify-center text-lg z-20' : 'bg-yellow-400 rounded-full shadow-[0_0_15px_rgba(250,204,21,0.9)] animate-pulse z-20'}`}
                  style={{ 
                    width: `${100 / GRID_SIZE}%`, 
                    height: `${100 / GRID_SIZE}%`, 
                    left: `${(food.x / GRID_SIZE) * 100}%`, 
                    top: `${(food.y / GRID_SIZE) * 100}%` 
                  }} 
                >
                    {foodEmoji || ''}
                </div>
              ))}
              {/* Snake */}
              {snake.map((segment, i) => {
                const isHead = i === 0;
                return (
                  <div
                    key={`${segment.x}-${segment.y}-${i}`}
                    className={`absolute rounded-sm ${
                      isHead ? `${SKIN_COLORS[skin].head} z-30` : `${SKIN_COLORS[skin].body}`
                    } ${activeEffects.includes('wall_pass') ? 'opacity-50' : 'opacity-90'}`}
                    style={{
                      width: `${100 / GRID_SIZE}%`, 
                      height: `${100 / GRID_SIZE}%`, 
                      left: `${(segment.x / GRID_SIZE) * 100}%`, 
                      top: `${(segment.y / GRID_SIZE) * 100}%`,
                      transform: isHead ? 'scale(1.1)' : 'scale(0.9)',
                      transition: `all ${currentSpeed}ms linear`
                    }}
                  />
                );
              })}
            </>
          )}
        </div>
      </main>

      {/* Spin Modal */}
      {spinModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-fuchsia-500/30 rounded-2xl shadow-[0_0_30px_rgba(217,70,239,0.2)] w-full max-w-md p-6 flex flex-col items-center relative">
            <button 
              onClick={() => { if (!isSpinning) { playClick(); setSpinModalOpen(false); } }}
              className="absolute top-4 right-4 text-slate-400 hover:text-white font-bold"
            >
               ✕
            </button>
            <h2 className="text-2xl font-black text-fuchsia-400 mb-6 tracking-widest text-center">DAILY SPIN</h2>
            
            <div className="relative w-64 h-64 mb-8">
              <div className="absolute top-0 left-1/2 -ml-3 -mt-2 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-white z-10 drop-shadow-md"></div>
              <div 
                className="w-full h-full rounded-full border-4 border-slate-700 relative shadow-[0_0_20px_rgba(0,0,0,0.5)] overflow-hidden"
                style={{ 
                   background: 'conic-gradient(#1e293b 0deg 60deg, #334155 60deg 120deg, #1e293b 120deg 180deg, #334155 180deg 240deg, #1e293b 240deg 300deg, #334155 300deg 360deg)',
                   transform: `rotate(${spinRotation}deg)`, 
                   transition: isSpinning ? 'transform 3s cubic-bezier(0.1, 0.7, 0.1, 1)' : 'none' 
                }}
              >
                {SPIN_REWARDS.map((r, i) => {
                  const rotation = i * 60 + 30;
                  return (
                    <div 
                      key={i}
                      className="absolute top-0 left-1/2 -ml-16 w-32 h-1/2 origin-bottom text-center z-10"
                      style={{ transform: `rotate(${rotation}deg)` }}
                    >
                       <span className="text-[10px] uppercase font-bold text-cyan-300 block mt-4 leading-tight">{r.label}</span>
                    </div>
                  );
                })}
              </div>
              <div className="absolute top-1/2 left-1/2 -ml-3 -mt-3 w-6 h-6 bg-slate-900 rounded-full border-2 border-slate-700 z-20 shadow-[0_0_10px_rgba(0,0,0,0.8)]"></div>
            </div>

            {spinResult && (
               <div className="mb-6 animate-bounce text-center">
                 <p className="text-sm text-cyan-400 uppercase tracking-wider font-bold mb-1">You won:</p>
                 <p className="text-xl font-black text-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.5)]">{spinResult}</p>
               </div>
            )}

            <button
               onClick={performSpin}
               disabled={!canSpin || isSpinning}
               className={`w-full py-3 rounded-lg font-bold tracking-widest uppercase transition-all ${
                 canSpin && !isSpinning
                   ? 'bg-gradient-to-r from-fuchsia-600 to-cyan-600 hover:from-fuchsia-500 hover:to-cyan-500 text-white shadow-[0_0_15px_rgba(34,211,238,0.4)] hover:shadow-[0_0_25px_rgba(34,211,238,0.6)]' 
                   : 'bg-slate-800 text-slate-500 cursor-not-allowed'
               }`}
            >
               {isSpinning ? 'SPINNING...' : canSpin ? 'SPIN NOW' : 'COME BACK TOMORROW'}
            </button>
          </div>
        </div>
      )}

      {/* Music Player */}
      <footer className="w-full max-w-4xl mt-6 bg-slate-900/60 backdrop-blur-md border border-cyan-500/30 rounded-2xl p-4 md:p-6 shadow-[0_0_20px_rgba(6,182,212,0.1)] relative z-10">
        <audio 
          ref={audioRef} 
          src={currentTrack.url} 
          onEnded={playNext}
        />
        
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Track Info */}
          <div className="flex items-center gap-4 w-full md:w-1/3">
            <div className="shrink-0 w-12 h-12 rounded-lg bg-gradient-to-br from-fuchsia-500 to-cyan-500 flex items-center justify-center shadow-[0_0_10px_rgba(217,70,239,0.4)]">
              {isPlaying ? (
                <div className="flex items-end gap-1 h-6">
                  <div className="w-1 bg-white rounded-t animate-[bounce_0.8s_infinite] h-4"></div>
                  <div className="w-1 bg-white rounded-t animate-[bounce_0.5s_infinite_0.1s] h-6"></div>
                  <div className="w-1 bg-white rounded-t animate-[bounce_0.6s_infinite_0.2s] h-3"></div>
                </div>
              ) : (
                <Music2 className="text-white w-6 h-6" />
              )}
            </div>
            <div className="overflow-hidden min-w-0 flex flex-col items-start gap-1">
               <select 
                 value={currentTrackIndex} 
                 onChange={(e) => { playClick(); setCurrentTrackIndex(Number(e.target.value)); setIsPlaying(true); }}
                 className="bg-transparent font-bold text-cyan-50 truncate appearance-none cursor-pointer hover:text-cyan-300 focus:outline-none border-b border-dashed border-cyan-500/50 pb-0.5 max-w-full"
               >
                 {MUSIC_TRACKS.map((t, idx) => (
                   <option key={t.id} value={idx} className="bg-slate-900 text-cyan-50">
                     {t.title}
                   </option>
                 ))}
               </select>
               <p className="text-xs text-cyan-400/70 truncate">{currentTrack.artist}</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-4 w-full md:w-1/3">
            <button 
              onClick={playPrev}
              className="p-2 text-slate-400 hover:text-cyan-400 transition-colors"
            >
              <SkipBack className="w-6 h-6" />
            </button>
            
            <button 
              onClick={togglePlay}
              className="w-14 h-14 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center shadow-[0_0_15px_rgba(34,211,238,0.5)] hover:shadow-[0_0_25px_rgba(34,211,238,0.7)] transition-all active:scale-95"
            >
              {isPlaying ? <Pause className="w-7 h-7" fill="currentColor" /> : <Play className="w-7 h-7 ml-1" fill="currentColor" />}
            </button>

            <button 
              onClick={playNext}
              className="p-2 text-slate-400 hover:text-cyan-400 transition-colors"
            >
              <SkipForward className="w-6 h-6" />
            </button>
          </div>

          {/* Extra volume indicator (visual only) */}
          <div className="hidden md:flex items-center justify-end w-1/3 gap-3">
             <button onClick={() => { playClick(); setIsMuted(!isMuted); }} className="text-slate-400 hover:text-cyan-400 transition-colors">
               {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
             </button>
             <div className="flex flex-col gap-1 w-24">
               <div className="flex items-center justify-between">
                 <label className="text-[8px] uppercase text-cyan-400 font-bold mb-0">Music</label>
                 <input type="range" min="0" max="1" step="0.05" value={musicVolume} onChange={e => { setMusicVolume(Number(e.target.value)); }} className="w-16 h-1 accent-cyan-400 cursor-pointer" />
               </div>
               <div className="flex items-center justify-between">
                 <label className="text-[8px] uppercase text-fuchsia-400 font-bold mb-0">SFX</label>
                 <input type="range" min="0" max="1" step="0.05" value={sfxVolume} onChange={e => { setSfxVolume(Number(e.target.value)); audioManager.playClick(); }} className="w-16 h-1 accent-fuchsia-400 cursor-pointer" />
               </div>
             </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
