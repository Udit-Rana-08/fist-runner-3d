/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { RotateCcw, Monitor, Play, Sparkles, Compass, Trophy } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Constants ---
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 400;
const GROUND_Y = 320; // Lowered to give more 3D perspective space
const GRAVITY = 0.7;
const JUMP_FORCE = -14;

// --- Types ---
type GameState = 'START' | 'PLAYING' | 'GAMEOVER' | 'VICTORY';
type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

interface DifficultyConfig {
  speedMultiplier: number;
  distanceMultiplier: number;
}

const DIFFICULTY_SETTINGS: Record<Difficulty, DifficultyConfig> = {
  EASY: {
    speedMultiplier: 0.8,
    distanceMultiplier: 1.45,
  },
  MEDIUM: {
    speedMultiplier: 1.0,
    distanceMultiplier: 1.0,
  },
  HARD: {
    speedMultiplier: 1.15,
    distanceMultiplier: 0.85,
  },
};

interface BiomeColors {
  skyTop: string;
  skyBottom: string;
  ground: string;
  line: string;
  accent: string;
  fog: string;
}

interface LevelConfig {
  number: number;
  name: string;
  targetScore: number;
  baseSpeed: number;
  obstacleSpawnDistance: number;
  pathStyle: 'FLAT' | 'WAVY' | 'HILLS' | 'SINE_WAVE' | 'SLOPED' | 'BUMPY' | 'VALLEY' | 'ZIGZAG' | 'ROLLERCOASTER' | 'BUMPY_HILLS' | 'COSMIC_WAVE';
  biome: string;
  colors: BiomeColors;
}

// --- 10-Level Definition ---
const LEVELS: LevelConfig[] = [
  {
    number: 1,
    name: 'Desert Dunes',
    targetScore: 120,
    baseSpeed: 4.0,
    obstacleSpawnDistance: 480, // Very generous spacing to decrease hurdles
    pathStyle: 'FLAT',
    biome: 'DESERT',
    colors: {
      skyTop: '#FF9933',    // Golden sunset
      skyBottom: '#FF5050', // Warm orange-red
      ground: '#E6A817',    // Warm sand
      line: '#FCEBB6',      // Golden highlights
      accent: '#FFD700',    // Sun glow
      fog: '#FF6633',
    },
  },
  {
    number: 2,
    name: 'Forest Hills',
    targetScore: 320,
    baseSpeed: 4.5,
    obstacleSpawnDistance: 460,
    pathStyle: 'HILLS',
    biome: 'FOREST',
    colors: {
      skyTop: '#1E3F20',    // Emerald forest sky
      skyBottom: '#3B7A57', // Sage mist
      ground: '#1C352D',    // Mossy dark earth
      line: '#80B391',      // Sage highlights
      accent: '#2E8B57',    // Vibrant green glow
      fog: '#2A4D3E',
    },
  },
  {
    number: 3,
    name: 'Cyber Sine',
    targetScore: 600,
    baseSpeed: 5.0,
    obstacleSpawnDistance: 440,
    pathStyle: 'SINE_WAVE',
    biome: 'CYBER CITY',
    colors: {
      skyTop: '#0B051D',    // Cyber midnight
      skyBottom: '#2B0E3D', // Deep neon violet
      ground: '#120C1F',    // Dark pavement
      line: '#FF007F',      // Neon magenta lines
      accent: '#00FFFF',    // Neon cyan highlights
      fog: '#1C062D',
    },
  },
  {
    number: 4,
    name: 'Glacial Run',
    targetScore: 950,
    baseSpeed: 5.5,
    obstacleSpawnDistance: 420,
    pathStyle: 'SLOPED',
    biome: 'ICY MOUNTAINS',
    colors: {
      skyTop: '#1B2A4A',    // Deep arctic blue
      skyBottom: '#4D6B8C', // Frosty mist
      ground: '#E1E8F0',    // Ice/Snow surface
      line: '#A4C3D2',      // Crystal blue lines
      accent: '#FFFFFF',    // Pure snow reflection
      fog: '#6C8EA3',
    },
  },
  {
    number: 5,
    name: 'Volcanic Chasm',
    targetScore: 1400,
    baseSpeed: 5.9,
    obstacleSpawnDistance: 410,
    pathStyle: 'BUMPY',
    biome: 'DESERT',
    colors: {
      skyTop: '#1C0606',    // Volcanic ash sky
      skyBottom: '#660000', // Crimson lava glow
      ground: '#221111',    // Dark obsidian rock
      line: '#FF3300',      // Hot lava streaks
      accent: '#FF6600',    // Magma glow
      fog: '#3D0A0A',
    },
  },
  {
    number: 6,
    name: 'Sunset Valley',
    targetScore: 1900,
    baseSpeed: 6.3,
    obstacleSpawnDistance: 400,
    pathStyle: 'VALLEY',
    biome: 'FOREST',
    colors: {
      skyTop: '#2E0854',    // Indigo evening
      skyBottom: '#FF4E50', // Hot pink dusk
      ground: '#5C224E',    // Deep purple valley ground
      line: '#F9D423',      // Sunshine yellow lines
      accent: '#FF007F',    // Glowing magenta details
      fog: '#8A2387',
    },
  },
  {
    number: 7,
    name: 'Toxic Terraces',
    targetScore: 2500,
    baseSpeed: 6.7,
    obstacleSpawnDistance: 390,
    pathStyle: 'ZIGZAG',
    biome: 'CYBER CITY',
    colors: {
      skyTop: '#0B130E',    // Chemical smog sky
      skyBottom: '#2E4D3B', // Acidic swamp fog
      ground: '#16211B',    // Dark toxic soil
      line: '#39FF14',      // Neon radioactive green
      accent: '#CCFF00',    // Lime accent
      fog: '#1A3326',
    },
  },
  {
    number: 8,
    name: 'Neon Space',
    targetScore: 3200,
    baseSpeed: 7.1,
    obstacleSpawnDistance: 380,
    pathStyle: 'BUMPY_HILLS',
    biome: 'CYBER CITY',
    colors: {
      skyTop: '#020210',    // Starry midnight
      skyBottom: '#1A0A3A', // Cosmic nebulae violet
      ground: '#08081F',    // Deep space tarmac
      line: '#00FFFF',      // Vibrant cosmic cyan
      accent: '#FF00FF',    // Hot magenta sparkles
      fog: '#100525',
    },
  },
  {
    number: 9,
    name: 'Ancient Gold',
    targetScore: 4000,
    baseSpeed: 7.5,
    obstacleSpawnDistance: 370,
    pathStyle: 'ROLLERCOASTER',
    biome: 'FOREST',
    colors: {
      skyTop: '#051C1A',    // Deep emerald dusk
      skyBottom: '#0D3A37', // Mystic teal glow
      ground: '#082120',    // Ancient moss-covered slate
      line: '#FFD700',      // Shining golden glyph lines
      accent: '#00FA9A',    // Glowing mint runes
      fog: '#0B2D2B',
    },
  },
  {
    number: 10,
    name: 'Cosmic Rift',
    targetScore: 5000,
    baseSpeed: 7.9,
    obstacleSpawnDistance: 360,
    pathStyle: 'COSMIC_WAVE',
    biome: 'ICY MOUNTAINS',
    colors: {
      skyTop: '#000000',    // Starless void
      skyBottom: '#1D0030', // Singularity purple horizon
      ground: '#0D0016',    // Antimatter floor
      line: '#9D00FF',      // Electric hyper-purple lanes
      accent: '#FFFFFF',    // White starlight flares
      fog: '#150022',
    },
  },
];

const TOTAL_CYCLE_TIME = 300000; // 5 mins fallback

// --- Audio Helper ---
const playSound = (frequency: number, type: OscillatorType, duration: number) => {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);
    
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + duration);
  } catch (e) {
    // Audio Context might be blocked by browser autoplay policy
    console.warn("Audio failed to play", e);
  }
};

const playJumpSound = () => playSound(420, 'triangle', 0.12);
const playGameOverSound = () => {
  playSound(280, 'sawtooth', 0.25);
  setTimeout(() => playSound(180, 'sawtooth', 0.3), 150);
  setTimeout(() => playSound(110, 'sawtooth', 0.4), 350);
};
const playMilestoneSound = () => {
  playSound(523.25, 'sine', 0.1); // C5
  setTimeout(() => playSound(659.25, 'sine', 0.1), 80); // E5
  setTimeout(() => playSound(783.99, 'sine', 0.2), 160); // G5
};

// --- Color Interpolation Helper ---
const interpolateColor = (color1: string, color2: string, factor: number) => {
  const parseColor = (str: string) => {
    if (str.startsWith('#')) {
      const hex = str.slice(1);
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      return { r, g, b };
    }
    return { r: 100, g: 100, b: 100 }; // fallback
  };
  const c1 = parseColor(color1);
  const c2 = parseColor(color2);
  const r = Math.round(c1.r + (c2.r - c1.r) * factor);
  const g = Math.round(c1.g + (c2.g - c1.g) * factor);
  const b = Math.round(c1.b + (c2.b - c1.b) * factor);
  return `rgb(${r}, ${g}, ${b})`;
};

