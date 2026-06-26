import { generateStageData } from './stages.js';
import { GameEngine } from './game-engine.js';

// --------------------------------------------------------------------------
// 1. Web Audio Synthesizer (Lo-Fi & retro SFX for Suneung CSAT vibes)
// --------------------------------------------------------------------------
class GameAudio {
  constructor() {
    this.ctx = null;
    this.bgmEnabled = localStorage.getItem('csat_bgm_enabled') !== 'false';
    this.sfxEnabled = localStorage.getItem('csat_sfx_enabled') !== 'false';
    this.bgmPlaying = false;
    this.bgmGain = null;
    this.schedulerInterval = null;
    this.bgmTempo = 112; // BPM
    this.bgmNextNoteTime = 0.0;
    this.bgmBeatIndex = 0;
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  startBgm() {
    this.init();
    if (!this.ctx || this.bgmPlaying || !this.bgmEnabled) return;
    this.bgmPlaying = true;

    if (!this.bgmGain) {
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.connect(this.ctx.destination);
    }

    this.bgmGain.gain.setValueAtTime(0.04, this.ctx.currentTime);
    this.bgmNextNoteTime = this.ctx.currentTime;
    this.bgmBeatIndex = 0;

    // Advanced Ahead-of-Time Scheduler (25ms intervals) to prevent sound lag on WebView
    this.schedulerInterval = setInterval(() => {
      this.scheduler();
    }, 25);
  }

  stopBgm() {
    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
      this.schedulerInterval = null;
    }
    this.bgmPlaying = false;
    if (this.bgmGain) {
      try {
        this.bgmGain.gain.setValueAtTime(0, this.ctx.currentTime);
      } catch (e) { }
    }
  }

  scheduler() {
    const scheduleAheadTime = 0.1; // Check 100ms in advance
    while (this.bgmNextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
      this.scheduleNote(this.bgmBeatIndex, this.bgmNextNoteTime);
      this.advanceNote();
    }
  }

  advanceNote() {
    const secondsPerBeat = 60.0 / this.bgmTempo / 2; // 8th notes
    this.bgmNextNoteTime += secondsPerBeat;
    this.bgmBeatIndex = (this.bgmBeatIndex + 1) % 16; // 16 step loop
  }

  scheduleNote(beatIndex, time) {
    if (!this.ctx || !this.bgmGain) return;

    // Simple lo-fi arpeggio scale progression
    const progression = [
      [261.63, 329.63, 392.00, 523.25], // C Major: C4, E4, G4, C5
      [293.66, 349.23, 440.00, 587.33], // D minor: D4, F4, A4, D5
      [329.63, 392.00, 493.88, 659.25], // E minor: E4, G4, B4, E5
      [349.23, 440.00, 523.25, 698.46]  // F Major: F4, A4, C5, F5
    ];

    const chordIndex = Math.floor(beatIndex / 4);
    const noteIndex = beatIndex % 4;
    const freq = progression[chordIndex][noteIndex];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.connect(gain);
    gain.connect(this.bgmGain);

    osc.type = 'triangle'; // Smooth triangle wave
    osc.frequency.setValueAtTime(freq, time);

    const duration = 60.0 / this.bgmTempo / 2 * 0.95;
    gain.gain.setValueAtTime(0.03, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration - 0.02);

    osc.start(time);
    osc.stop(time + duration);
  }

  setBgmEnabled(enabled) {
    this.bgmEnabled = enabled;
    localStorage.setItem('csat_bgm_enabled', enabled ? 'true' : 'false');
    if (enabled) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = enabled;
    localStorage.setItem('csat_sfx_enabled', enabled ? 'true' : 'false');
  }

