import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { audioManager } from '../utils/audio';

export type SpeedLevel = 'slow' | 'normal' | 'fast' | 'increasing';
export type MapType = 'classic' | 'portals' | 'traps' | 'ice' | 'chaos';

export type Point = { x: number; y: number };

export type PowerUpType = 'speed_boost' | 'slow_time' | 'wall_pass' | 'shield' | 'shrink' | 'double_points' | 'reverse_controls' | 'extra_life' | 'food_rain';
export type GamePowerUp = Point & { type: PowerUpType };

export function useSnakeGame(speedLevel: SpeedLevel = 'normal', mapType: MapType = 'classic', startScore: number = 0) {
  const GRID_SIZE = 20;

  // Derived map layout (pure data based on MapType)
  const { traps, portals, icePatches } = useMemo(() => {
    let t: Point[] = [];
    let p: [Point, Point] | null = null;
    let ice: Point[] = [];

    if (mapType === 'traps' || mapType === 'chaos') {
      t = [
        {x: 4, y: 4}, {x: 15, y: 4}, {x: 4, y: 15}, {x: 15, y: 15},
        {x: 9, y: 9}, {x: 10, y: 9}, {x: 9, y: 10}, {x: 10, y: 10}
      ];
    }

    if (mapType === 'portals' || mapType === 'chaos') {
      p = [{x: 2, y: 5}, {x: 17, y: 14}];
    }

    if (mapType === 'ice' || mapType === 'chaos') {
      for (let i = 6; i <= 13; i++) {
        ice.push({x: i, y: 6});
        ice.push({x: i, y: 13});
      }
      for (let j = 7; j <= 12; j++) {
        ice.push({x: 6, y: j});
        ice.push({x: 13, y: j});
      }
    }
    return { traps: t, portals: p, icePatches: ice };
  }, [mapType]);

  const [snake, setSnake] = useState<Point[]>([{ x: 10, y: 10 }]);
  const directionRef = useRef<Point>({ x: 0, y: -1 });
  const pendingDirectionRef = useRef<Point>({ x: 0, y: -1 });

  const [foods, setFoods] = useState<Point[]>([{ x: 5, y: 5 }]);
  const [powerUp, setPowerUp] = useState<GamePowerUp | null>(null);
  const [activeEffects, setActiveEffects] = useState<PowerUpType[]>([]);
  const [shieldActive, setShieldActive] = useState(false);
  const [extraLives, setExtraLives] = useState(0);

  const effectTimersRef = useRef<Record<string, NodeJS.Timeout>>({});

  const movingWallsRef = useRef<{p: Point, d: Point}[]>([]);

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    return parseInt(localStorage.getItem('coilx-highscore') || '0', 10);
  });
  const [gameOver, setGameOver] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const lastMilestoneRef = useRef(0);

  useEffect(() => {
    if (score === 0 || !isStarted) {
      lastMilestoneRef.current = Math.floor(score / 50);
      return;
    }
    const currentMilestone = Math.floor(score / 50);
    if (currentMilestone > lastMilestoneRef.current) {
      lastMilestoneRef.current = currentMilestone;
      audioManager.playMilestone();
    }
  }, [score, isStarted]);

  const currentSpeed = useMemo(() => {
    let base = 0;
    if (speedLevel === 'increasing') {
      base = Math.max(30, 180 - Math.floor(score / 40) * 10);
    } else {
      const baseSpeeds = { slow: 220, normal: 150, fast: 90 };
      base = Math.max(40, baseSpeeds[speedLevel] - Math.floor(score / 50) * 10);
    }
    if (activeEffects.includes('speed_boost')) base = base * 0.5;
    if (activeEffects.includes('slow_time')) base = base * 1.5;
    return Math.max(20, base);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score, speedLevel, JSON.stringify(activeEffects)]);

  // Effect to spawn map data into movingWalls for rendering when game IS NOT initially playing
  useEffect(() => {
    if (!isStarted) {
      let mw: {p: Point, d: Point}[] = [];
      if (mapType === 'traps' || mapType === 'chaos') {
        mw = [
          { p: {x: 2, y: 7}, d: {x: 1, y: 0} },
          { p: {x: 17, y: 12}, d: {x: -1, y: 0} }
        ];
      }
      movingWallsRef.current = mw;
    }
  }, [mapType, isStarted]);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('coilx-highscore', score.toString());
    }
  }, [score, highScore]);

  const activateEffect = useCallback((type: PowerUpType, duration: number) => {
    setActiveEffects(prev => {
       if (!prev.includes(type)) return [...prev, type];
       return prev;
    });
    
    if (effectTimersRef.current[type]) clearTimeout(effectTimersRef.current[type]);
    
    effectTimersRef.current[type] = setTimeout(() => {
       setActiveEffects(prev => prev.filter(t => t !== type));
    }, duration);
  }, []);

  const returnToMenu = useCallback(() => {
    setGameOver(false);
    setIsStarted(false);
    Object.values(effectTimersRef.current).forEach(clearTimeout);
    effectTimersRef.current = {};
  }, []);

  const spawnEntity = useCallback((
    currentSnake: Point[],
    ignorePoints: Point[] = [],
    currentTraps: Point[] = [],
    currentPortals: [Point, Point] | null = null,
    currentMW: {p: Point, d: Point}[] = []
  ) => {
    let newPos;
    while (true) {
      newPos = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      // eslint-disable-next-line no-loop-func
      if (currentSnake.some(segment => segment.x === newPos.x && segment.y === newPos.y)) continue;
      // eslint-disable-next-line no-loop-func
      if (ignorePoints.some(p => p.x === newPos.x && p.y === newPos.y)) continue;
      // eslint-disable-next-line no-loop-func
      if (currentTraps.some(t => t.x === newPos.x && t.y === newPos.y)) continue;
      // eslint-disable-next-line no-loop-func
      if (currentMW.some(w => w.p.x === newPos.x && w.p.y === newPos.y)) continue;
      // eslint-disable-next-line no-loop-func
      if (currentPortals?.some(p => p.x === newPos.x && p.y === newPos.y)) continue;
      break;
    }
    return newPos;
  }, []);

  const resetGame = useCallback(() => {
    Object.values(effectTimersRef.current).forEach(clearTimeout);
    effectTimersRef.current = {};

    let mw: {p: Point, d: Point}[] = [];
    if (mapType === 'traps' || mapType === 'chaos') {
      mw = [
        { p: {x: 2, y: 7}, d: {x: 1, y: 0} },
        { p: {x: 17, y: 12}, d: {x: -1, y: 0} }
      ];
    }
    movingWallsRef.current = mw;

    setSnake([{ x: 10, y: 10 }]);
    directionRef.current = { x: 0, y: -1 };
    pendingDirectionRef.current = { x: 0, y: -1 };
    setScore(0);
    setGameOver(false);
    setIsStarted(true);
    setActiveEffects([]);
    setShieldActive(false);
    setExtraLives(0);
    setPowerUp(null);
    setScore(startScore);
    setFoods([spawnEntity([{ x: 10, y: 10 }], [], traps, portals, mw)]);
  }, [spawnEntity, mapType, traps, portals, startScore]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      if (e.key === ' ') {
         if (!isStarted || gameOver) {
           resetGame();
         }
         return;
      }

      if (!isStarted || gameOver) return;

      const currentDir = directionRef.current;
      let key = e.key;
      if (activeEffects.includes('reverse_controls')) {
        switch(key) {
           case 'ArrowUp': key = 'ArrowDown'; break;
           case 'ArrowDown': key = 'ArrowUp'; break;
           case 'ArrowLeft': key = 'ArrowRight'; break;
           case 'ArrowRight': key = 'ArrowLeft'; break;
           case 'w': case 'W': key = 's'; break;
           case 's': case 'S': key = 'w'; break;
           case 'a': case 'A': key = 'd'; break;
           case 'd': case 'D': key = 'a'; break;
        }
      }

      switch (key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          if (currentDir.y !== 1) pendingDirectionRef.current = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          if (currentDir.y !== -1) pendingDirectionRef.current = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          if (currentDir.x !== 1) pendingDirectionRef.current = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (currentDir.x !== -1) pendingDirectionRef.current = { x: 1, y: 0 };
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStarted, gameOver, resetGame, JSON.stringify(activeEffects)]);

  useEffect(() => {
    if (!isStarted || gameOver) return;

    const moveSnake = () => {
      // Move walls
      movingWallsRef.current = movingWallsRef.current.map(w => {
        let nx = w.p.x + w.d.x;
        let ny = w.p.y + w.d.y;
        let nd = w.d;
        if (nx < 1 || nx >= GRID_SIZE - 1) { nd = {x: -w.d.x, y: w.d.y}; nx = w.p.x + nd.x; }
        if (ny < 1 || ny >= GRID_SIZE - 1) { nd = {x: w.d.x, y: -w.d.y}; ny = w.p.y + nd.y; }
        return { p: {x: nx, y: ny}, d: nd };
      });

      setSnake(prevSnake => {
        const head = prevSnake[0];

        const isOnIce = icePatches.some(ice => ice.x === head.x && ice.y === head.y);
        if (!isOnIce) {
          directionRef.current = pendingDirectionRef.current;
        } else {
          pendingDirectionRef.current = directionRef.current;
        }

        const dir = directionRef.current;
        let nextX = head.x + dir.x;
        let nextY = head.y + dir.y;

        if (portals) {
          if (head.x === portals[0].x && head.y === portals[0].y) {
            nextX = portals[1].x + dir.x;
            nextY = portals[1].y + dir.y;
          } else if (head.x === portals[1].x && head.y === portals[1].y) {
            nextX = portals[0].x + dir.x;
            nextY = portals[0].y + dir.y;
          }
        }

        const newHead = { x: nextX, y: nextY };
        const newSnake = [newHead, ...prevSnake];

        let collision = false;
        const isWallPass = activeEffects.includes('wall_pass');

        // Strict bounds checking -> snake always dies if touching walls
        if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
          if (!isWallPass) collision = true;
          else {
            if (newHead.x < 0) newHead.x = GRID_SIZE - 1;
            else if (newHead.x >= GRID_SIZE) newHead.x = 0;
            if (newHead.y < 0) newHead.y = GRID_SIZE - 1;
            else if (newHead.y >= GRID_SIZE) newHead.y = 0;
          }
        }
        // Check traps
        else if (!isWallPass && traps.some(t => t.x === newHead.x && t.y === newHead.y)) {
          collision = true;
        }
        // Moving Walls collision
        else if (!isWallPass && movingWallsRef.current.some(w => newSnake.some(s => s.x === w.p.x && s.y === w.p.y))) {
          collision = true;
        }
        // Self collision
        else if (prevSnake.slice(0, -1).some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
          collision = true;
        }

        if (collision) {
          if (shieldActive) {
            setShieldActive(false);
            activateEffect('wall_pass', 3000);
            audioManager.playPowerUp();
            if (newHead.x < 0) newHead.x = GRID_SIZE - 1;
            else if (newHead.x >= GRID_SIZE) newHead.x = 0;
            if (newHead.y < 0) newHead.y = GRID_SIZE - 1;
            else if (newHead.y >= GRID_SIZE) newHead.y = 0;
            newSnake.pop();
            return newSnake;
          }
          if (extraLives > 0) {
            setExtraLives(l => l - 1);
            audioManager.playGameOver();
            activateEffect('wall_pass', 3000);
            return [{ x: 10, y: 10 }]; // resurrect
          }
          newSnake.pop(); // Remove the extra length for visual crash frame
          audioManager.playGameOver();
          setGameOver(true);
          return newSnake;
        }

        let ateFood = false;
        const eatenFoodIndex = foods.findIndex(f => f.x === newHead.x && f.y === newHead.y);

        if (eatenFoodIndex !== -1) {
          ateFood = true;
          audioManager.playEat();
          setScore(s => s + (activeEffects.includes('double_points') ? 20 : 10));

          let nextPowerUp = powerUp;
          setFoods(f => {
            const newFoods = f.filter((_, i) => i !== eatenFoodIndex);
            
            if (!nextPowerUp && Math.random() < 0.20) {
               const types: PowerUpType[] = ['speed_boost', 'slow_time', 'wall_pass', 'shield', 'shrink', 'double_points', 'reverse_controls', 'extra_life', 'food_rain'];
               const type = types[Math.floor(Math.random() * types.length)];
               const p = spawnEntity(newSnake, newFoods, traps, portals, movingWallsRef.current);
               nextPowerUp = { ...p, type };
               setPowerUp(nextPowerUp);
            }
            
            if (newFoods.length === 0) {
               newFoods.push(spawnEntity(newSnake, nextPowerUp ? [nextPowerUp] : [], traps, portals, movingWallsRef.current));
            }
            return newFoods;
          });
        }

        if (powerUp && newHead.x === powerUp.x && newHead.y === powerUp.y) {
           audioManager.playPowerUp();
           const pu = powerUp;
           setPowerUp(null);
           
           if (pu.type === 'food_rain') {
             setFoods(currFoods => {
                const arr = [...currFoods];
                for(let i=0; i<5; i++){
                  arr.push(spawnEntity(newSnake, arr, traps, portals, movingWallsRef.current));
                }
                return arr;
             });
           } else if (pu.type === 'shrink') {
             newSnake.splice(Math.max(1, Math.floor(newSnake.length / 2)));
           } else if (pu.type === 'shield') {
             setShieldActive(true);
           } else if (pu.type === 'extra_life') {
             setExtraLives(l => l + 1);
           } else {
             activateEffect(pu.type, 10000);
           }
        }

        if (!ateFood) {
          newSnake.pop();
        }

        return newSnake;
      });
    };

    const intervalId = setInterval(moveSnake, currentSpeed);

    return () => clearInterval(intervalId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStarted, gameOver, JSON.stringify(foods), score, spawnEntity, speedLevel, traps, portals, icePatches, JSON.stringify(activeEffects), shieldActive, extraLives, powerUp, mapType, currentSpeed]);

  return {
    snake, foods, powerUp, activeEffects, shieldActive, extraLives, score, highScore, gameOver, isStarted,
    resetGame, returnToMenu, GRID_SIZE, traps, movingWallsRef, portals, icePatches, currentSpeed
  };
}