// --- Path Shape Helper ---
const getGroundY = (x: number, distance: number, pathStyle: string): number => {
  const base = GROUND_Y; // 320
  const d = distance;
  switch (pathStyle) {
    case 'HILLS':
      return base + Math.sin((x + d) * 0.005) * 16;
    case 'SINE_WAVE':
      return base + Math.cos((x + d) * 0.012) * 14;
    case 'SLOPED':
      return base - 10 + Math.sin((x + d) * 0.002) * 12 + (x / CANVAS_WIDTH) * 15;
    case 'BUMPY':
      return base + Math.sin((x + d) * 0.04) * 5;
    case 'VALLEY':
      return base + 5 + Math.cos((x + d) * 0.003) * 22;
    case 'ZIGZAG': {
      const cycle = Math.floor((x + d) / 120);
      return base + (cycle % 3 - 1) * 10;
    }
    case 'ROLLERCOASTER':
      return base + Math.sin((x + d) * 0.006) * 20 + Math.cos((x + d) * 0.003) * 12;
    case 'BUMPY_HILLS':
      return base + Math.sin((x + d) * 0.004) * 15 + Math.sin((x + d) * 0.035) * 5;
    case 'COSMIC_WAVE':
      return base + Math.sin((x + d) * 0.007) * 18 * Math.sin((x + d) * 0.001);
    case 'FLAT':
    default:
      return base;
  }
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [levelUpText, setLevelUpText] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('MEDIUM');
  const [coinsCollected, setCoinsCollected] = useState(0);

  const levelRef = useRef(1);
  const difficultyRef = useRef<Difficulty>('MEDIUM');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameLoopRef = useRef<number>(null);
  const lastTimeRef = useRef<number>(0);
  const speedRef = useRef(4.0);
  const lastSpeedIncreaseRef = useRef(0);
  
  // Total running milliseconds in current session
  const totalElapsedTimeRef = useRef<number>(0);
  const distanceTraveledRef = useRef<number>(0);
  const bonusScoreRef = useRef<number>(0);

  // Game Objects with 3D parameters
  const boyRef = useRef({
    x: 120,
    y: GROUND_Y - 50,
    vy: 0,
    width: 44,
    height: 55,
    isJumping: false,
    frame: 0,
    frameTimer: 0,
    rotation: 0,
    squishX: 1,
    squishY: 1,
  });

  interface Obstacle {
    x: number;
    y: number;
    width: number;
    height: number;
    type: string;
    biomeType: string;
    seed: number; // For rendering visual variations
  }

  interface Coin {
    x: number;
    y: number;
    offsetY: number; // height above the ground curve
    width: number;
    height: number;
    collected: boolean;
    value: number;
    seed: number;
  }

  interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    alpha: number;
    decay: number;
    spin: number;
    rotation: number;
    type: 'sand' | 'leaf' | 'rain' | 'snow';
  }

  const obstaclesRef = useRef<Obstacle[]>([]);
  const coinsRef = useRef<Coin[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const lastSpawnedXRef = useRef(0);

  // --- Initialization ---
  useEffect(() => {
    const savedHighScore = localStorage.getItem('fistRunnerHighScore');
    if (savedHighScore) setHighScore(parseInt(savedHighScore));
  }, []);

  // --- Get active level configuration ---
  const currentLevelConfig = LEVELS[currentLevel - 1] || LEVELS[LEVELS.length - 1];

  const getInterpolatedColors = (): BiomeColors => {
    return currentLevelConfig.colors;
  };

  const getActiveBiomeName = (): string => {
    return currentLevelConfig.biome;
  };

  // --- Game Mechanics ---
  const handleJump = useCallback(() => {
    if (gameState === 'PLAYING' && !boyRef.current.isJumping) {
      boyRef.current.vy = JUMP_FORCE;
      boyRef.current.isJumping = true;
      boyRef.current.squishX = 0.8;
      boyRef.current.squishY = 1.25;
      playJumpSound();
    }
  }, [gameState]);

  const startGame = () => {
    setGameState('PLAYING');
    setScore(0);
    setCurrentLevel(1);
    levelRef.current = 1;
    setLevelUpText('');
    setCoinsCollected(0);
    
    const speedMult = DIFFICULTY_SETTINGS[difficultyRef.current].speedMultiplier;
    speedRef.current = LEVELS[0].baseSpeed * speedMult;
    
    lastSpeedIncreaseRef.current = performance.now();
    totalElapsedTimeRef.current = 0;
    distanceTraveledRef.current = 0;
    bonusScoreRef.current = 0;
    lastSpawnedXRef.current = 0;
    obstaclesRef.current = [];
    coinsRef.current = [];
    particlesRef.current = [];

    const boyGroundY = getGroundY(120 + 22, 0, LEVELS[0].pathStyle);
    boyRef.current.x = 120;
    boyRef.current.y = boyGroundY - boyRef.current.height;
    boyRef.current.vy = 0;
    boyRef.current.isJumping = false;
    boyRef.current.rotation = 0;
    boyRef.current.squishX = 1;
    boyRef.current.squishY = 1;
    lastTimeRef.current = performance.now();
  };

  const gameOver = () => {
    setGameState('GAMEOVER');
    playGameOverSound();
    const displayScore = Math.floor(totalElapsedTimeRef.current / 100) + bonusScoreRef.current;
    if (displayScore > highScore) {
      setHighScore(displayScore);
      localStorage.setItem('fistRunnerHighScore', displayScore.toString());
    }
  };

  const spawnObstacle = (biomeName: string) => {
    let types: string[] = [];
    let width = 34, height = 34;

    switch (biomeName) {
      case 'DESERT':
        types = ['CACTUS', 'TUMBLEWEED', 'DESERT_ROCK'];
        break;
      case 'FOREST':
        types = ['MOSS_LOG', 'FOREST_BOULDER', 'TREE_TRUNK'];
        break;
      case 'CYBER CITY':
        types = ['NEON_BARRIER', 'CONE', 'ROBOT_DRONE'];
        break;
      case 'ICY MOUNTAINS':
        types = ['ICE_SPIKES', 'SNOW_BOULDER', 'FROZEN_PINE'];
        break;
      default:
        types = ['CACTUS', 'TUMBLEWEED'];
    }

    const type = types[Math.floor(Math.random() * types.length)];
    
    // Scale properties based on type for realistic 3D collision boxes
    if (type === 'MOSS_LOG' || type === 'NEON_BARRIER' || type === 'TUMBLEWEED') {
      width = 46; height = 24;
    } else if (type === 'TREE_TRUNK' || type === 'FROZEN_PINE' || type === 'ICE_SPIKES') {
      width = 24; height = 62;
    } else if (type === 'ROBOT_DRONE') {
      width = 30; height = 30;
    }

    const spawnX = CANVAS_WIDTH + 120;
    const initialGroundY = getGroundY(spawnX + width / 2, distanceTraveledRef.current, currentLevelConfig.pathStyle);
    const yPos = type === 'ROBOT_DRONE' 
      ? initialGroundY - height - 40 
      : initialGroundY - height;

    obstaclesRef.current.push({
      x: spawnX,
      y: yPos,
      width,
      height,
      type,
      biomeType: biomeName,
      seed: Math.random() * 100,
    });

    lastSpawnedXRef.current = spawnX + width;

    // 70% chance to spawn an arc of 3 coins above the obstacle
    if (Math.random() < 0.7) {
      const numCoins = 3;
      const startX = spawnX - 45;
      const endX = spawnX + width + 45;
      
      for (let i = 0; i < numCoins; i++) {
        const ratio = i / (numCoins - 1);
        const cX = startX + ratio * (endX - startX);
        const coinOffsetY = type === 'ROBOT_DRONE'
          ? 90 + Math.sin(ratio * Math.PI) * 45
          : 50 + Math.sin(ratio * Math.PI) * 45;

        coinsRef.current.push({
          x: cX,
          y: getGroundY(cX, distanceTraveledRef.current, currentLevelConfig.pathStyle) - coinOffsetY,
          offsetY: coinOffsetY,
          width: 14,
          height: 14,
          collected: false,
          value: 15,
          seed: Math.random() * 100
        });
      }
    }
  };

  const spawnCoinLine = () => {
    const numCoins = Math.floor(Math.random() * 3) + 3; // 3 to 5 coins
    const startX = CANVAS_WIDTH + 100;
    const spacing = 35;
    const style = Math.random() > 0.5 ? 'WAVY' : 'STRAIGHT';
    
    for (let i = 0; i < numCoins; i++) {
      const cX = startX + i * spacing;
      const coinOffsetY = style === 'WAVY' 
        ? 35 + Math.sin((i / (numCoins - 1)) * Math.PI) * 25 
        : 35;

      coinsRef.current.push({
        x: cX,
        y: getGroundY(cX, distanceTraveledRef.current, currentLevelConfig.pathStyle) - coinOffsetY,
        offsetY: coinOffsetY,
        width: 14,
        height: 14,
        collected: false,
        value: 10,
        seed: Math.random() * 100
      });
    }
    lastSpawnedXRef.current = startX + numCoins * spacing + 50;
  };

  const drawCoin = (ctx: CanvasRenderingContext2D, coin: Coin, elapsedSec: number) => {
    if (coin.collected) return;

    ctx.save();
    const spinFactor = Math.abs(Math.sin(elapsedSec * 5 + coin.seed));
    const cX = coin.x + coin.width / 2;
    const cY = coin.y + coin.height / 2;

    // Coin outer shadow/rim
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(cX, cY, (coin.width / 2 + 1.5) * spinFactor, coin.height / 2 + 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Metallic gold radial gradient
    const goldGrad = ctx.createRadialGradient(cX - 2, cY - 2, 1, cX, cY, coin.width / 2);
    goldGrad.addColorStop(0, '#FFFDD0'); // shine highlight
    goldGrad.addColorStop(0.3, '#FFD700'); // gold body
    goldGrad.addColorStop(1, '#B8860B'); // dark copper/gold shadow
    ctx.fillStyle = goldGrad;
    
    ctx.beginPath();
    ctx.ellipse(cX, cY, (coin.width / 2) * spinFactor, coin.height / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner details ring
    ctx.strokeStyle = '#DAA520';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cX, cY, (coin.width / 3.5) * spinFactor, coin.height / 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Glitter sparkle
    const sparkleAlpha = (Math.sin(elapsedSec * 10 + coin.seed) + 1) * 0.5;
    ctx.fillStyle = `rgba(255, 255, 255, ${sparkleAlpha * 0.85})`;
    ctx.beginPath();
    ctx.arc(cX - 2 * spinFactor, cY - 2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // --- Dynamic Particle Generator ---
  const spawnParticles = (biomeName: string) => {
    const rate = biomeName === 'CYBER CITY' ? 3 : 1; // Heavy rain in cyber city
    for (let i = 0; i < rate; i++) {
      let particle: Particle;
      const rX = Math.random() * CANVAS_WIDTH;
      const rY = Math.random() * CANVAS_HEIGHT * 0.8;

      if (biomeName === 'DESERT') {
        particle = {
          x: CANVAS_WIDTH + 10,
          y: Math.random() * GROUND_Y,
          vx: -(Math.random() * 3 + 1 + speedRef.current * 0.4),
          vy: (Math.random() * 0.4 - 0.2),
          size: Math.random() * 2 + 1,
          color: `rgba(255, ${Math.floor(Math.random() * 80 + 150)}, 50, ${Math.random() * 0.6 + 0.2})`,
          alpha: 1,
          decay: Math.random() * 0.02 + 0.01,
          spin: Math.random() * 0.05 - 0.025,
          rotation: Math.random() * Math.PI,
          type: 'sand'
        };
      } else if (biomeName === 'FOREST') {
        particle = {
          x: Math.random() * CANVAS_WIDTH,
          y: -10,
          vx: -(Math.random() * 2 + speedRef.current * 0.2),
          vy: Math.random() * 2 + 1,
          size: Math.random() * 5 + 3,
          color: `rgba(${Math.floor(Math.random() * 40 + 34)}, ${Math.floor(Math.random() * 100 + 110)}, 34, ${Math.random() * 0.7 + 0.3})`,
          alpha: 1,
          decay: Math.random() * 0.01 + 0.005,
          spin: Math.random() * 0.04 - 0.02,
          rotation: Math.random() * Math.PI,
          type: 'leaf'
        };
      } else if (biomeName === 'CYBER CITY') {
        particle = {
          x: Math.random() * CANVAS_WIDTH + 200,
          y: -10,
          vx: -(speedRef.current * 0.8 + 6),
          vy: Math.random() * 5 + 12, // extremely fast slanted neon rain
          size: Math.random() * 1.5 + 1,
          color: Math.random() > 0.5 ? 'rgba(0, 255, 255, 0.7)' : 'rgba(255, 0, 127, 0.7)',
          alpha: 1,
          decay: Math.random() * 0.03 + 0.02,
          spin: 0,
          rotation: 0.3,
          type: 'rain'
        };
      } else {
        // Icy Mountains (Snow)
        particle = {
          x: Math.random() * CANVAS_WIDTH + 100,
          y: -10,
          vx: -(Math.random() * 1.5 + speedRef.current * 0.1),
          vy: Math.random() * 1.5 + 1,
          size: Math.random() * 3.5 + 1.5,
          color: 'rgba(255, 255, 255, 0.9)',
          alpha: 1,
          decay: Math.random() * 0.01 + 0.002,
          spin: Math.random() * 0.03 - 0.015,
          rotation: Math.random() * Math.PI,
          type: 'snow'
        };
      }
      particlesRef.current.push(particle);
    }
  };

  // --- Rendering & Loop ---
  const update = (time: number) => {
    if (gameState !== 'PLAYING') return;

    // Cap deltaTime to avoid extreme lag jumps
    const deltaTime = Math.min(50, time - lastTimeRef.current);
    lastTimeRef.current = time;

    totalElapsedTimeRef.current += deltaTime;

    // Smoothly accumulate physical distance traveled
    distanceTraveledRef.current += speedRef.current * (deltaTime * 0.12);

    const displayScore = Math.floor(totalElapsedTimeRef.current / 100) + bonusScoreRef.current;
    setScore(displayScore);

    // Progressive velocity scaling: level base speed + gentle score factor
    const speedMult = DIFFICULTY_SETTINGS[difficultyRef.current].speedMultiplier;
    speedRef.current = currentLevelConfig.baseSpeed * speedMult + (displayScore * 0.0004);

    // Update Boy 3D physics following the curvy path
    boyRef.current.vy += GRAVITY;
    boyRef.current.y += boyRef.current.vy;

    // Smoothly restore squish values
    boyRef.current.squishX += (1 - boyRef.current.squishX) * 0.15;
    boyRef.current.squishY += (1 - boyRef.current.squishY) * 0.15;

    // Calculate vertical coordinates relative to dynamic path elevation
    const boyGroundY = getGroundY(boyRef.current.x + boyRef.current.width / 2, distanceTraveledRef.current, currentLevelConfig.pathStyle);

    if (!boyRef.current.isJumping) {
      boyRef.current.y = boyGroundY - boyRef.current.height;
      boyRef.current.vy = 0;
    } else {
      if (boyRef.current.y > boyGroundY - boyRef.current.height) {
        boyRef.current.y = boyGroundY - boyRef.current.height;
        boyRef.current.vy = 0;
        boyRef.current.isJumping = false;
        boyRef.current.rotation = 0;
        boyRef.current.squishX = 1.25;
        boyRef.current.squishY = 0.8;
      }
    }

    // Update spin rotation when jumping
    if (boyRef.current.isJumping) {
      boyRef.current.rotation += 0.08;
    }

    // Animation frames
    if (!boyRef.current.isJumping) {
      boyRef.current.frameTimer += deltaTime;
      if (boyRef.current.frameTimer > 90) {
        boyRef.current.frame = (boyRef.current.frame + 1) % 4;
        boyRef.current.frameTimer = 0;
      }
    } else {
      boyRef.current.frame = 2; // Airborne frame
    }

    // Handle background environmental particles
    spawnParticles(currentLevelConfig.biome);
    particlesRef.current.forEach((p, index) => {
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.spin;
      p.alpha -= p.decay;

      if (p.alpha <= 0 || p.x < -10 || p.y > CANVAS_HEIGHT + 10) {
        particlesRef.current.splice(index, 1);
      }
    });

    // Update Coins
    coinsRef.current.forEach((coin, index) => {
      coin.x -= speedRef.current;

      // Make coins follow the wavy path elevation
      const groundY = getGroundY(coin.x + coin.width / 2, distanceTraveledRef.current, currentLevelConfig.pathStyle);
      coin.y = groundY - coin.offsetY;

      // Check collision with player
      if (!coin.collected) {
        const boy = boyRef.current;
        const colPad = 4;
        if (
          boy.x < coin.x + coin.width - colPad &&
          boy.x + boy.width > coin.x + colPad &&
          boy.y < coin.y + coin.height - colPad &&
          boy.y + boy.height > coin.y + colPad
        ) {
          coin.collected = true;
          bonusScoreRef.current += coin.value;
          setCoinsCollected(prev => prev + 1);
          playSound(880, 'sine', 0.08);

          // Spawn gold sparkle particles
          for (let i = 0; i < 6; i++) {
            particlesRef.current.push({
              x: coin.x + coin.width / 2,
              y: coin.y + coin.height / 2,
              vx: (Math.random() * 4 - 2),
              vy: (Math.random() * 4 - 2),
              size: Math.random() * 2 + 1,
              color: '#FFD700',
              alpha: 1,
              decay: Math.random() * 0.04 + 0.02,
              spin: Math.random() * 0.1 - 0.05,
              rotation: Math.random() * Math.PI,
              type: 'sand'
            });
          }
        }
      }

      if (coin.x + coin.width < -100) {
        coinsRef.current.splice(index, 1);
      }
    });

    // Scroll last spawned coordinate leftwards
    if (lastSpawnedXRef.current > 0) {
      lastSpawnedXRef.current -= speedRef.current;
    }

    // Check if we can spawn another object
    if (lastSpawnedXRef.current < CANVAS_WIDTH) {
      // 65% chance for obstacle (+ its coins), 35% chance for standalone coin line
      if (Math.random() < 0.65) {
        spawnObstacle(currentLevelConfig.biome);
      } else {
        spawnCoinLine();
      }
    }

    // Update Obstacles
    obstaclesRef.current.forEach((obs, index) => {
      obs.x -= speedRef.current;

      // Update obstacle y dynamically based on road curve
      const groundY = getGroundY(obs.x + obs.width / 2, distanceTraveledRef.current, currentLevelConfig.pathStyle);
      if (obs.type === 'ROBOT_DRONE') {
        obs.y = groundY - obs.height - 40;
      } else {
        obs.y = groundY - obs.height;
      }

      // 3D Collision check
      const boy = boyRef.current;
      const collisionPaddingX = 6;
      const collisionPaddingY = 4;
      if (
        boy.x + collisionPaddingX < obs.x + obs.width &&
        boy.x + boy.width - collisionPaddingX > obs.x &&
        boy.y + collisionPaddingY < obs.y + obs.height &&
        boy.y + boy.height - collisionPaddingY > obs.y
      ) {
        gameOver();
      }

      if (obs.x + obs.width < -100) {
        obstaclesRef.current.splice(index, 1);
      }
    });

    // Check Level progression thresholds
    const currentLvl = levelRef.current;
    if (currentLvl < 10) {
      const currentConfig = LEVELS[currentLvl - 1];
      if (displayScore >= currentConfig.targetScore) {
        const nextLvlNum = currentLvl + 1;
        levelRef.current = nextLvlNum;
        setCurrentLevel(nextLvlNum);
        playMilestoneSound();

        setLevelUpText(`LEVEL ${nextLvlNum}: ${LEVELS[nextLvlNum - 1].name}`);

        // Triumphant burst of colorful confetti particles
        for (let i = 0; i < 30; i++) {
          particlesRef.current.push({
            x: boyRef.current.x + boyRef.current.width / 2,
            y: boyRef.current.y + boyRef.current.height / 2,
            vx: (Math.random() * 8 - 4),
            vy: (Math.random() * 8 - 4) - 2,
            size: Math.random() * 4 + 1.5,
            color: LEVELS[nextLvlNum - 1].colors.accent,
            alpha: 1,
            decay: Math.random() * 0.02 + 0.01,
            spin: Math.random() * 0.1 - 0.05,
            rotation: Math.random() * Math.PI,
            type: 'sand'
          });
        }

        setTimeout(() => {
          setLevelUpText('');
        }, 2800);
      }
    } else if (currentLvl === 10) {
      // Reaching 5000 completes level 10 and wins!
      if (displayScore >= 5000) {
        setGameState('VICTORY');
        playSound(523.25, 'sine', 0.15);
        setTimeout(() => playSound(659.25, 'sine', 0.15), 100);
        setTimeout(() => playSound(783.99, 'sine', 0.15), 200);
        setTimeout(() => playSound(1046.50, 'sine', 0.6), 300);
      }
    }
  };

  // --- HTML5 Canvas Advanced 3D Rendering ---
  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bColors = getInterpolatedColors();
    const activeBiomeName = getActiveBiomeName();

    // 1. Draw sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, bColors.skyTop);
    skyGrad.addColorStop(1, bColors.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 2. Draw 3D Celestial / Background objects based on Biome
    const elapsedSec = totalElapsedTimeRef.current * 0.001;
    
    if (activeBiomeName === 'DESERT') {
      // Massive glowing 3D sun
      const sunGrad = ctx.createRadialGradient(
        CANVAS_WIDTH - 150, 100, 5, 
        CANVAS_WIDTH - 150, 100, 60
      );
      sunGrad.addColorStop(0, '#FFFFFF');
      sunGrad.addColorStop(0.3, bColors.accent);
      sunGrad.addColorStop(1, 'rgba(255, 80, 80, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(CANVAS_WIDTH - 150, 100, 65, 0, Math.PI * 2);
      ctx.fill();

      // Smooth sweeping 3D sand dunes (Parallax)
      ctx.fillStyle = interpolateColor(bColors.ground, '#B5651D', 0.3);
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.bezierCurveTo(200, GROUND_Y - 50, 450, GROUND_Y - 20, CANVAS_WIDTH, GROUND_Y - 40);
      ctx.lineTo(CANVAS_WIDTH, GROUND_Y);
      ctx.lineTo(0, GROUND_Y);
      ctx.fill();

      ctx.fillStyle = interpolateColor(bColors.ground, '#A0522D', 0.15);
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.bezierCurveTo(150, GROUND_Y - 30, 500, GROUND_Y - 60, CANVAS_WIDTH, GROUND_Y - 20);
      ctx.lineTo(CANVAS_WIDTH, GROUND_Y);
      ctx.lineTo(0, GROUND_Y);
      ctx.fill();

    } else if (activeBiomeName === 'FOREST') {
      // Soft sun shafts filtering through the trees
      ctx.fillStyle = 'rgba(255, 255, 200, 0.05)';
      ctx.beginPath();
      ctx.moveTo(CANVAS_WIDTH - 250, 0);
      ctx.lineTo(CANVAS_WIDTH - 50, 0);
      ctx.lineTo(150, GROUND_Y);
      ctx.lineTo(-50, GROUND_Y);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(100, 0);
      ctx.lineTo(200, 0);
      ctx.lineTo(-100, GROUND_Y);
      ctx.lineTo(-200, GROUND_Y);
      ctx.fill();

      // Deep silhouetted forest trees parallax layers
      ctx.fillStyle = '#14271A';
      for (let i = 0; i < 7; i++) {
        const tX = ((i * 140) - elapsedSec * 15) % (CANVAS_WIDTH + 140);
        ctx.beginPath();
        ctx.moveTo(tX, GROUND_Y);
        ctx.lineTo(tX + 35, GROUND_Y - 120);
        ctx.lineTo(tX + 70, GROUND_Y);
        ctx.fill();
      }

    } else if (activeBiomeName === 'CYBER CITY') {
      // 3D Wireframe Grid Stars
      ctx.strokeStyle = 'rgba(255, 0, 127, 0.15)';
      ctx.lineWidth = 1;
      const step = 40;
      for (let y = 0; y < GROUND_Y; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
      }

      // Parallax Neon Skyscrapers with lighted windows
      ctx.fillStyle = '#100B1E';
      ctx.strokeStyle = 'rgba(0, 255, 255, 0.2)';
      ctx.lineWidth = 1.5;

      for (let i = 0; i < 6; i++) {
        const bW = 90;
        const bH = 180 + Math.sin(i + 1) * 60;
        const bX = ((i * 170) - elapsedSec * 35) % (CANVAS_WIDTH + 200) - 50;

        ctx.fillRect(bX, GROUND_Y - bH, bW, bH);
        ctx.strokeRect(bX, GROUND_Y - bH, bW, bH);

        // Windows
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 255, 255, 0.5)' : 'rgba(255, 0, 127, 0.5)';
        for (let wy = GROUND_Y - bH + 20; wy < GROUND_Y - 20; wy += 35) {
          ctx.fillRect(bX + 15, wy, 15, 10);
          ctx.fillRect(bX + bW - 30, wy, 15, 10);
        }
        ctx.fillStyle = '#100B1E'; // reset
      }

    } else if (activeBiomeName === 'ICY MOUNTAINS') {
      // Distant towering majestic low-poly snow peaks
      ctx.fillStyle = '#30415D';
      ctx.beginPath();
      ctx.moveTo(-50, GROUND_Y);
      ctx.lineTo(200, 100);
      ctx.lineTo(400, GROUND_Y);
      ctx.fill();

      ctx.fillStyle = '#3E5C76';
      ctx.beginPath();
      ctx.moveTo(300, GROUND_Y);
      ctx.lineTo(550, 70);
      ctx.lineTo(850, GROUND_Y);
      ctx.fill();

      // Lit-up icy snow caps on peaks
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(200 - 35, 100 + 25);
      ctx.lineTo(200, 100);
      ctx.lineTo(200 + 40, 100 + 30);
      ctx.lineTo(200, 140);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(550 - 45, 70 + 30);
      ctx.lineTo(550, 70);
      ctx.lineTo(550 + 55, 70 + 35);
      ctx.lineTo(550, 115);
      ctx.fill();
    }

    // 3. Render Curving, Wavy 3D Perspective Roadway
    ctx.save();
    
    // Draw base solid curving asphalt/ground shape
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_HEIGHT);
    for (let x = 0; x <= CANVAS_WIDTH; x += 15) {
      const y = getGroundY(x, distanceTraveledRef.current, currentLevelConfig.pathStyle);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.closePath();

    const roadGrad = ctx.createLinearGradient(0, GROUND_Y - 40, 0, CANVAS_HEIGHT);
    roadGrad.addColorStop(0, bColors.ground);
    roadGrad.addColorStop(1, interpolateColor(bColors.ground, '#000000', 0.45));
    ctx.fillStyle = roadGrad;
    ctx.fill();

    // Side neon curb edge
    ctx.strokeStyle = bColors.line;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_WIDTH; x += 15) {
      const y = getGroundY(x, distanceTraveledRef.current, currentLevelConfig.pathStyle);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Center dotted/dashed guidelines that scroll backward dynamically
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([20, 20]);
    ctx.lineDashOffset = distanceTraveledRef.current % 40;
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_WIDTH; x += 15) {
      // Place the center dash 35px offset down the perspective slope
      const y = getGroundY(x, distanceTraveledRef.current, currentLevelConfig.pathStyle) + 35;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]); // reset
    ctx.restore();

    // Draw Coins
    coinsRef.current.forEach(coin => {
      drawCoin(ctx, coin, elapsedSec);
    });

    // 4. Draw Obstacles with beautiful flat/volumetric shading
    obstaclesRef.current.forEach(obs => {
      ctx.save();
      
      // Real-time obstacle drop shadows projected onto the perspective road
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(obs.x + obs.width / 2, GROUND_Y, obs.width * 0.6, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Specific rich 3D asset generation
      if (obs.type === 'CACTUS') {
        // Shaded main stem
        const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.width, obs.y);
        grad.addColorStop(0, '#228B22');
        grad.addColorStop(0.5, '#32CD32');
        grad.addColorStop(1, '#1E5D1E');
        ctx.fillStyle = grad;
        ctx.fillRect(obs.x + 8, obs.y, obs.width - 16, obs.height);
        
        // Horizontal side arms with 3D joint caps
        ctx.fillRect(obs.x, obs.y + 10, obs.width, 8);
        ctx.fillRect(obs.x, obs.y, 8, 14);
        ctx.fillRect(obs.x + obs.width - 8, obs.y + 5, 8, 14);

        // Volumetric ridges
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fillRect(obs.x + 12, obs.y, 3, obs.height);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.fillRect(obs.x + 17, obs.y, 3, obs.height);

      } else if (obs.type === 'TUMBLEWEED') {
        // Detailed complex layered twigs structure
        ctx.strokeStyle = '#8B5A2B';
        ctx.lineWidth = 1.5;
        for (let j = 0; j < 6; j++) {
          ctx.beginPath();
          ctx.arc(obs.x + obs.width / 2, obs.y + obs.height / 2, obs.width / 2 - (j * 2), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(100, 60, 20, 0.15)';
        ctx.beginPath();
        ctx.arc(obs.x + obs.width / 2, obs.y + obs.height / 2, obs.width / 2 - 3, 0, Math.PI * 2);
        ctx.fill();

      } else if (obs.type === 'DESERT_ROCK' || obs.type === 'FOREST_BOULDER' || obs.type === 'SNOW_BOULDER') {
        // Realistic faceted 3D low-poly boulder
        const baseColor = obs.type === 'DESERT_ROCK' ? '#B22222' : obs.type === 'FOREST_BOULDER' ? '#4A4A4A' : '#A0C4DF';
        const lightColor = obs.type === 'DESERT_ROCK' ? '#CD5C5C' : obs.type === 'FOREST_BOULDER' ? '#7A7A7A' : '#E8F1F5';
        const darkColor = obs.type === 'DESERT_ROCK' ? '#5C1111' : obs.type === 'FOREST_BOULDER' ? '#2B2B2B' : '#587B9C';

        const midX = obs.x + obs.width / 2;
        const midY = obs.y + obs.height / 2;

        // Front top left face
        ctx.fillStyle = lightColor;
        ctx.beginPath();
        ctx.moveTo(obs.x, midY);
        ctx.lineTo(midX, obs.y);
        ctx.lineTo(midX, midY);
        ctx.lineTo(obs.x + 5, obs.y + obs.height - 5);
        ctx.fill();

        // Front right face
        ctx.fillStyle = baseColor;
        ctx.beginPath();
        ctx.moveTo(midX, obs.y);
        ctx.lineTo(obs.x + obs.width, midY);
        ctx.lineTo(obs.x + obs.width - 5, obs.y + obs.height - 5);
        ctx.lineTo(midX, midY);
        ctx.fill();

        // Under shade face
        ctx.fillStyle = darkColor;
        ctx.beginPath();
        ctx.moveTo(obs.x + 5, obs.y + obs.height - 5);
        ctx.lineTo(midX, midY);
        ctx.lineTo(obs.x + obs.width - 5, obs.y + obs.height - 5);
        ctx.lineTo(midX, obs.y + obs.height);
        ctx.fill();

      } else if (obs.type === 'MOSS_LOG') {
        // Detailed cylinder log
        const logGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.height);
        logGrad.addColorStop(0, '#5C2E0B');
        logGrad.addColorStop(0.5, '#8B5A2B');
        logGrad.addColorStop(1, '#3A1E07');
        ctx.fillStyle = logGrad;
        ctx.fillRect(obs.x, obs.y, obs.width, obs.height);

        // Cylinder end caps
        ctx.fillStyle = '#CD853F';
        ctx.beginPath();
        ctx.ellipse(obs.x + obs.width, obs.y + obs.height / 2, 4, obs.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Moss spots
        ctx.fillStyle = '#228B22';
        ctx.fillRect(obs.x + 8, obs.y - 1, 14, 4);
        ctx.fillRect(obs.x + 22, obs.y + 4, 10, 3);

      } else if (obs.type === 'TREE_TRUNK') {
        // Towering tree trunk with depth shading
        const trunkGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.width, obs.y);
        trunkGrad.addColorStop(0, '#5C2E0B');
        trunkGrad.addColorStop(0.5, '#CD853F');
        trunkGrad.addColorStop(1, '#3A1E07');
        ctx.fillStyle = trunkGrad;
        ctx.fillRect(obs.x + 4, obs.y + 15, obs.width - 8, obs.height - 15);

        // Detailed lush circular layered foliage
        const leafGrad = ctx.createRadialGradient(
          obs.x + obs.width / 2, obs.y + 15, 2,
          obs.x + obs.width / 2, obs.y + 15, 18
        );
        leafGrad.addColorStop(0, '#32CD32');
        leafGrad.addColorStop(1, '#006400');
        ctx.fillStyle = leafGrad;
        ctx.beginPath();
        ctx.arc(obs.x + obs.width / 2, obs.y + 15, 22, 0, Math.PI * 2);
        ctx.fill();

      } else if (obs.type === 'NEON_BARRIER') {
        // Futuristic isometric cyber neon barrier
        ctx.strokeStyle = 'rgba(0, 255, 255, 0.9)';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#00FFFF';
        ctx.shadowBlur = 10;
        
        ctx.fillStyle = 'rgba(255, 0, 127, 0.3)';
        ctx.beginPath();
        ctx.moveTo(obs.x, obs.y + obs.height);
        ctx.lineTo(obs.x + 10, obs.y);
        ctx.lineTo(obs.x + obs.width, obs.y);
        ctx.lineTo(obs.x + obs.width - 10, obs.y + obs.height);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 0, 127, 0.9)';
        ctx.shadowColor = '#FF007F';
        ctx.strokeRect(obs.x + 12, obs.y + 4, obs.width - 24, obs.height - 8);

      } else if (obs.type === 'CONE') {
        // Polished dynamic traffic cone
        ctx.fillStyle = '#FF4500'; // Safety orange
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.width / 2, obs.y);
        ctx.lineTo(obs.x, obs.y + obs.height);
        ctx.lineTo(obs.x + obs.width, obs.y + obs.height);
        ctx.closePath();
        ctx.fill();

        // Specular white highlight band
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.width / 2 - 4, obs.y + 10);
        ctx.lineTo(obs.x + obs.width / 2 + 4, obs.y + 10);
        ctx.lineTo(obs.x + obs.width / 2 + 8, obs.y + 18);
        ctx.lineTo(obs.x + obs.width / 2 - 8, obs.y + 18);
        ctx.closePath();
        ctx.fill();

        // Stand base
        ctx.fillStyle = '#1A1A1A';
        ctx.fillRect(obs.x - 4, obs.y + obs.height - 4, obs.width + 8, 4);

      } else if (obs.type === 'ROBOT_DRONE') {
        // Sleek floating futuristic AI surveillance drone
        const dX = obs.x + obs.width / 2;
        const dY = obs.y + obs.height / 2 + Math.sin(elapsedSec * 6) * 5; // gentle bobbing

        // Metallic shell radial
        const metal = ctx.createRadialGradient(dX - 4, dY - 4, 1, dX, dY, 15);
        metal.addColorStop(0, '#FFFFFF');
        metal.addColorStop(0.4, '#C0C0C0');
        metal.addColorStop(1, '#404040');
        
        ctx.fillStyle = metal;
        ctx.beginPath();
        ctx.arc(dX, dY, 15, 0, Math.PI * 2);
        ctx.fill();

        // Glowing scanning cyber eye
        ctx.fillStyle = '#00FFFF';
        ctx.shadowColor = '#00FFFF';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(dX, dY, 4, 0, Math.PI * 2);
        ctx.fill();

        // Flight side antennas
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(dX - 15, dY);
        ctx.lineTo(dX - 25, dY - 5);
        ctx.moveTo(dX + 15, dY);
        ctx.lineTo(dX + 25, dY - 5);
        ctx.stroke();

      } else if (obs.type === 'ICE_SPIKES') {
        // Translucent refractive icy spikes
        const iceGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.width, obs.y + obs.height);
        iceGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        iceGrad.addColorStop(0.4, 'rgba(173, 216, 230, 0.8)');
        iceGrad.addColorStop(1, 'rgba(70, 130, 180, 0.9)');
        
        ctx.fillStyle = iceGrad;
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.width / 2, obs.y);
        ctx.lineTo(obs.x, obs.y + obs.height);
        ctx.lineTo(obs.x + obs.width, obs.y + obs.height);
        ctx.closePath();
        ctx.fill();

        // Inner crystalline cuts
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.width / 2, obs.y + 4);
        ctx.lineTo(obs.x + obs.width / 2 - 4, obs.y + obs.height - 8);
        ctx.moveTo(obs.x + obs.width / 2, obs.y + 4);
        ctx.lineTo(obs.x + obs.width / 2 + 5, obs.y + obs.height - 12);
        ctx.stroke();

      } else if (obs.type === 'FROZEN_PINE') {
        // Snowy Pine tree
        const woodGrad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.width, obs.y);
        woodGrad.addColorStop(0, '#5C2E0B');
        woodGrad.addColorStop(1, '#3A1E07');
        ctx.fillStyle = woodGrad;
        ctx.fillRect(obs.x + obs.width / 2 - 4, obs.y + obs.height - 15, 8, 15);

        // White snow-capped pine leaf blocks
        ctx.fillStyle = '#E8F1F5';
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.width / 2, obs.y);
        ctx.lineTo(obs.x, obs.y + 35);
        ctx.lineTo(obs.x + obs.width, obs.y + 35);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#B0C4DE';
        ctx.beginPath();
        ctx.moveTo(obs.x + obs.width / 2, obs.y + 15);
        ctx.lineTo(obs.x - 4, obs.y + 50);
        ctx.lineTo(obs.x + obs.width + 4, obs.y + 50);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    });

    // 5. Draw the particles (Rain, Leaves, Sand, Snow)
    particlesRef.current.forEach(p => {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.type === 'rain') {
        // Fast sleek wind-blown raindrops
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-12, 4);
        ctx.stroke();
      } else if (p.type === 'leaf') {
        // Leaf shape
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Circular sand/snow particles
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // 6. Draw Boy (Advanced Realistic 3D shading & animations)
    const boy = boyRef.current;
    
    ctx.save();
    
    // Dynamic Drop Shadow scales and fades when airborne on curvy path
    const boyGroundY = getGroundY(boy.x + boy.width / 2, distanceTraveledRef.current, currentLevelConfig.pathStyle);
    const heightAirborne = boyGroundY - boy.height - boy.y;
    const shadowScale = Math.max(0.3, 1 - heightAirborne / 200);
    const shadowAlpha = Math.max(0.05, 0.35 - heightAirborne / 300);

    ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(boy.x + boy.width / 2, boyGroundY, boy.width * 0.5 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Setup coordinate transformation for squish and rotation
    ctx.translate(boy.x + boy.width / 2, boy.y + boy.height);
    ctx.scale(boy.squishX, boy.squishY);
    ctx.rotate(boy.rotation);

    // Coordinate space reset so we draw relative to bottom-center (0,0)
    ctx.translate(-boy.width / 2, -boy.height);

    // Running cycle angle offsets
    const runCycle = elapsedSec * 15;

    // Head bobbing and forward lean (based on speed)
    const runBob = !boy.isJumping ? Math.sin(runCycle * 2) * 1.5 : 0;
    const tiltOffset = 0.08 + (speedRef.current * 0.005); // dynamic lean forward

    // Define procedural joints for realistic, simple skeletal legs
    const drawRealisticLeg = (angle: number, isBackLeg: boolean) => {
      // Hip pivot
      const hipX = boy.width / 2;
      const hipY = 32;

      // Leg lengths
      const thighLen = 14;
      const shinLen = 13;

      // Calculate joint angles procedurally based on running cycle
      let thighAngle = 0;
      let kneeAngle = 0;

      if (!boy.isJumping) {
        // High-fidelity running gait model
        thighAngle = Math.sin(angle) * 0.6 + 0.1; 
        kneeAngle = (Math.cos(angle - 0.4) + 1.0) * 0.55; // knee bends backward only
      } else {
        // Dynamic jumping/falling posture
        const vyNorm = Math.max(-1, Math.min(1, boy.vy / 14)); // -1 (ascending) to 1 (descending)
        if (isBackLeg) {
          thighAngle = 0.3 + vyNorm * 0.3;
          kneeAngle = 0.6 - vyNorm * 0.3;
        } else {
          thighAngle = -0.4 - vyNorm * 0.2;
          kneeAngle = 0.8 + vyNorm * 0.4;
        }
      }

      const kneeX = hipX + Math.sin(thighAngle) * thighLen;
      const kneeY = hipY + Math.cos(thighAngle) * thighLen;

      const shinAngle = thighAngle - kneeAngle;
      const footX = kneeX + Math.sin(shinAngle) * shinLen;
      const footY = kneeY + Math.cos(shinAngle) * shinLen;

      // Styling parameters
      const pantsColor = isBackLeg ? '#1E293B' : '#475569'; // charcoal joggers
      const stripeColor = isBackLeg ? '#E11D48' : '#F43F5E'; // rose racing stripe
      const shoeColor = isBackLeg ? '#CBD5E1' : '#F8FAFC'; // white sneaker body
      const soleColor = currentLevelConfig.colors.accent; // matches the level accent highlight

      // 1. Thigh (Hip to Knee)
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0F172A'; // Shadow outline
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.stroke();

      ctx.lineWidth = 6;
      ctx.strokeStyle = pantsColor;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.stroke();

      // Thigh racing stripe
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = stripeColor;
      ctx.beginPath();
      ctx.moveTo(hipX + (isBackLeg ? -1 : 1), hipY + 2);
      ctx.lineTo(kneeX + (isBackLeg ? -1 : 1), kneeY - 2);
      ctx.stroke();

      // 2. Shin/Calf (Knee to Ankle)
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      ctx.lineWidth = 5;
      ctx.strokeStyle = pantsColor;
      ctx.beginPath();
      ctx.moveTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      // Joint kneecap
      ctx.fillStyle = isBackLeg ? '#334155' : '#64748B';
      ctx.beginPath();
      ctx.arc(kneeX, kneeY, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // 3. High-top sneaker
      ctx.save();
      ctx.translate(footX, footY);
      const shoeRotation = (isBackLeg ? thighAngle : shinAngle) * 0.4 + (boy.isJumping ? 0.2 : 0);
      ctx.rotate(shoeRotation);

      // Sneaker body
      ctx.fillStyle = '#0F172A'; // Outline
      ctx.beginPath();
      ctx.roundRect(-8, -4, 16, 9, 3.5);
      ctx.fill();

      ctx.fillStyle = shoeColor; // Shoe body
      ctx.beginPath();
      ctx.roundRect(-7, -3, 14, 7, 3);
      ctx.fill();

      // Sneaker tongue and front collar
      ctx.fillStyle = isBackLeg ? '#94A3B8' : '#F1F5F9';
      ctx.fillRect(-4, -5, 6, 3);

      // Laces (neon color matching active accent)
      ctx.strokeStyle = '#00FFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-1, -3);
      ctx.lineTo(1, -1);
      ctx.moveTo(1, -3);
      ctx.lineTo(3, -1);
      ctx.stroke();

      // Colorful Neon Sole
      ctx.fillStyle = soleColor;
      ctx.fillRect(-8.5, 3, 17, 2.5);

      ctx.restore();
    };

    // Helper to draw realistic, simple jointed arms with clenched fists
    const drawRealisticArm = (angle: number, isBackArm: boolean) => {
      // Shoulder pivot (swings from the chest)
      const shoulderX = boy.width / 2;
      const shoulderY = 16 + runBob;

      const bicepLen = 12;
      const forearmLen = 10;

      let bicepAngle = 0;
      let elbowAngle = 0;

      if (!boy.isJumping) {
        // Natural opposite running arm swing
        bicepAngle = Math.sin(angle) * 0.7 - 0.15 + tiltOffset;
        elbowAngle = (Math.sin(angle + Math.PI / 2) + 1.0) * 0.5 + 0.3; // natural forearm elbow bend
      } else {
        // Expressive vertical jump arms
        const vyNorm = Math.max(-1, Math.min(1, boy.vy / 14));
        bicepAngle = Math.PI * 0.85 + vyNorm * 0.25;
        elbowAngle = 0.4 - vyNorm * 0.25;
      }

      const elbowX = shoulderX + Math.sin(bicepAngle) * bicepLen;
      const elbowY = shoulderY + Math.cos(bicepAngle) * bicepLen;

      const forearmAngle = bicepAngle + elbowAngle;
      const handX = elbowX + Math.sin(forearmAngle) * forearmLen;
      const handY = elbowY + Math.cos(forearmAngle) * forearmLen;

      const sleeveColor = isBackArm ? '#3F205C' : '#8B5CF6'; // High-tech royal purple hoodie
      const skinColor = isBackArm ? '#D2691E' : '#FFD1B3';
      const fistGlow = currentLevelConfig.colors.accent;

      // 1. Upper Arm (Shoulder to Elbow)
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(elbowX, elbowY);
      ctx.stroke();

      ctx.lineWidth = 5;
      ctx.strokeStyle = sleeveColor;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(elbowX, elbowY);
      ctx.stroke();

      // Sleeve racing highlight
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(shoulderX + (isBackArm ? -1 : 1), shoulderY + 1);
      ctx.lineTo(elbowX + (isBackArm ? -1 : 1), elbowY - 1);
      ctx.stroke();

      // 2. Forearm & Cuff
      const midForearmX = elbowX + (handX - elbowX) * 0.4;
      const midForearmY = elbowY + (handY - elbowY) * 0.4;

      // Sleeve forearm portion
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(midForearmX, midForearmY);
      ctx.stroke();

      ctx.lineWidth = 4;
      ctx.strokeStyle = sleeveColor;
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(midForearmX, midForearmY);
      ctx.stroke();

      // Bare skin forearm portion
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(midForearmX, midForearmY);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = skinColor;
      ctx.beginPath();
      ctx.moveTo(midForearmX, midForearmY);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      // 3. Glowing Cyber Fist (FIST RUNNER SPECIAL EFFECT)
      // Clenched glove fist
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(handX, handY, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isBackArm ? '#475569' : '#0284C7'; // Cyan cybernetic glove
      ctx.beginPath();
      ctx.arc(handX, handY, 4, 0, Math.PI * 2);
      ctx.fill();

      // Neon knuckles glowing pulse
      ctx.fillStyle = fistGlow;
      ctx.beginPath();
      ctx.arc(handX + (isBackArm ? -1 : 1.5), handY - 1, 2, 0, Math.PI * 2);
      ctx.fill();

      // Dynamic energy sparks trails emitting from fists
      if (!isBackArm) {
        ctx.save();
        ctx.globalAlpha = 0.25 + Math.sin(elapsedSec * 25) * 0.15;
        const fistGrad = ctx.createRadialGradient(handX, handY, 1, handX, handY, 14);
        fistGrad.addColorStop(0, fistGlow);
        fistGrad.addColorStop(0.5, 'rgba(255, 0, 127, 0.4)');
        fistGrad.addColorStop(1, 'rgba(255, 0, 127, 0)');
        ctx.fillStyle = fistGrad;
        ctx.beginPath();
        ctx.arc(handX, handY, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    // Draw back leg first
    drawRealisticLeg(runCycle + Math.PI, true);

    // C. Elegant Shaded Torso (Slim athletic sports fit with dynamic panel stitching)
    ctx.save();
    ctx.translate(boy.width / 2, 28 + runBob);
    ctx.rotate(tiltOffset); // Forward athletic lean
    ctx.translate(-boy.width / 2, -28 - runBob);

    // Torso back panel shadow
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(4, 15 + runBob, boy.width - 8, 25, 7);
    ctx.fill();

    // High-tech panel windbreaker jacket
    const bodyGrad = ctx.createLinearGradient(0, 15, boy.width, 15);
    bodyGrad.addColorStop(0, '#5B21B6'); // Shadow purple
    bodyGrad.addColorStop(0.4, '#7C3AED'); // Deep royal purple
    bodyGrad.addColorStop(1, '#8B5CF6'); // Vibrant light violet
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(5, 15 + runBob, boy.width - 10, 24, 6);
    ctx.fill();

    // Metallic silver center zipper line
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(boy.width / 2, 15 + runBob);
    ctx.lineTo(boy.width / 2, 38 + runBob);
    ctx.stroke();

    // Mini glowing chest microchip/heart indicator (pulsing cyan)
    ctx.fillStyle = '#00FFFF';
    ctx.shadowColor = '#00FFFF';
    ctx.shadowBlur = 4 + Math.sin(elapsedSec * 12) * 2;
    ctx.beginPath();
    ctx.arc(boy.width / 2 + 5, 23 + runBob, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0; // reset

    // Stitching panel detail lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, 28 + runBob);
    ctx.lineTo(boy.width / 2 - 3, 33 + runBob);
    ctx.moveTo(boy.width - 8, 28 + runBob);
    ctx.lineTo(boy.width / 2 + 3, 33 + runBob);
    ctx.stroke();

    ctx.restore();

    // Draw front leg
    drawRealisticLeg(runCycle, false);

    // D. Sleek High-Tech Cyber Head (Athletic cap, cyber visor, headphones)
    ctx.save();
    // Head pivot follows body rotation & bob
    ctx.translate(boy.width / 2, 16 + runBob);
    ctx.rotate(tiltOffset * 0.8); // Head faces forward
    ctx.translate(-boy.width / 2, -16 - runBob);

    // Skin-toned head sphere
    ctx.fillStyle = '#0F172A'; // Shadow outline
    ctx.beginPath();
    ctx.arc(boy.width / 2, 8 + runBob, 10.5, 0, Math.PI * 2);
    ctx.fill();

    const headGrad = ctx.createRadialGradient(
      boy.width / 2 - 3, 5 + runBob, 1, 
      boy.width / 2, 8 + runBob, 9
    );
    headGrad.addColorStop(0, '#FFFFFF'); // Specular highlight
    headGrad.addColorStop(0.3, '#FFD1B3'); // Smooth skin
    headGrad.addColorStop(1, '#E2A280'); // Shadow base
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.arc(boy.width / 2, 8 + runBob, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Backward sports running cap
    ctx.fillStyle = '#1E293B'; // Dark blue-grey cap
    ctx.beginPath();
    // Cap dome (upper half circle)
    ctx.arc(boy.width / 2, 7 + runBob, 9.8, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(boy.width / 2 - 10, 7 + runBob);
    ctx.closePath();
    ctx.fill();

    // Cap brim pointing backward (to the left)
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(boy.width / 2 - 8, 5 + runBob);
    ctx.lineTo(boy.width / 2 - 17, 3 + runBob);
    ctx.lineTo(boy.width / 2 - 9, 8 + runBob);
    ctx.closePath();
    ctx.fill();

    // Cybernetic Holographic Wrap-around Visor (glowing amber/neon orange)
    ctx.fillStyle = '#0F172A'; // Visor rim
    ctx.beginPath();
    ctx.roundRect(boy.width / 2 - 1, 4 + runBob, 11, 4.5, 1.5);
    ctx.fill();

    const visorGrad = ctx.createLinearGradient(boy.width / 2, 4 + runBob, boy.width / 2 + 10, 8 + runBob);
    const visorColor = currentLevelConfig.colors.accent;
    visorGrad.addColorStop(0, '#FFFFFF');
    visorGrad.addColorStop(0.3, visorColor);
    visorGrad.addColorStop(1, '#99004C');
    ctx.fillStyle = visorGrad;
    ctx.beginPath();
    ctx.roundRect(boy.width / 2, 4.5 + runBob, 9.5, 3.5, 1);
    ctx.fill();

    // Sports Over-ear Headphones (futuristic circle rings)
    // Left ear headphone band on the head
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(boy.width / 2, 8 + runBob, 10.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(boy.width / 2, 8 + runBob, 10.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    // Ear cup assembly
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(boy.width / 2 - 1, 8 + runBob, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(boy.width / 2 - 1, 8 + runBob, 4, 0, Math.PI * 2);
    ctx.fill();

    // Glowing cyan central audio-pulse light
    ctx.fillStyle = '#00FFFF';
    ctx.shadowColor = '#00FFFF';
    ctx.shadowBlur = 3;
    ctx.beginPath();
    ctx.arc(boy.width / 2 - 1, 8 + runBob, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0; // reset

    ctx.restore();

    // Draw arms (Back arm, then Front arm)
    drawRealisticArm(-runCycle + Math.PI, true);
    drawRealisticArm(-runCycle, false);

    ctx.restore();
  };

  const loop = (time: number) => {
    update(time);
    draw();
    gameLoopRef.current = requestAnimationFrame(loop);
  };

  useEffect(() => {
    gameLoopRef.current = requestAnimationFrame(loop);
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [gameState]);

  return (
    <div className="relative min-h-screen bg-slate-950 overflow-hidden flex flex-col items-center justify-center font-['Press_Start_2P'] select-none">
      
      {/* Header Info Banner */}
      <div className="mb-4 text-center z-10 hidden md:block">
        <h2 className="text-xl text-yellow-400 drop-shadow-[0_2px_0_rgba(0,0,0,1)] tracking-widest flex items-center justify-center gap-3">
          <Sparkles className="w-5 h-5 text-yellow-400 animate-pulse" />
          FIST RUNNER 3D
          <Sparkles className="w-5 h-5 text-yellow-400 animate-pulse" />
        </h2>
      </div>

      {/* Main Game Interface wrapper */}
      <div className="relative border-[6px] border-slate-800 shadow-[0_0_30px_rgba(0,0,0,0.8)] rounded-xl overflow-hidden bg-sky-300">
        
        {/* Canvas Renderer */}
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="block"
        />

        {/* ULTRA-VISIBLE GLASSMORPHIC SCOREBOARD */}
        {gameState === 'PLAYING' && (
          <div 
            className="absolute top-4 left-4 right-4 flex items-center justify-between px-5 py-3 rounded-xl backdrop-blur-md bg-slate-900/75 border-2 shadow-[0_4px_15px_rgba(0,0,0,0.5)] transition-colors duration-1000"
            style={{ borderColor: currentLevelConfig.colors.accent }}
          >
            {/* Active Level & Biome Info */}
            <div className="flex items-center gap-3 text-white">
              <Compass className="w-5 h-5 text-yellow-400 animate-spin" style={{ animationDuration: '6s' }} />
              <div>
                <p className="text-[7px] text-slate-400 uppercase tracking-widest">
                  LEVEL {currentLevel}/10: {currentLevelConfig.name}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-[9px] font-bold text-yellow-300 uppercase">{currentLevelConfig.biome}</p>
                  {/* Level progress bar */}
                  <div className="w-16 sm:w-24 h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                    <div 
                      className="h-full bg-gradient-to-r from-yellow-400 to-amber-500 transition-all duration-300"
                      style={{ 
                        width: `${currentLevel < 10 
                          ? Math.min(100, (score / currentLevelConfig.targetScore) * 100) 
                          : 100}%` 
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Collected Coins */}
            <div className="flex items-center gap-1.5 bg-yellow-500/10 border border-yellow-500/30 px-2.5 py-1 rounded-lg">
              <span className="text-[11px] animate-bounce" style={{ animationDuration: '2s' }}>🪙</span>
              <p className="text-[10px] font-black text-yellow-300 tracking-wider">{coinsCollected}</p>
            </div>

            {/* Score Stats Area */}
            <div className="flex items-center gap-6">
              {/* High Score */}
              <div className="flex items-center gap-2 text-right hidden sm:flex">
                <Trophy className="w-4 h-4 text-yellow-400" />
                <div>
                  <p className="text-[6px] text-slate-400 tracking-widest">BEST SCORE</p>
                  <p className="text-[9px] font-bold text-slate-200">{highScore}</p>
                </div>
              </div>

              {/* Current Score */}
              <div className="text-right border-l border-slate-700 pl-4">
                <p className="text-[6px] text-slate-400 tracking-widest">SCORE</p>
                <p className="text-[14px] font-black text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                  {score}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Level Up Text Announcement Overlay */}
        <AnimatePresence>
          {levelUpText && (
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.4 }}
              className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center pointer-events-none z-20"
            >
              <motion.div 
                animate={{ y: [-10, 10, -10] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                className="bg-slate-900/95 border-4 px-8 py-5 rounded-xl shadow-[0_0_30px_rgba(234,179,8,0.6)] text-center max-w-sm"
                style={{ borderColor: currentLevelConfig.colors.accent }}
              >
                <h3 className="text-xl text-yellow-400 font-extrabold tracking-wider animate-pulse">LEVEL UP!</h3>
                <p className="text-[9px] text-white mt-3 font-semibold uppercase leading-relaxed">{levelUpText}</p>
                <p className="text-[6px] text-slate-400 mt-2">ROAD PATTERN & SPEED SHIFTED</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Start Screen Overlay */}
        <AnimatePresence>
          {gameState === 'START' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-white p-8 text-center"
            >
              <h1 className="text-3xl mb-3 tracking-tighter text-yellow-400 drop-shadow-[0_4px_0_rgba(0,0,0,1)]">FIST RUNNER 3D</h1>
              <p className="text-[9px] text-slate-300 max-w-lg leading-relaxed mb-6">
                CONQUER 10 LEVELS SURVIVING WAVY AND CURVING ROADS IN SHIFTING RETRO BIOMES WHILE COLLECTING VALUABLE GOLD COINS!
              </p>

              {/* Difficulty Selector */}
              <div className="mb-6 flex flex-col items-center gap-3 z-10">
                <p className="text-[7px] text-slate-400 tracking-widest uppercase">Select Difficulty</p>
                <div className="flex bg-slate-900/95 border border-slate-700 rounded-lg p-1.5 gap-2">
                  {(['EASY', 'MEDIUM', 'HARD'] as Difficulty[]).map((mode) => (
                    <button
                      key={mode}
                      onClick={() => {
                        setDifficulty(mode);
                        difficultyRef.current = mode;
                        playSound(mode === 'EASY' ? 320 : mode === 'MEDIUM' ? 440 : 560, 'sine', 0.08);
                      }}
                      className={`px-4 py-2 text-[8px] rounded transition-all duration-200 cursor-pointer ${
                        difficulty === mode
                          ? 'bg-gradient-to-r from-yellow-400 to-amber-500 text-black font-black shadow-[0_0_12px_rgba(234,179,8,0.45)]'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-10 space-y-4">
                <motion.div
                  animate={{ y: [-6, 6, -6] }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
                  className="text-6xl"
                >
                  🏃
                </motion.div>
                
                <button 
                  onClick={startGame}
                  className="mt-4 px-10 py-5 bg-gradient-to-r from-yellow-400 to-orange-500 text-black text-lg font-bold hover:scale-105 active:scale-95 transition-all duration-200 rounded-lg shadow-[0_0_15px_rgba(234,179,8,0.5)] flex items-center gap-3 cursor-pointer"
                >
                  <Play className="w-6 h-6 fill-black" />
                  START EXPEDITION
                </button>
              </div>

              {/* Biome Previews */}
              <div className="grid grid-cols-4 gap-4 max-w-md w-full bg-slate-900/60 p-3 rounded-lg border border-slate-800 text-[6px] text-slate-400">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-base">🏜️</span>
                  <span>DESERT</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-base">🌲</span>
                  <span>FOREST</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-base">🌃</span>
                  <span>CYBER</span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-base">🏔️</span>
                  <span>MOUNTAIN</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Game Over Screen Overlay */}
        <AnimatePresence>
          {gameState === 'GAMEOVER' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-red-950/85 flex flex-col items-center justify-center text-white p-8 text-center z-20"
            >
              <h2 className="text-4xl mb-4 text-white drop-shadow-[0_4px_0_rgba(139,0,0,1)] tracking-widest">EXPEDITION FAILED</h2>
              
              <div className="mb-10 space-y-3 bg-black/50 p-6 rounded-xl border border-red-800/60 max-w-xs w-full">
                <div>
                  <p className="text-[8px] text-slate-400 tracking-widest">FINAL SCORE</p>
                  <p className="text-2xl font-bold text-white">{score}</p>
                </div>
                <div>
                  <p className="text-[8px] text-slate-400 tracking-widest">GOLD COINS</p>
                  <p className="text-lg font-bold text-yellow-300">🪙 {coinsCollected}</p>
                </div>
                <div className="border-t border-slate-800 pt-3">
                  <p className="text-[8px] text-slate-400 tracking-widest">PERSONAL BEST</p>
                  <p className="text-lg font-bold text-yellow-400">{highScore}</p>
                </div>
              </div>

              <button
                onClick={startGame}
                className="p-5 bg-yellow-400 text-black hover:bg-yellow-500 active:scale-95 transition-all flex items-center gap-3 text-sm font-bold rounded-lg cursor-pointer shadow-[0_0_15px_rgba(234,179,8,0.4)]"
              >
                <RotateCcw className="w-5 h-5" />
                <span>START RETRY</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* VICTORY SCREEN OVERLAY */}
        <AnimatePresence>
          {gameState === 'VICTORY' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center text-white p-8 text-center z-30"
            >
              <motion.div
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                className="text-6xl mb-4 animate-bounce"
              >
                👑
              </motion.div>
              <h2 className="text-3xl text-yellow-400 font-extrabold tracking-widest drop-shadow-[0_4px_0_rgba(0,0,0,1)] mb-2">VICTORY!</h2>
              <h3 className="text-[9px] text-slate-300 font-bold mb-6 uppercase">YOU CONQUERED ALL 10 STAGES</h3>

              <div className="mb-10 space-y-3 bg-black/60 p-6 rounded-xl border-2 border-yellow-400 shadow-[0_0_20px_rgba(234,179,8,0.3)] max-w-xs w-full">
                <div>
                  <p className="text-[8px] text-slate-400 tracking-widest">FINAL SCORE</p>
                  <p className="text-2xl font-bold text-white">{score}</p>
                </div>
                <div className="border-t border-slate-800 pt-3">
                  <p className="text-[8px] text-slate-400 tracking-widest">COINS COLLECTED</p>
                  <p className="text-lg font-bold text-yellow-300">🪙 {coinsCollected}</p>
                </div>
              </div>

              <button
                onClick={startGame}
                className="p-5 bg-gradient-to-r from-yellow-400 to-orange-500 text-black hover:scale-105 active:scale-95 transition-all flex items-center gap-3 text-sm font-bold rounded-lg cursor-pointer shadow-[0_0_20px_rgba(234,179,8,0.5)]"
              >
                <RotateCcw className="w-5 h-5 fill-black" />
                <span>PLAY AGAIN</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* JUMP BUTTON (Prominent on the right) */}
        {gameState === 'PLAYING' && (
          <div className="absolute inset-y-0 right-0 w-1/3 flex items-center justify-center pointer-events-none">
            <button
              onMouseDown={(e) => { e.preventDefault(); handleJump(); }}
              onTouchStart={(e) => { e.preventDefault(); handleJump(); }}
              className="pointer-events-auto w-32 h-32 bg-yellow-400/20 border-8 border-yellow-400/40 rounded-full flex items-center justify-center text-yellow-400 active:bg-yellow-400/50 active:scale-90 transition-all shadow-[0_0_30px_rgba(234,179,8,0.3)] cursor-pointer"
            >
              <span className="text-lg font-bold drop-shadow-md tracking-wider">JUMP</span>
            </button>
          </div>
        )}
      </div>

      {/* Under-canvas directions & control options */}
      <div className="mt-6 flex flex-col items-center gap-2 text-center text-[10px] text-slate-400">
        <p className="flex items-center gap-2">
          <span>🎮</span>
          <span>CLICK OR TAP THE TRANS-GLOW JUMP BUTTON TO ESCAPE COLLISION</span>
        </p>
        <p className="text-slate-600">
          BIOMES SHIFT CYCLICALLY EVERY 30 SECONDS SURVIVED
        </p>
      </div>
    </div>
  );
}