  /* Sound FX builders */
  playClick() {
    this.init();
    if (!this.ctx || !this.sfxEnabled) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, this.ctx.currentTime + 0.08);

    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.08);
  }

  playTick() {
    this.init();
    if (!this.ctx || !this.sfxEnabled) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, this.ctx.currentTime);

    gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.04);
  }

  playSuccess() {
    this.init();
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6

    melody.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);

      gain.gain.setValueAtTime(0, now + idx * 0.07);
      gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.15);

      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.15);
    });
  }

  playWrong() {
    this.init();
    if (!this.ctx || !this.sfxEnabled) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(60, this.ctx.currentTime + 0.22);

    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.22);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.22);
  }

  playPromotion() {
    this.init();
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const melody = [440.00, 554.37, 659.25, 880.00, 1109.73]; // A4, C#5, E5, A5, C#6

    melody.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);

      gain.gain.setValueAtTime(0, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);

      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.25);
    });
  }

  playGameOver() {
    this.init();
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const melody = [349.23, 311.13, 293.66, 220.00]; // F4, Eb4, D4, A3

    melody.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);

      gain.gain.setValueAtTime(0.08, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.3);

      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.3);
    });
  }
}

const audio = new GameAudio();

// --------------------------------------------------------------------------
// 2. State & Coordinator Setup
// --------------------------------------------------------------------------
const SUBJECTS = {
  korean: '언어영역',
  math: '수리영역',
  english: '외국어영역',
  second: '제2외국어영역'
};

let STAGE_DATA = [];
let currentSubject = 'korean';
let clearedLevels = { korean: [], math: [], english: [], second: [] };
let activeCountdownTimer = null;
let currentStageIndex = 0;
let engine = null;

// Saves a cleared level to state and localStorage
function saveClearedLevel(sub, lvl) {
  if (!clearedLevels[sub].includes(lvl)) {
    clearedLevels[sub].push(lvl);
    localStorage.setItem(`csat_cleared_${sub}`, JSON.stringify(clearedLevels[sub]));
  }
}

// Calculates best grade based on cleared test levels
function getBestGrade(sub) {
  // DEV MODE: Force best grade to 1 for all subjects for testing
  return 1;

  /*
  let bestGrade = 9;
  for (let grade = 9; grade >= 1; grade--) {
    const gradeLevels = STAGE_DATA.filter(s => s.grade === grade);
    const testLevel = gradeLevels.find(s => s.test);
    if (testLevel && clearedLevels[sub].includes(testLevel.level)) {
      bestGrade = Math.max(1, grade - 1);
    }
  }
  return bestGrade;
  */
}

// Determines if a specific level is unlocked for the subject
function isLevelUnlocked(sub, lvl) {
  // DEV MODE: Force unlock all stages for testing
  return true;

  /*
  const config = STAGE_DATA[lvl - 1];
  if (!config) return false;

  if (config.type === 'mock_exam') return true;

  const grade = config.grade;
  const isTest = config.test;
  const gradeLevels = STAGE_DATA.filter(s => s.grade === grade && s.type !== 'mock_exam');
  const normalLevels = gradeLevels.filter(s => !s.test);

  if (grade === 9) {
    if (!isTest) return true;
    return normalLevels.every(s => clearedLevels[sub].includes(s.level));
  }

  const prevGrade = grade + 1;
  const prevGradeLevels = STAGE_DATA.filter(s => s.grade === prevGrade && s.type !== 'mock_exam');
  const prevTestLevel = prevGradeLevels.find(s => s.test);

  if (!prevTestLevel || !clearedLevels[sub].includes(prevTestLevel.level)) {
    return false;
  }

  if (!isTest) return true;
  return normalLevels.every(s => clearedLevels[sub].includes(s.level));
  */
}

// Grab DOM References
const screens = {
  home: document.getElementById('screen-home'),
  stages: document.getElementById('screen-stages'),
  game: document.getElementById('screen-game')
};

const modals = {
  pause: document.getElementById('modal-pause'),
  gameover: document.getElementById('modal-gameover'),
  allclear: document.getElementById('modal-allclear'),
  settings: document.getElementById('modal-settings')
};

const hud = {
  grade: document.getElementById('hud-grade'),
  level: document.getElementById('hud-level'),
  lives: document.getElementById('hud-lives'),
  targetNumber: document.getElementById('hud-target-number'),
  mode: document.getElementById('hud-mode'),
  timerText: document.getElementById('hud-timer-text'),
  timerBar: document.getElementById('timer-bar')
};

const gridContainer = document.getElementById('grid-container');

