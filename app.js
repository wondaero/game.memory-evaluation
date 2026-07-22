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
let personalBests = { korean: {}, math: {}, english: {}, second: {} };
let activeCountdownTimer = null;
let isCountdownPaused = false;
let currentStageIndex = 0;
let nextStageIndexToLoad = null;
let engine = null;
let isGameActive = false;
let isModalClickBlocked = false; // Block modal clicks briefly to prevent double-tap accidental actions

// Triggers device vibration haptic feedback
function triggerVibration(pattern) {
  if (navigator.vibrate) {
    try {
      navigator.vibrate(pattern);
    } catch (e) {
      console.warn('Vibration failed:', e);
    }
  }
}

// AdMob Coordinator variables
let adFailureCount = 0;
let isAdPrepared = false;

// Preload interstitial full-screen ad in the background
async function preloadInterstitialAd() {
  const AdMob = window.Capacitor?.Plugins?.AdMob;
  if (!AdMob) return;
  try {
    const adId = 'ca-app-pub-3940256099942544/1033173712'; // Official Test ID
    await AdMob.prepareInterstitial({
      adId: adId,
      isTesting: true
    });
    isAdPrepared = true;
    console.log('AdMob Interstitial preloaded successfully');
  } catch (e) {
    isAdPrepared = false;
    console.warn('AdMob Interstitial preload failed:', e);
  }
}

// Initialize AdMob plugin (soft-fail if not running on native mobile wrapper)
async function initAdMob() {
  const AdMob = window.Capacitor?.Plugins?.AdMob;
  if (!AdMob) return;
  try {
    await AdMob.initialize({
      initializeForTesting: true
    });
    console.log('AdMob initialized successfully');
    // Start preloading the first ad in the background immediately
    preloadInterstitialAd();
  } catch (e) {
    console.warn('AdMob initialization failed:', e);
  }
}

// Show interstitial full-screen ad
// Show interstitial full-screen ad (accepts a callback to run after the ad is dismissed or failed)
async function triggerInterstitialAd(onCompleted) {
  const AdMob = window.Capacitor?.Plugins?.AdMob;
  if (!AdMob) {
    if (onCompleted) onCompleted();
    return;
  }

  adFailureCount++;
  // 3회 실패(시도)당 1회 전면 광고 노출 (원래 기획안 복구)
  if (adFailureCount % 3 !== 0) {
    if (onCompleted) onCompleted();
    return;
  }

  let adDismissedListener = null;
  let adFailedListener = null;

  const cleanupListeners = () => {
    if (adDismissedListener) adDismissedListener.remove();
    if (adFailedListener) adFailedListener.remove();
  };

  const proceed = () => {
    cleanupListeners();
    if (onCompleted) onCompleted();
  };

  try {
    if (!isAdPrepared) {
      console.log('Ad was not preloaded. Attempting to prepare now...');
      await preloadInterstitialAd();
    }

    if (isAdPrepared) {
      // Register listeners before showing to guarantee we capture the close/fail events
      adDismissedListener = await AdMob.addListener('interstitialAdDismissed', () => {
        console.log('AdMob Interstitial dismissed');
        proceed();
      });

      adFailedListener = await AdMob.addListener('interstitialAdFailedToShow', (err) => {
        console.warn('AdMob Interstitial failed to show:', err);
        proceed();
      });

      await AdMob.showInterstitial();
      console.log('AdMob Interstitial displayed');
      isAdPrepared = false; // Reset state

      // Preload next ad in the background immediately
      preloadInterstitialAd();
    } else {
      console.warn('Cannot display ad: failed to prepare ad');
      proceed();
    }
  } catch (e) {
    console.warn('AdMob Interstitial show failed:', e);
    proceed();
    preloadInterstitialAd(); // Retry preloading
  }
}

// Initialize App back button listener for Android (to override Android native back behavior)
function initAndroidBackButton() {
  document.addEventListener('backbutton', (e) => {
    e.preventDefault(); // Intercept back key to prevent immediate exit

    // 1. If any modal is active
    const activeModal = getActiveModal();
    if (activeModal) {
      audio.playClick();

      // If the Quit Confirmation modal is active, pressing back again immediately exits the app!
      if (activeModal === 'quitConfirm') {
        const AppPlugin = window.Capacitor?.Plugins?.App;
        if (AppPlugin) {
          AppPlugin.exitApp();
        } else {
          closeAllModals();
        }
        return;
      }

      closeAllModals();

      // If it was the pause modal, resume the game
      if (activeModal === 'pause') {
        if (isCountdownPaused) {
          isCountdownPaused = false;
          runCountdownOverlay();
        } else if (engine && engine.state === 'paused') {
          engine.resume();
          audio.startBgm();
        }
      }
      return;
    }

    // 2. If game screen is active, pause it and show pause modal
    if (screens.game.classList.contains('active')) {
      audio.playClick();
      if (activeCountdownTimer) {
        clearInterval(activeCountdownTimer);
        activeCountdownTimer = null;
        isCountdownPaused = true;
        showModal('pause');
      } else if (engine && (engine.state === 'memorize' || engine.state === 'input')) {
        engine.pause();
        audio.stopBgm();
        showModal('pause');
      }
      return;
    }

    // 3. If stages screen is active, go back to home screen
    if (screens.stages.classList.contains('active')) {
      audio.playClick();
      navigateTo('home');
      return;
    }

    // 4. If home screen is active, show the Exit Confirmation modal
    if (screens.home.classList.contains('active')) {
      audio.playClick();
      showModal('quitConfirm');
    }
  }, false);
}