// Load stages from stages.json or generate fallback
async function loadStages() {
  try {
    const response = await fetch('stages.json');
    if (response.ok) {
      const rawStages = await response.json();
      STAGE_DATA = rawStages.map((config, index) => {
        const level = index + 1;
        const gridSize = config.gridSize || 3;

        // Parse exposureTime (e.g., "10s" -> 10, "0.5s" -> 0.5)
        const showTime = parseFloat(config.exposureTime) || 3.0;

        const stageNum = config.stage || level;
        const type = config.type || 'csat';
        const test = !!config.test;

        let mode = 'fixed_start';
        if (test) {
          mode = 'random_spread';
        } else {
          const innerStageNum = type === 'mock_exam' ? stageNum : (((stageNum - 1) % 10) + 1);
          const groupIdx = (innerStageNum - 1) % 3;
          if (groupIdx === 0) mode = 'fixed_start';
          else if (groupIdx === 1) mode = 'contiguous_random';
          else mode = 'random_spread';
        }

        let numberRange = { min: 1, max: 9 };
        if (gridSize === 4) {
          numberRange = { min: 1, max: 50 };
        } else if (gridSize === 5) {
          numberRange = { min: 1, max: 99 };
        }

        return {
          level,
          stageNum,
          type,
          grade: config.grade || (10 - Math.ceil(level / 10)),
          test,
          gridSize,
          mode,
          showTime,
          numberRange
        };
      });
      console.log('Stages successfully parsed from stages.json', STAGE_DATA);
    } else {
      STAGE_DATA = generateStageData();
    }
  } catch (e) {
    console.warn('Failed to load stages.json, using fallback dynamic generator.', e);
    STAGE_DATA = generateStageData();
  }
}

// Load records from localStorage
function loadClearedLevels() {
  Object.keys(SUBJECTS).forEach(sub => {
    try {
      const stored = localStorage.getItem(`csat_cleared_${sub}`);
      clearedLevels[sub] = stored ? JSON.parse(stored) : [];
      if (!Array.isArray(clearedLevels[sub])) clearedLevels[sub] = [];
    } catch (e) {
      clearedLevels[sub] = [];
    }
  });
}

// --------------------------------------------------------------------------
// 3. UI Actions / Navigation Coordination
// --------------------------------------------------------------------------
function changeScreen(screenName) {
  Object.keys(screens).forEach(key => {
    if (key === screenName) {
      screens[key].classList.add('active');
    } else {
      screens[key].classList.remove('active');
    }
  });
}

// Intercept browser back navigation (SPA Routing)
function navigateTo(screenName) {
  if (screenName === 'stages') {
    history.pushState({ screen: 'stages' }, '');
    changeScreen('stages');
  } else if (screenName === 'game') {
    history.pushState({ screen: 'game' }, '');
    changeScreen('game');
  } else if (screenName === 'home') {
    if (screens.game.classList.contains('active')) {
      history.go(-2);
    } else if (screens.stages.classList.contains('active')) {
      history.back();
    } else {
      changeScreen('home');
    }
  }
}

// Global popstate history listener to support browser back transitions
window.addEventListener('popstate', (event) => {
  const state = event.state;
  if (state && state.screen) {
    if (state.screen === 'stages') {
      if (screens.game.classList.contains('active')) {
        if (engine) engine.stopTimer();
        audio.stopBgm();
        if (activeCountdownTimer) {
          clearInterval(activeCountdownTimer);
          activeCountdownTimer = null;
        }
        closeAllModals();
      }
      buildStageSelector();
      changeScreen('stages');
    } else if (state.screen === 'game') {
      changeScreen('game');
    }
  } else {
    // Back to home screen
    if (screens.game.classList.contains('active') || screens.stages.classList.contains('active')) {
      if (engine) engine.stopTimer();
      audio.stopBgm();
      if (activeCountdownTimer) {
        clearInterval(activeCountdownTimer);
        activeCountdownTimer = null;
      }
      closeAllModals();
    }
    changeScreen('home');
  }
});

function showModal(modalName) {
  Object.keys(modals).forEach(key => {
    if (key === modalName) {
      modals[key].classList.add('active');
    } else {
      modals[key].classList.remove('active');
    }
  });
}

function closeAllModals() {
  Object.keys(modals).forEach(key => {
    modals[key].classList.remove('active');
  });
}