// Saves a cleared level to state and localStorage
function saveClearedLevel(sub, lvl) {
  if (!clearedLevels[sub].includes(lvl)) {
    clearedLevels[sub].push(lvl);
    localStorage.setItem(`csat_cleared_${sub}`, JSON.stringify(clearedLevels[sub]));
  }
}

// Calculates best grade based on cleared test levels
function getBestGrade(sub) {
  if (!clearedLevels[sub] || STAGE_DATA.length === 0) return 9;

  // Find all test stages, sorted by grade ascending (Grade 1 first, Grade 9 last)
  const testStages = STAGE_DATA.filter(s => s.test && s.type !== 'mock_exam');
  testStages.sort((a, b) => a.grade - b.grade);

  for (let i = 0; i < testStages.length; i++) {
    const ts = testStages[i];
    if (clearedLevels[sub].includes(ts.level)) {
      if (ts.grade === 1) return 0; // Cleared Grade 1 Test -> promoted to Supervisor (Grade 0)
      return ts.grade - 1; // Cleared Grade N Test -> promoted to Grade N-1
    }
  }

  return 9; // Default starting grade
}

// Determines if a specific level is unlocked for the subject
function isLevelUnlocked(sub, lvl) {
  const bestGrade = getBestGrade(sub);
  if (bestGrade === 0) {
    return true; // Supervisor has everything unlocked
  }

  const config = STAGE_DATA[lvl - 1];
  if (!config) return false;

  // Mock exams are always unlocked for practice
  if (config.type === 'mock_exam') {
    return true;
  }

  const levelGrade = config.grade;

  // If player's grade is better than the level's grade (lower number = better grade, e.g. 8 < 9)
  if (bestGrade < levelGrade) {
    return true;
  }

  // If player is currently working on this grade
  if (bestGrade === levelGrade) {
    // If it's a normal stage, all 9 normal stages of the grade are unlocked by default
    if (!config.test) {
      return true;
    }

    // If it's a test stage, it unlocks ONLY if all 9 normal stages of this grade are cleared
    const clearedSet = new Set(clearedLevels[sub]);
    const normalLevels = STAGE_DATA.filter(s => s.grade === levelGrade && !s.test && s.type !== 'mock_exam');
    return normalLevels.every(s => clearedSet.has(s.level));
  }

  return false;
}

// Grab DOM References
const screens = {
  home: document.getElementById('screenHome'),
  stages: document.getElementById('screenStages'),
  game: document.getElementById('screenGame')
};

const modals = {
  pause: document.getElementById('modalPause'),
  gameover: document.getElementById('modalGameOver'),
  success: document.getElementById('modalSuccess'),
  allclear: document.getElementById('modalAllClear'),
  settings: document.getElementById('modalSettings'),
  quitConfirm: document.getElementById('modalQuitConfirm'),
  quitWarn: document.getElementById('modalQuitWarn')
};

const hud = {
  grade: document.getElementById('hudGrade'),
  timerText: document.getElementById('hudTimerText'),
  timerBar: document.getElementById('timerBar'),
  lives: document.getElementById('hudLives'),
  targetNumber: document.getElementById('hudTargetNumber')
};

const gridContainer = document.getElementById('gridContainer');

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
          numberRange,
          description: config.description || ''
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

    try {
      const storedPB = localStorage.getItem(`csat_record_${sub}`);
      personalBests[sub] = storedPB ? JSON.parse(storedPB) : {};
      if (typeof personalBests[sub] !== 'object' || personalBests[sub] === null) {
        personalBests[sub] = {};
      }
    } catch (e) {
      personalBests[sub] = {};
    }
  });

}

// --------------------------------------------------------------------------
// 3. UI Actions / Navigation Coordination
// --------------------------------------------------------------------------
function changeScreen(screenName) {
  // Prevent direct access to the game screen if no active game is running (e.g. browser reload)
  if (screenName === 'game' && !isGameActive) {
    alert('잘못된 접근입니다.');
    navigateTo('home');
    return;
  }

  // 1. Show the loading overlay immediately
  const loadingOverlay = document.getElementById('loadingOverlay');
  if (loadingOverlay) {
    loadingOverlay.style.display = 'flex';
    loadingOverlay.classList.remove('fade-out');
  }

  // 2. Switch screen active classes
  Object.keys(screens).forEach(key => {
    if (key === screenName) {
      screens[key].classList.add('active');
    } else {
      screens[key].classList.remove('active');
    }
  });

  // 3. Wait a tiny paint frame (150ms) before fading out smoothly
  if (loadingOverlay) {
    setTimeout(() => {
      loadingOverlay.classList.add('fade-out');
      setTimeout(() => {
        loadingOverlay.style.display = 'none';
      }, 450);
    }, 150);
  }
}

let isModalProgrammaticClose = false;

// Helper to check if any modal is currently active
function getActiveModal() {
  return Object.keys(modals).find(key => modals[key].classList.contains('active'));
}

// Intercept browser back navigation (SPA Routing)
function navigateTo(screenName) {
  closeAllModals(true); // Visually close all modals immediately without triggering history.back()

  if (screenName === 'game') {
    isGameActive = true;
  } else {
    isGameActive = false;
  }

  if (screenName === 'home') {
    // Reset history stack for home and insert exit_intercept below it
    history.replaceState({ screen: 'exit_intercept' }, '');
    history.pushState({ screen: 'home' }, '');
    changeScreen('home');
  } else {
    if (screenName === 'stages') {
      buildStageSelector();
    }
    history.pushState({ screen: screenName }, '');
    changeScreen(screenName);
  }
}

// Global popstate history listener to support browser back transitions
window.addEventListener('popstate', (event) => {
  // If popstate was triggered by programmatically closing a modal, just ignore it
  if (isModalProgrammaticClose) {
    isModalProgrammaticClose = false;
    return;
  }

  const state = event.state || {};

  // Intercept exit state to show Quit Confirmation modal
  if (state.screen === 'exit_intercept') {
    showModal('quitConfirm');
    // Restore the home state so clicking back again will trigger the intercept again
    history.pushState({ screen: 'home' }, '');
    return;
  }

  // Handle modal back navigation (browser back button popped the state)
  const activeModal = getActiveModal();
  if (activeModal && !state.modal) {
    closeAllModals(true); // Close active modal without triggering history.back()

    // Resume the game if the pause modal was closed via back button
    if (activeModal === 'pause') {
      if (isCountdownPaused) {
        isCountdownPaused = false;
        runCountdownOverlay();
      } else if (engine && engine.state === 'paused') {
        engine.resume();
        audio.startBgm();
      }
    }
    return;
  }

  // If the user triggers browser Back gesture / button on the Stages Screen
  if (screens.stages.classList.contains('active')) {
    navigateTo('home');
    return;
  }

  // If the user triggers browser Back gesture / button on the Active Game Screen
  if (screens.game.classList.contains('active') && !activeModal) {
    // Intercept: push the state back to keep viewport on game screen
    history.pushState({ screen: 'game' }, '');

    if (activeCountdownTimer) {
      // Pause during countdown overlay
      clearInterval(activeCountdownTimer);
      activeCountdownTimer = null;
      isCountdownPaused = true;
      showModal('pause');
    } else if (engine && (engine.state === 'memorize' || engine.state === 'input')) {
      // Pause during normal gameplay
      audio.playClick();
      engine.pause();
      audio.stopBgm();
      showModal('pause');
    }
    return;
  }

  // Normal back transition behavior for non-game screens
  if (state.screen !== 'game') {
    isGameActive = false;
  }

  if (state.screen === 'stages') {
    buildStageSelector();
    changeScreen('stages');
  } else {
    // Back to home screen
    if (screens.stages.classList.contains('active')) {
      closeAllModals(true);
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

  // Miss-click prevention: block button clicks for 400ms when success or gameover modal is shown
  if (modalName === 'gameover' || modalName === 'success') {
    isModalClickBlocked = true;
    setTimeout(() => {
      isModalClickBlocked = false;
    }, 400);
  }

  // Sync settings UI switches with current audio state when opening settings
  if (modalName === 'settings') {
    const bgmToggle = document.getElementById('toggleBgm');
    const sfxToggle = document.getElementById('toggleSfx');
    if (bgmToggle) bgmToggle.checked = audio.bgmEnabled;
    if (sfxToggle) sfxToggle.checked = audio.sfxEnabled;
  }

  // Push modal to state without hash if it's not already in the state
  const currentState = history.state || {};
  if (currentState.modal !== modalName) {
    history.pushState({ ...currentState, modal: modalName }, '');
  }
}

function closeAllModals(popped = false) {
  const activeModal = getActiveModal();

  Object.keys(modals).forEach(key => {
    modals[key].classList.remove('active');
  });

  // Clear countdown overlay if any modal is closed / player quitted
  const overlay = document.getElementById('countdownOverlay');
  if (overlay) overlay.classList.remove('show');

  // Go back in history if we closed it programmatically
  const currentState = history.state || {};
  if (!popped && activeModal && currentState.modal && !isModalProgrammaticClose) {
    isModalProgrammaticClose = true;
    history.back();
  }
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

    const subId = `btnSubject${sub.charAt(0).toUpperCase() + sub.slice(1)}`;
    const btn = document.getElementById(subId);
    if (btn) {
      const badge = btn.querySelector('.subject-badge');
      if (badge) {
        if (bestGrade === 0) {
          badge.textContent = '감독관';
        } else {
          badge.textContent = `${bestGrade}등급`;
        }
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

// Emits a high-performance custom canvas confetti explosion from bottom left/right corners
function triggerConfetti() {
  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.top = '0';
  canvas.style.left = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  let width = canvas.width = window.innerWidth;
  let height = canvas.height = window.innerHeight;

  const handleResize = () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  };
  window.addEventListener('resize', handleResize);

  const colors = ['#ff8a8a', '#80deea', '#ffd54f', '#a5d6a7', '#ffb74d', '#b39ddb'];
  const particles = [];

  class Particle {
    constructor(x, y, angle, speed) {
      this.x = x;
      this.y = y;
      const radians = angle * Math.PI / 180;
      this.vx = Math.cos(radians) * speed;
      this.vy = Math.sin(radians) * speed;
      this.color = colors[Math.floor(Math.random() * colors.length)];
      this.width = 6 + Math.random() * 8;
      this.height = 10 + Math.random() * 8;
      this.rotation = Math.random() * 360;
      this.rotationSpeed = (Math.random() - 0.5) * 15;
      this.gravity = 0.25 + Math.random() * 0.2;
      this.drag = 0.98;
      this.opacity = 1;
      this.fadeSpeed = 0.005 + Math.random() * 0.005;
    }

    update() {
      this.vx *= this.drag;
      this.vy *= this.drag;
      this.vy += this.gravity;
      this.x += this.vx;
      this.y += this.vy;
      this.rotation += this.rotationSpeed;
      if (this.y > height) {
        this.opacity -= this.fadeSpeed * 3;
      } else {
        this.opacity -= this.fadeSpeed;
      }
    }

    draw() {
      if (this.opacity <= 0) return;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation * Math.PI / 180);
      ctx.globalAlpha = this.opacity;
      ctx.fillStyle = this.color;
      ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
      ctx.restore();
    }
  }

  // 화면 전체 위쪽(Top)에서 흩날리며 아래로 떨어지는 꽃가루 생성
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * width;
    const y = -20 - Math.random() * 80; // 스폰 시차를 두기 위해 Y축 시작값을 음수 분산 처리
    const angle = 70 + Math.random() * 40; // 70도 ~ 110도 사이 (아래쪽을 향함)
    const speed = 1.5 + Math.random() * 4.5;
    particles.push(new Particle(x, y, angle, speed));
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);

    let active = false;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.update();
      p.draw();
      if (p.opacity > 0) {
        active = true;
      }
    }

    if (active) {
      requestAnimationFrame(tick);
    } else {
      window.removeEventListener('resize', handleResize);
      canvas.remove();
    }
  }

  tick();
}

let promotionToastTimeout = null;

function showPromotionToast(text) {
  audio.playPromotion();
  triggerConfetti(); // Fire celebration confetti!

  const banner = document.getElementById('promotionBanner');
  const bannerText = document.getElementById('promotionText');
  if (!banner || !bannerText) return;

  // Reset any active toast transition
  if (promotionToastTimeout) {
    clearTimeout(promotionToastTimeout);
    banner.classList.remove('show');
    void banner.offsetWidth; // Force browser layout reflow to reset transition
  }

  bannerText.textContent = text;
  banner.classList.add('show');

  promotionToastTimeout = setTimeout(() => {
    banner.classList.remove('show');
    promotionToastTimeout = null;
  }, 2500);
}

// Builds the stage selections window dynamically based on the current subject
function buildStageSelector() {
  const container = document.getElementById('stagesContainer');
  container.innerHTML = '';

  // Calculate the highest unlocked grade to expand it by default
  let activeGrade = 9;
  for (let g = 1; g <= 9; g++) {
    const firstLvl = STAGE_DATA.find(s => s.grade === g && !s.test && s.type !== 'mock_exam');
    if (firstLvl && isLevelUnlocked(currentSubject, firstLvl.level)) {
      activeGrade = g;
      break;
    }
  }

  // 1. Render Mock Exam (모의고사) Group at the very top
  const mockLevels = STAGE_DATA.filter(s => s.type === 'mock_exam');
  if (mockLevels.length > 0) {
    const mockSection = document.createElement('div');
    mockSection.className = 'grade-section collapsed'; // Collapsed by default

    const mockTitle = document.createElement('div');
    mockTitle.className = 'grade-section-title';
    mockTitle.innerHTML = `<span class="grade-tag">모의고사</span>`;
    mockSection.appendChild(mockTitle);

    // Toggle accordion on header tap
    mockTitle.addEventListener('click', () => {
      audio.playClick();
      mockSection.classList.toggle('collapsed');
    });

    const mockGrid = document.createElement('div');
    mockGrid.className = 'stage-btn-grid mock-grid';

    mockLevels.forEach((config, idx) => {
      const lvl = config.level;
      const btn = document.createElement('div');
      btn.className = 'btn-level btn-style1 unlocked'; // Always unlocked for practice

      const cleared = getBestGrade(currentSubject) === 0 || clearedLevels[currentSubject].includes(lvl);
      if (cleared) {
        btn.classList.add('cleared');
      }

      const bestTime = personalBests[currentSubject][lvl];
      const bestTimeText = bestTime !== undefined ? `<span class="lvl-best-time">${bestTime.toFixed(3)}s</span>` : '';

      btn.innerHTML = `
        <span class="lvl-num-small">${idx + 1}</span>
        <span class="lvl-time-large">${config.showTime}s</span>
        ${bestTimeText}
        ${cleared ? `
          <div class="cleared-postit">
            <span class="stage-number">${idx + 1}</span>
            <span class="limit-sec">${config.showTime}s</span>
            ${bestTime !== undefined ? `<span class="duration">${bestTime.toFixed(3)}s</span>` : ''}
          </div>
        ` : ''}
      `;

      btn.addEventListener('click', () => {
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

  // Group STAGE_DATA by grade in O(S) time to optimize accordion grid construction (replaces G * S filters with S + G complexity)
  const stagesByGrade = {};
  STAGE_DATA.forEach(s => {
    if (s.type === 'mock_exam') return;
    if (!stagesByGrade[s.grade]) {
      stagesByGrade[s.grade] = [];
    }
    stagesByGrade[s.grade].push(s);
  });

  // 2. Render CSAT Grade Blocks (9등급 ~ 1등급)
  for (let grade = 9; grade >= 1; grade--) {
    const section = document.createElement('div');
    // Expand only the active grade section
    const isCollapsed = (grade !== activeGrade);
    section.className = isCollapsed ? 'grade-section collapsed' : 'grade-section';

    const title = document.createElement('div');
    title.className = 'grade-section-title';
    title.innerHTML = `<span class="grade-tag grade-${grade}">${grade}등급</span>`;
    section.appendChild(title);

    // Toggle accordion on header tap
    title.addEventListener('click', () => {
      audio.playClick();
      section.classList.toggle('collapsed');
    });

    const grid = document.createElement('div');
    grid.className = 'stage-btn-grid';

    // Select levels for this grade, excluding mock exams via O(1) hash lookup
    const gradeLevels = stagesByGrade[grade] || [];
    if (gradeLevels.length === 0) continue;

    // Render 3x3 Grid for normal stages (1-9)
    gradeLevels.forEach(config => {
      if (config.test) return; // Skip test stage for grid

      const lvl = config.level;
      const displayStageNum = config.stageNum; // Fix negative number issue
      const btn = document.createElement('div');
      btn.className = 'btn-level btn-style1';

      const levelGrade = config.grade;
      const bestGrade = getBestGrade(currentSubject);
      const unlocked = isLevelUnlocked(currentSubject, lvl);
      const cleared = bestGrade === 0 || bestGrade < levelGrade || clearedLevels[currentSubject].includes(lvl);

      if (unlocked) {
        btn.classList.add('unlocked');
        if (cleared) {
          btn.classList.add('cleared');
        }
        const bestTime = personalBests[currentSubject][lvl];
        const bestTimeText = bestTime !== undefined ? `<span class="lvl-best-time">⚡️ ${bestTime.toFixed(3)}s</span>` : '';
        btn.innerHTML = `
          <span class="lvl-num-small">${displayStageNum}</span>
          <span class="lvl-time-large">${config.showTime}s</span>
          ${bestTimeText}
          ${cleared ? `
            <div class="cleared-postit">
              <span class="stage-number">${displayStageNum}</span>
              <span class="limit-sec">${config.showTime}s</span>
              ${bestTime !== undefined ? `<span class="duration">⚡️ ${bestTime.toFixed(3)}s</span>` : ''}
            </div>
          ` : ''}
        `;

        // Touch select to play
        btn.addEventListener('click', () => {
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

    // Render 10th Test Stage as a grid cell at the bottom of the grid
    const testConfig = gradeLevels.find(s => s.test);
    if (testConfig) {
      const testLvl = testConfig.level;
      const testBtn = document.createElement('div');
      testBtn.className = 'btn-level btn-style1 btn-test-action';

      const testUnlocked = isLevelUnlocked(currentSubject, testLvl);
      const bestGrade = getBestGrade(currentSubject);
      const testCleared = bestGrade === 0 || bestGrade < testConfig.grade || clearedLevels[currentSubject].includes(testLvl);

      if (testUnlocked) {
        testBtn.classList.add('unlocked');
        if (testCleared) {
          testBtn.classList.add('cleared');
        }
        const testBest = personalBests[currentSubject][testLvl];
        const bestTimeText = testBest !== undefined ? `<span class="lvl-best-time">⚡️ ${testBest.toFixed(3)}s</span>` : '';
        testBtn.innerHTML = `
          <span class="lvl-num-small">시험</span>
          <span class="lvl-time-large">${testConfig.showTime}s</span>
          ${bestTimeText}
          ${testCleared ? `
            <div class="cleared-postit">
              <span class="stage-number">시험</span>
              <span class="limit-sec">${testConfig.showTime}s</span>
              ${testBest !== undefined ? `<span class="duration">⚡️ ${testBest.toFixed(3)}s</span>` : ''}
            </div>
          ` : ''}
        `;

        testBtn.addEventListener('click', () => {
          audio.playClick();
          currentStageIndex = testLvl - 1;
          navigateTo('game');
          loadAndStartStage(currentStageIndex);
        });
      } else {
        testBtn.classList.add('locked');
        testBtn.innerHTML = '🔒';
      }
      grid.appendChild(testBtn);
    }

    container.appendChild(section);
  }
}

// --------------------------------------------------------------------------
// 4. Game Cycle Operations
// --------------------------------------------------------------------------

// Handles running the 3-second countdown overlay before gameplay starts
function runCountdownOverlay() {
  // Reset active countdown schedule
  if (activeCountdownTimer) {
    clearInterval(activeCountdownTimer);
    activeCountdownTimer = null;
  }

  const overlay = document.getElementById('countdownOverlay');
  if (overlay) overlay.classList.add('show');

  const countValEl = document.querySelector('#countdownOverlay span');
  if (countValEl) countValEl.textContent = '3';

  let countdown = 3;
  audio.playTick();

  activeCountdownTimer = setInterval(() => {
    if (isCountdownPaused) return;

    countdown--;
    if (countdown > 0) {
      if (countValEl) countValEl.textContent = countdown.toString();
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

function loadAndStartStage(stageIndex) {
  if (!engine) return;

  isGameActive = true;

  // Cancel active schedules
  if (activeCountdownTimer) {
    clearInterval(activeCountdownTimer);
    activeCountdownTimer = null;
  }
  isCountdownPaused = false;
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
  hud.grade.textContent = config.type === 'mock_exam' ? '모의고사' : `${config.grade}등급`;
  hud.grade.className = config.type === 'mock_exam' ? 'game-grade-badge' : `game-grade-badge grade-${config.grade}`;
  hud.targetNumber.textContent = engine.currentTargetValue;

  // Update level description
  const descEl = document.getElementById('gameDescription');
  if (descEl) {
    let descText = '';
    if (currentSubject === 'second') {
      const seqStr = (engine && engine.targetSequence) ? engine.targetSequence.join(' ➔ ') : '';
      descText = `제시된 특수 기호를 올바른 순서대로 터치하세요.\n순서: ${seqStr}`;
    } else if (config.description) {
      descText = config.description;
    } else {
      // Default descriptions based on subject
      if (currentSubject === 'korean') {
        descText = '제시된 한글을 사전 순서대로 터치하세요.\n예시) 가나다...';
      } else if (currentSubject === 'math') {
        descText = '제시된 숫자를 크기가 작은 순서대로 터치하세요.\n예시) 123...';
      } else if (currentSubject === 'english') {
        descText = '제시된 알파벳을 사전 순서(대문자 우선)대로 터치하세요.\n예시) A ➔ Z ➔ a ➔ z';
      }
    }
    const displayLvl = config.test ? '시험' : config.stageNum;
    descEl.textContent = `${displayLvl}. ${descText}`;
  }


  hud.timerText.textContent = `${config.showTime.toFixed(3)}s`;
  if (hud.timerBar.tagName === 'path') {
    hud.timerBar.style.strokeDashoffset = '0';
    hud.timerBar.setAttribute('class', 'timer-fill-line');
  } else {
    hud.timerBar.style.transform = 'scaleX(1)';
    hud.timerBar.setAttribute('class', 'timer-fill');
  }

  updateHudLives();

  // Run the countdown overlay
  runCountdownOverlay();
}

// --------------------------------------------------------------------------
// 5. Button Click bindings & Init
// --------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {


  // 1. Fetch configurations & preload custom fonts concurrently first
  // This guarantees fonts are fully ready before any DOM elements (like post-its) are painted.
  try {
    await Promise.all([
      loadStages(),
      document.fonts.load('12px "Nanum Pen Script"'),
      document.fonts.load('12px "Gaegu"'),
      document.fonts.load('12px "Outfit"'),
      document.fonts.load('12px "Share Tech Mono"')
    ]);
    await document.fonts.ready;
  } catch (e) {
    console.warn('Initialization or font preloading failed:', e);
  }

  loadClearedLevels();
  initAdMob(); // Initialize AdMob!
  initAndroidBackButton(); // Listen to native Android Back Button!

  // Initialize history state with exit intercept
  if (!history.state) {
    history.replaceState({ screen: 'exit_intercept' }, '');
    history.pushState({ screen: 'home' }, '');
  }

  // Restore screen state on initial load/refresh (SPA state synchronization)
  const startScreen = (history.state && history.state.screen) || 'home';
  if (startScreen === 'stages') {
    buildStageSelector();
  }
  changeScreen(startScreen);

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
      const isSvg = (hud.timerBar.tagName === 'path');
      if (isSvg) {
        hud.timerBar.style.strokeDashoffset = 120 * (1 - percentage / 100);
      } else {
        hud.timerBar.style.transform = `scaleX(${percentage / 100})`;
      }
      hud.timerText.textContent = `${(msRemaining / 1000).toFixed(3)}s`;

      const baseClass = isSvg ? 'timer-fill-line' : 'timer-fill';
      let targetClass = baseClass;
      if (percentage <= 25) {
        targetClass = `${baseClass} critical`;
      } else if (percentage <= 50) {
        targetClass = `${baseClass} warning`;
      }

      // DOM Optimization: Prevent redundant reflows by only setting attribute when class changes
      if (hud.timerBar.getAttribute('class') !== targetClass) {
        hud.timerBar.setAttribute('class', targetClass);
      }
    },

    onMemorizeEnd: () => {
      hud.targetNumber.textContent = engine.currentTargetValue;
      hud.timerText.textContent = '터치 시작!';
      if (hud.timerBar.tagName === 'path') {
        hud.timerBar.style.strokeDashoffset = '120';
      } else {
        hud.timerBar.style.transform = 'scaleX(0)'; // Drain timer completely
      }
      audio.playTick(); // Play alert tick
    },

    onTileTapSuccess: (value, tileEl) => {
      audio.playClick();
      triggerVibration(15);
      hud.targetNumber.textContent = engine.currentTargetValue || 'Clear!';
    },

    onTileTapFail: (value, expected, tileEl) => {
      audio.playWrong();
      triggerVibration([100, 50, 100]);
      gridContainer.classList.add('shake-flash');
      setTimeout(() => {
        gridContainer.classList.remove('shake-flash');
      }, 220);

      const isGameOver = engine.deductLife();
      updateHudLives();
    },

    onStageClear: (config, clearTimeSec) => {
      audio.playSuccess();
      triggerVibration([50, 30, 50, 30, 100]);

      // 클리어 처리 전의 최고 등급 획득
      const prevBestGrade = getBestGrade(currentSubject);

      saveClearedLevel(currentSubject, config.level);
      updateHomeBestText();

      // Check and save personal best record
      let isNewRecord = false;
      const lvl = config.level;
      const prevBest = personalBests[currentSubject][lvl];
      if (prevBest === undefined || clearTimeSec < prevBest) {
        personalBests[currentSubject][lvl] = clearTimeSec;
        localStorage.setItem(`csat_record_${currentSubject}`, JSON.stringify(personalBests[currentSubject]));
        isNewRecord = true;
      }

      // Update HUD to show clear time during the success state transition
      hud.targetNumber.textContent = isNewRecord ? '신기록!' : '통과!';
      hud.timerText.textContent = isNewRecord ? `👑 ${clearTimeSec.toFixed(3)}s` : `${clearTimeSec.toFixed(3)}s`;

      if (config.test && config.grade === 1) {
        // Level 90: All Clear!
        audio.stopBgm();
        audio.playPromotion();
        const stagesCountEl = document.getElementById('allClearStagesCount');
        if (stagesCountEl) {
          stagesCountEl.textContent = `${STAGE_DATA.length} / ${STAGE_DATA.length}`;
        }
        const descriptionEl = document.querySelector('#modalAllClear .modal-description');
        if (descriptionEl) {
          descriptionEl.innerHTML = `축하합니다! 1등급 최종 시험을 통과하여 감독관으로 임명되었습니다!<br><br>최종 시험 기록: <strong>${clearTimeSec.toFixed(3)}s</strong>${isNewRecord ? ' <span style="color: var(--color-accent);">👑 신기록!</span>' : ''}`;
        }
        showModal('allclear');
        return;
      }

      // Populate Success Modal Data
      document.getElementById('successClearTime').textContent = `${clearTimeSec.toFixed(3)}s`;

      const descEl = document.getElementById('successDesc');
      if (descEl) {
        const promotedGrade = config.grade - 1;
        // 실제 첫 승급 조건: 시험 단계를 클리어했고, 승급된 등급이 기존 최고 등급보다 우수할(작을) 때
        if (config.test && promotedGrade >= 1 && (prevBestGrade === 9 || promotedGrade < prevBestGrade)) {
          descEl.innerHTML = `🎉 <strong style="color: var(--color-accent);">${promotedGrade}등급 승급 달성!</strong>`;
        } else {
          descEl.innerHTML = isNewRecord
            ? '👑 <strong style="color: var(--color-accent);">개인 최고 기록을 경신했습니다!</strong>'
            : `이전 최고 기록: ${prevBest.toFixed(3)}s`;
        }
      }

      // Configure next stage index to load (Smart Next Stage Selector)
      const currentGrade = config.grade;
      const clearedSet = new Set(clearedLevels[currentSubject]);

      // 현재 등급 내의 일반 문제들(test가 아닌 것들, 모의고사 제외)
      const currentGradeNormals = STAGE_DATA.filter(s => s.grade === currentGrade && !s.test && s.type !== 'mock_exam');
      // 아직 안 깬 일반 문제들
      const unclearedNormals = currentGradeNormals.filter(s => !clearedSet.has(s.level));

      let nextStageIndex = -1;
      let nextBtnText = '다음 문항';

      if (config.type === 'mock_exam') {
        // 모의고사인 경우 다음 모의고사로 순차 이동
        const nextLevelNum = config.level + 1;
        if (nextLevelNum <= STAGE_DATA.length && STAGE_DATA[nextLevelNum - 1].type === 'mock_exam') {
          nextStageIndex = nextLevelNum - 1;
        }
      } else if (!config.test) {
        // 일반 단계(1~9번)를 깬 경우
        if ((config.stageNum % 10) === 9) {
          // 9번째 단계에서만 안 깬 빈 단계가 있는지 검사하여 뒤로 보냄
          if (unclearedNormals.length > 0) {
            nextStageIndex = unclearedNormals[0].level - 1;
            nextBtnText = `${unclearedNormals[0].stageNum}번 문항으로`;
          } else {
            // 전부 깼다면 비로소 10번째 시험 단계로 이동
            const testStage = STAGE_DATA.find(s => s.grade === currentGrade && s.test);
            if (testStage) {
              nextStageIndex = testStage.level - 1;
              const targetGrade = currentGrade - 1; // 9등급일 때 8등급 평가시험
              if (targetGrade === 0) {
                nextBtnText = '감독관 임명시험';
              } else {
                nextBtnText = `${targetGrade}등급 평가시험`;
              }
            }
          }
        } else {
          // 1~8번째 단계에서는 무조건 순차적으로 다음 단계로 이동 (다 깨져 있더라도 무조건 다음 번호 문항으로)
          const nextLevelNum = config.level + 1;
          if (nextLevelNum <= STAGE_DATA.length) {
            nextStageIndex = nextLevelNum - 1;
            nextBtnText = '다음 문항';
          }
        }
      } else {
        // 시험 단계(10번)를 통과한 경우 -> 다음 등급(더 높은 등급, 즉 grade - 1)의 첫 번째 일반 단계로 이동
        const nextGrade = currentGrade - 1; // 9등급 통과 시 8등급으로
        if (nextGrade >= 1) {
          const nextGradeFirstNormal = STAGE_DATA.find(s => s.grade === nextGrade && !s.test && s.type !== 'mock_exam');
          if (nextGradeFirstNormal) {
            nextStageIndex = nextGradeFirstNormal.level - 1;
            nextBtnText = '다음 문항';
          }
        }
      }

      const nextBtn = document.getElementById('btnSuccessNext');
      if (nextStageIndex !== -1 && nextStageIndex < STAGE_DATA.length) {
        nextBtn.style.display = 'block';
        nextStageIndexToLoad = nextStageIndex;
        nextBtn.textContent = nextBtnText;
      } else {
        nextBtn.style.display = 'none';
        nextStageIndexToLoad = null;
      }

      // Show the Success Modal with a short delay to let the user see the board
      setTimeout(() => {
        showModal('success');

        // 팝업이 화면에 나타난 후에 꽃가루를 양옆 아래에서 위로 쏘아 올림
        const promotedGrade = config.grade - 1;
        if (config.test && promotedGrade >= 1 && (prevBestGrade === 9 || promotedGrade < prevBestGrade)) {
          triggerConfetti();
        }
      }, 800);
    },

    onTimeout: () => {
      // Memorize phase time limit exceeded
      triggerVibration([120, 60, 120]);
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
      triggerVibration([200, 100, 200, 100, 400]);
      showModal('gameover');
    },

    onAllClear: () => {
      audio.stopBgm();
      audio.playPromotion();
      const stagesCountEl = document.getElementById('allClearStagesCount');
      if (stagesCountEl) {
        stagesCountEl.textContent = `${STAGE_DATA.length} / ${STAGE_DATA.length}`;
      }
      showModal('allclear');
      triggerConfetti();
      setTimeout(triggerConfetti, 700); // Double celebratory cannon blast!
    }
  });

  // Restore records and construct layouts
  updateHomeBestText();

  // Subject Area button click bindings
  const subjectButtons = ['korean', 'math', 'english', 'second'];
  subjectButtons.forEach(sub => {
    const subId = `btnSubject${sub.charAt(0).toUpperCase() + sub.slice(1)}`;
    document.getElementById(subId).addEventListener('click', () => {
      audio.playClick();
      currentSubject = sub;

      // Update stages screen header dynamically
      document.getElementById('stagesTitle').textContent = `${SUBJECTS[sub]}`;

      // Update best record on stages screen
      const bestGrade = getBestGrade(sub);
      const bestRecordEl = document.getElementById('stagesBestRecord');
      bestRecordEl.className = 'stages-best-record grade-tag';
      if (bestGrade === 0) {
        bestRecordEl.textContent = `감독관`;
        bestRecordEl.classList.add('supervisor-master');
      } else {
        bestRecordEl.textContent = `${bestGrade}등급`;
        bestRecordEl.classList.add(`grade-${bestGrade}`);
      }

      buildStageSelector();
      navigateTo('stages');
    });
  });

  // Quit Game Action
  document.getElementById('btnQuit').addEventListener('click', () => {
    audio.playClick();
    showModal('quitConfirm');
  });

  // Quit Confirm Modal Button bindings
  document.getElementById('btnQuitYes').addEventListener('click', () => {
    audio.playClick();
    closeAllModals();

    // If running inside Cordova hybrid wrapper, exit app cleanly
    if (window.cordova && navigator.app && navigator.app.exitApp) {
      navigator.app.exitApp();
      return;
    }

    // If running inside Capacitor hybrid wrapper, exit app cleanly
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
      window.Capacitor.Plugins.App.exitApp();
      return;
    }

    // Web browser close fallback
    window.close();
    setTimeout(() => {
      showModal('quitWarn');
    }, 100);
  });

  document.getElementById('btnQuitNo').addEventListener('click', () => {
    audio.playClick();
    closeAllModals();
  });

  document.getElementById('btnQuitWarnOk').addEventListener('click', () => {
    audio.playClick();
    closeAllModals();
  });

  // Back from level selector
  document.getElementById('btnStagesBack').addEventListener('click', () => {
    audio.playClick();
    navigateTo('home');
  });

  // Game active control actions
  document.getElementById('btnGamePause').addEventListener('click', () => {
    audio.playClick();
    engine.pause();
    audio.stopBgm();
    showModal('pause');
  });

  document.getElementById('btnGameSettings').addEventListener('click', () => {
    audio.playClick();
    engine.pause();
    audio.stopBgm();
    showModal('settings');
  });

  document.getElementById('btnResume').addEventListener('click', () => {
    audio.playClick();
    if (isCountdownPaused) {
      isCountdownPaused = false;
      closeAllModals();
      runCountdownOverlay();
    } else {
      closeAllModals();
      engine.resume();
      audio.startBgm();
    }
  });

  // Pause menu quit button
  document.getElementById('btnPauseQuit').addEventListener('click', () => {
    audio.playClick();
    navigateTo('stages');
  });

  // Retry level actions
  document.getElementById('btnRetry').addEventListener('click', () => {
    if (isModalClickBlocked) return;
    audio.playClick();
    closeAllModals();

    // Show ad if applicable, then start the level
    triggerInterstitialAd(() => {
      loadAndStartStage(currentStageIndex);
    });
  });

  document.getElementById('btnGameOverHome').addEventListener('click', () => {
    if (isModalClickBlocked) return;
    audio.playClick();
    closeAllModals();

    // Show ad if applicable, then navigate to stages
    triggerInterstitialAd(() => {
      navigateTo('stages');
    });
  });


  document.getElementById('btnSuccessNext').addEventListener('click', () => {
    if (isModalClickBlocked) return;
    audio.playClick();
    closeAllModals();
    if (nextStageIndexToLoad !== null) {
      loadAndStartStage(nextStageIndexToLoad);
    }
  });

  document.getElementById('btnSuccessHome').addEventListener('click', () => {
    audio.playClick();
    closeAllModals();
    navigateTo('stages');
  });

  document.getElementById('btnAllClearHome').addEventListener('click', () => {
    audio.playClick();
    closeAllModals();
    navigateTo('home');
  });

  document.getElementById('btnSettingsClose').addEventListener('click', () => {
    audio.playClick();
    closeAllModals();
    if (isGameActive) {
      showModal('pause');
    }
  });



  document.getElementById('btnSettings').addEventListener('click', () => {
    audio.playClick();
    showModal('settings');
  });

  // Audio switch triggers
  document.getElementById('toggleBgm').addEventListener('change', (e) => {
    audio.setBgmEnabled(e.target.checked);
  });

  document.getElementById('toggleSfx').addEventListener('change', (e) => {
    audio.setSfxEnabled(e.target.checked);
  });

  // WebView screen zoom/double-tap defense helper
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) {
      e.preventDefault(); // Defend multi-tap zooms
    }
  }, { passive: false });

  // No duplicate loading overlay fade-out needed here as changeScreen manages it centrally.
});