// Updates the subject buttons on the home screen to show their current grade
function updateHomeBestText() {
  if (STAGE_DATA.length === 0) return;
  const keys = {
    korean: '언어영역',
    math: '수리영역',
    english: '외국어영역',
    second: '제2외국어영역'
  };

  Object.keys(keys).forEach(sub => {
    const bestGrade = getBestGrade(sub);

    const btn = document.getElementById(`btn-subject-${sub}`);
    if (btn) {
      const badge = btn.querySelector('.subject-badge');
      if (badge) {
        badge.textContent = `${bestGrade}등급`;
        badge.className = 'subject-badge';
        badge.classList.add(`grade-${bestGrade}`);
      }
    }
  });
}

function updateHudLives() {
  if (!engine) return;
  const livesContainer = hud.lives;
  livesContainer.innerHTML = '';

  for (let i = 0; i < engine.maxLives; i++) {
    const ink = document.createElement('span');
    ink.className = 'omr-ink';
    if (i < engine.lives) {
      ink.classList.add('active');
    } else {
      ink.classList.add('lost');
    }
    livesContainer.appendChild(ink);
  }
}

function showPromotionToast(text) {
  audio.playPromotion();
  const banner = document.getElementById('promotion-banner');
  const bannerText = document.getElementById('promotion-text');

  bannerText.textContent = text;
  banner.classList.add('show');

  setTimeout(() => {
    banner.classList.remove('show');
  }, 2500);
}

// Builds the stage selections window dynamically based on the current subject
function buildStageSelector() {
  const container = document.getElementById('stages-container');
  container.innerHTML = '';

  // 1. Render Mock Exam (모의고사) Group at the very top
  const mockLevels = STAGE_DATA.filter(s => s.type === 'mock_exam');
  if (mockLevels.length > 0) {
    const mockSection = document.createElement('div');
    mockSection.className = 'grade-section';

    const mockTitle = document.createElement('div');
    mockTitle.className = 'grade-section-title';
    mockTitle.innerHTML = `<span class="grade-tag">모의고사</span>`;
    mockSection.appendChild(mockTitle);

    const mockGrid = document.createElement('div');
    mockGrid.className = 'stage-btn-grid';

    mockLevels.forEach((config, idx) => {
      const lvl = config.level;
      const btn = document.createElement('div');
      btn.className = 'btn-level unlocked'; // Always unlocked for practice

      const cleared = clearedLevels[currentSubject].includes(lvl);
      if (cleared) {
        btn.classList.add('cleared');
      }

      btn.innerHTML = `<span class="lvl-time-large">${config.showTime}s</span><span class="lvl-num-small">${idx + 1}</span>`;

      btn.addEventListener('pointerdown', () => {
        audio.playClick();
        currentStageIndex = lvl - 1;
        navigateTo('game');
        loadAndStartStage(currentStageIndex);
      });

      mockGrid.appendChild(btn);
    });

    mockSection.appendChild(mockGrid);
    container.appendChild(mockSection);
  }

  // 2. Render CSAT Grade Blocks (9등급 ~ 1등급)
  for (let grade = 9; grade >= 1; grade--) {
    const section = document.createElement('div');
    section.className = 'grade-section';

    const title = document.createElement('div');
    title.className = 'grade-section-title';
    title.innerHTML = `<span class="grade-tag grade-${grade}">${grade}등급</span>`;
    section.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'stage-btn-grid';

    // Select levels for this grade, excluding mock exams
    const gradeLevels = STAGE_DATA.filter(s => s.grade === grade && s.type !== 'mock_exam');
    if (gradeLevels.length === 0) continue;

    // Render 3x3 Grid for normal stages (1-9)
    gradeLevels.forEach(config => {
      if (config.test) return; // Skip test stage for grid

      const lvl = config.level;
      const displayStageNum = config.stageNum; // Fix negative number issue
      const btn = document.createElement('div');
      btn.className = 'btn-level';

      const unlocked = isLevelUnlocked(currentSubject, lvl);
      const cleared = clearedLevels[currentSubject].includes(lvl);

      if (unlocked) {
        btn.classList.add('unlocked');
        if (cleared) {
          btn.classList.add('cleared');
        }
        btn.innerHTML = `<span class="lvl-time-large">${config.showTime}s</span><span class="lvl-num-small">${displayStageNum}</span>`;

        // Touch select to play
        btn.addEventListener('pointerdown', () => {
          audio.playClick();
          currentStageIndex = lvl - 1;
          navigateTo('game');
          loadAndStartStage(currentStageIndex);
        });
      } else {
        btn.classList.add('locked');
        btn.innerHTML = '🔒';
      }

      grid.appendChild(btn);
    });

    section.appendChild(grid);

    // Render 10th Test Stage as a full-width action button below the grid
    const testConfig = gradeLevels.find(s => s.test);
    if (testConfig) {
      const testLvl = testConfig.level;
      const testBtn = document.createElement('div');
      testBtn.className = 'btn-test-action';

      const testUnlocked = isLevelUnlocked(currentSubject, testLvl);
      const testCleared = clearedLevels[currentSubject].includes(testLvl);

      if (testUnlocked) {
        testBtn.classList.add('unlocked');
        if (testCleared) {
          testBtn.classList.add('cleared');
        }
        testBtn.innerHTML = `<span class="test-title">시험</span><span class="test-time">제한시간 ${testConfig.showTime}s</span>`;

        testBtn.addEventListener('pointerdown', () => {
          audio.playClick();
          currentStageIndex = testLvl - 1;
          navigateTo('game');
          loadAndStartStage(currentStageIndex);
        });
      } else {
        testBtn.classList.add('locked');
        testBtn.innerHTML = '🔒 시험 (모든 문항 클리어 시 해금)';
      }
      section.appendChild(testBtn);
    }

    container.appendChild(section);
  }
}

// --------------------------------------------------------------------------
// 4. Game Cycle Operations
// --------------------------------------------------------------------------
function updateQuestionSequence() {
  const container = document.getElementById('question-container');
  const sequenceDiv = document.getElementById('question-sequence');
  if (!container || !sequenceDiv) return;

  if (currentSubject === 'second' && engine && engine.targetSequence && engine.targetSequence.length > 0) {
    container.style.display = 'flex';
    sequenceDiv.innerHTML = '';
    
    engine.targetSequence.forEach((val, idx) => {
      // Add arrow separator before item (except first)
      if (idx > 0) {
        const arrow = document.createElement('span');
        arrow.className = 'question-arrow';
        arrow.textContent = '▶';
        sequenceDiv.appendChild(arrow);
      }
      
      const item = document.createElement('div');
      item.className = 'question-item';
      item.textContent = val;
      
      // Determine state of the item
      const nextTargetIdx = engine.targetSequence.indexOf(engine.currentTargetValue);
      
      if (idx < nextTargetIdx || nextTargetIdx === -1) {
        // Already cleared
        item.classList.add('cleared');
      } else if (idx === nextTargetIdx) {
        // Current target
        item.classList.add('active');
      }
      
      sequenceDiv.appendChild(item);
    });
  } else {
    container.style.display = 'none';
  }
}

function loadAndStartStage(stageIndex) {
  if (!engine) return;

  // Cancel active schedules
  if (activeCountdownTimer) {
    clearInterval(activeCountdownTimer);
    activeCountdownTimer = null;
  }
  engine.stopTimer();
  closeAllModals();

  if (stageIndex >= STAGE_DATA.length) {
    // All Clear triggered
    engine.loadStage(stageIndex, currentSubject); // Will evaluate completion
    return;
  }

  currentStageIndex = stageIndex;
  engine.resetLives();
  engine.loadStage(stageIndex, currentSubject);

  // Update HUD information
  const config = STAGE_DATA[stageIndex];
  const innerStageNum = ((config.stageNum - 1) % 10) + 1;
  hud.level.textContent = config.test ? '최종 시험' : `${innerStageNum}단계`;
  hud.grade.textContent = `${config.grade}등급`;
  hud.grade.className = `game-grade-badge grade-${config.grade}`;
  hud.targetNumber.textContent = engine.currentTargetValue;

  // Update question sequence bar
  updateQuestionSequence();

  // Set labels
  let modeName = '기본 고정';
  if (config.mode === 'contiguous_random') modeName = '연속 랜덤';
  else if (config.mode === 'random_spread') {
    modeName = config.gridSize === 5 ? '무작위 분포 + 위치 랜덤' : '무작위 분포';
  }
  hud.mode.textContent = modeName;
  hud.timerText.textContent = `${config.showTime.toFixed(3)}s`;
  hud.timerBar.style.transform = 'scaleX(1)';
  hud.timerBar.className = 'timer-fill';

  updateHudLives();

  // Display countdown timer overlay before triggering engine rAF timer
  const overlay = document.getElementById('countdown-overlay');
  const overlayNumber = overlay.querySelector('span') || overlay; // Animate inner span text
  overlay.classList.add('show');

  let countdownSec = 3;
  overlayNumber.textContent = countdownSec;
  audio.playTick();

  activeCountdownTimer = setInterval(() => {
    countdownSec--;
    if (countdownSec > 0) {
      overlayNumber.textContent = countdownSec;
      audio.playTick();
    } else {
      clearInterval(activeCountdownTimer);
      activeCountdownTimer = null;
      overlay.classList.remove('show');

      // Start gameplay loop
      engine.startStage();
      audio.startBgm();
    }
  }, 1000);
}

// --------------------------------------------------------------------------
// 5. Button Click bindings & Init
// --------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  // 1. Fetch configurations & local records first
  await loadStages();
  loadClearedLevels();

  // 2. Initialize Game Engine
  engine = new GameEngine({
    gridContainer: gridContainer,
    stageList: STAGE_DATA,

    onStateChange: (state) => {
      console.log(`Engine State: ${state}`);
      if (state === 'memorize') {
        hud.targetNumber.textContent = '암기 중...';
        hud.targetNumber.style.opacity = '0.5';
      } else if (state === 'input') {
        hud.targetNumber.style.opacity = '1';
      }
    },

    onTick: (percentage, msRemaining) => {
      hud.timerBar.style.transform = `scaleX(${percentage / 100})`;
      hud.timerText.textContent = `${(msRemaining / 1000).toFixed(3)}s`;

      if (percentage > 50) {
        hud.timerBar.className = 'timer-fill';
      } else if (percentage > 25) {
        hud.timerBar.className = 'timer-fill warning';
      } else {
        hud.timerBar.className = 'timer-fill critical';
      }
    },

    onMemorizeEnd: () => {
      hud.targetNumber.textContent = engine.currentTargetValue;
      hud.timerText.textContent = '터치 시작!';
      hud.timerBar.style.transform = 'scaleX(0)'; // Drain timer completely
      audio.playTick(); // Play alert tick
    },

    onTileTapSuccess: (value, tileEl) => {
      audio.playClick();
      hud.targetNumber.textContent = engine.currentTargetValue || 'Clear!';
      updateQuestionSequence();
    },

    onTileTapFail: (value, expected, tileEl) => {
      audio.playWrong();
      gridContainer.classList.add('shake-flash');
      setTimeout(() => {
        gridContainer.classList.remove('shake-flash');
      }, 220);

      const isGameOver = engine.deductLife();
      updateHudLives();
    },

    onStageClear: (config) => {
      audio.playSuccess();

      saveClearedLevel(currentSubject, config.level);
      updateHomeBestText();

      if (config.test) {
        const promotedGrade = config.grade - 1;
        if (promotedGrade >= 1) {
          showPromotionToast(`${promotedGrade}등급 승급 달성!`);
        } else {
          audio.stopBgm();
          audio.playPromotion();
          showModal('allclear');
          return;
        }

        setTimeout(() => {
          history.back();
        }, 1200);
      } else {
        const nextLevelNum = config.level + 1;
        setTimeout(() => {
          if (nextLevelNum <= STAGE_DATA.length && isLevelUnlocked(currentSubject, nextLevelNum)) {
            loadAndStartStage(nextLevelNum - 1);
          } else {
            history.back();
          }
        }, 1200);
      }
    },

    onTimeout: () => {
      // Memorize phase time limit exceeded
      gridContainer.classList.add('shake-flash');
      setTimeout(() => {
        gridContainer.classList.remove('shake-flash');
      }, 220);

      const isGameOver = engine.deductLife();
      updateHudLives();

      if (!isGameOver) {
        audio.playWrong();
        setTimeout(() => {
          loadAndStartStage(currentStageIndex);
        }, 1000);
      }
    },

    onGameOver: () => {
      audio.stopBgm();
      audio.playGameOver();

      const finalStageNum = STAGE_DATA[currentStageIndex].stageNum;
      const finalGrade = STAGE_DATA[currentStageIndex].grade;

      const innerStageNum = ((finalStageNum - 1) % 10) + 1;
      const stageText = innerStageNum === 10 ? '최종 시험' : `${innerStageNum}단계`;

      const endGradeEl = document.getElementById('end-grade');
      endGradeEl.textContent = `${finalGrade}등급`;
      endGradeEl.className = `result-val highlight grade-${finalGrade}`;
      document.getElementById('end-level').textContent = stageText;

      showModal('gameover');
    },

    onAllClear: () => {
      audio.stopBgm();
      audio.playPromotion();
      showModal('allclear');
    }
  });

  // Restore records and construct layouts
  updateHomeBestText();

  // Subject Area button click bindings
  const subjectButtons = ['korean', 'math', 'english', 'second'];
  subjectButtons.forEach(sub => {
    document.getElementById(`btn-subject-${sub}`).addEventListener('pointerdown', () => {
      audio.playClick();
      currentSubject = sub;

      // Update stages screen header dynamically
      document.getElementById('stages-title').textContent = `${SUBJECTS[sub]} 모의고사 선택`;

      // Update best record on stages screen
      const bestGrade = getBestGrade(sub);
      document.getElementById('stages-best-record').textContent = `최고 기록: ${bestGrade}등급`;

      buildStageSelector();
      navigateTo('stages');
    });
  });

  // Quit Game Action
  document.getElementById('btn-quit').addEventListener('pointerdown', () => {
    audio.playClick();
    if (confirm('게임을 종료하시겠습니까?')) {
      window.close();
      setTimeout(() => {
        alert('웹 브라우저 보안 정책에 의해 자동으로 창을 닫을 수 없습니다. 직접 브라우저 탭을 닫아주세요.');
      }, 300);
    }
  });

  // Back from level selector
  document.getElementById('btn-stages-back').addEventListener('pointerdown', () => {
    audio.playClick();
    navigateTo('home');
  });

  // Game active control actions
  document.getElementById('btn-game-pause').addEventListener('pointerdown', () => {
    audio.playClick();
    engine.pause();
    audio.stopBgm();
    showModal('pause');
  });

  document.getElementById('btn-resume').addEventListener('pointerdown', () => {
    audio.playClick();
    closeAllModals();
    engine.resume();
    audio.startBgm();
  });

  // Pause menu quit button
  document.getElementById('btn-pause-quit').addEventListener('pointerdown', () => {
    audio.playClick();
    navigateTo('home');
  });

  // Retry level actions
  document.getElementById('btn-retry').addEventListener('pointerdown', () => {
    audio.playClick();
    closeAllModals();
    loadAndStartStage(currentStageIndex);
  });

  document.getElementById('btn-gameover-home').addEventListener('pointerdown', () => {
    audio.playClick();
    closeAllModals();
    navigateTo('home');
  });

  document.getElementById('btn-allclear-home').addEventListener('pointerdown', () => {
    audio.playClick();
    closeAllModals();
    navigateTo('home');
  });

  // Settings closure
  document.getElementById('btn-settings-close').addEventListener('pointerdown', () => {
    audio.playClick();
    closeAllModals();
  });

  document.getElementById('btn-settings').addEventListener('pointerdown', () => {
    audio.playClick();
    showModal('settings');
  });

  // Audio switch triggers
  document.getElementById('toggle-bgm').addEventListener('change', (e) => {
    audio.setBgmEnabled(e.target.checked);
  });

  document.getElementById('toggle-sfx').addEventListener('change', (e) => {
    audio.setSfxEnabled(e.target.checked);
  });

  // WebView screen zoom/double-tap defense helper
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) {
      e.preventDefault(); // Defend multi-tap zooms
    }
  }, { passive: false });

  // 6. Hide loading overlay
  const loadingOverlay = document.getElementById('loading-overlay');
  if (loadingOverlay) {
    loadingOverlay.classList.add('fade-out');
    setTimeout(() => {
      loadingOverlay.style.display = 'none';
    }, 450);
  }
});
