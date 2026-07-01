/**
 * CSAT Physical Time-Attack Game Engine
 * Highly optimized for mobile webview (Capacitor) environments.
 * Prevents GC lag through DOM tile pooling and ensures precision timing with requestAnimationFrame.
 */

const CHARACTER_POOLS = {
  korean: '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후',
  math: Array.from({ length: 99 }, (_, i) => i + 1),
  english: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  second: '!@#$%^&*()~_+`{}|[]\\:";\'<>?,./₩'
};

export class GameEngine {
  constructor(options = {}) {
    this.gridContainer = options.gridContainer;
    this.stageList = options.stageList || [];
    this.currentLevelIndex = 0; // 0-based index
    this.lives = 1; // Sudden death: 1 life only
    this.maxLives = 1;
    this.score = 0;

    // Engine states: 'idle' | 'ready' | 'memorize' | 'input' | 'paused' | 'success' | 'fail' | 'gameover' | 'allclear'
    this.state = 'idle';
    this.levelConfig = null;

    // Core game play variables
    this.tiles = []; // Internal array representing state of visible tiles: { index, value, clicked }
    this.targetSequence = []; // Sorted values to click in order
    this.currentTargetValue = null; // Next value the player must click

    // Scheduler variables
    this.timeLimit = 0; // ms (memorize phase duration)
    this.timeElapsed = 0; // ms
    this.lastFrameTime = 0; // ms
    this.timerRequestId = null;

    // Object Pooling: Max size is 5x5 = 25 tiles
    this.tilePool = [];
    this.poolSize = 25;

    // Event callbacks
    this.callbacks = {
      onStateChange: options.onStateChange || (() => { }),
      onTick: options.onTick || (() => { }), // (percentageRemaining, timeRemainingMs)
      onMemorizeEnd: options.onMemorizeEnd || (() => { }), // Called when numbers are covered
      onTileTapSuccess: options.onTileTapSuccess || (() => { }), // (value, tileElement)
      onTileTapFail: options.onTileTapFail || (() => { }), // (value, expectedValue, tileElement)
      onStageClear: options.onStageClear || (() => { }), // (levelInfo, clearTimeSec)
      onTimeout: options.onTimeout || (() => { }),
      onGameOver: options.onGameOver || (() => { }),
      onAllClear: options.onAllClear || (() => { })
    };

    this.inputStartTime = 0;
    this.inputPauseTime = 0;

    this.initTilePool();
    this.applyWebViewDefense();
  }

  /**
   * Initializes a fixed pool of 25 tile DOM elements.
   * This is done ONCE at startup to defend against Garbage Collection (GC) lag.
   */
  initTilePool() {
    if (!this.gridContainer) return;

    this.gridContainer.innerHTML = '';
    this.tilePool = [];

    for (let i = 0; i < this.poolSize; i++) {
      const tile = document.createElement('div');
      tile.className = 'game-tile btn-style1';
      tile.dataset.index = i;
      tile.style.display = 'none'; // Hidden by default

      // Mobile touch optimization: listen to pointerdown for zero-lag physical reaction
      tile.addEventListener('pointerdown', (e) => this.onTileTouch(i, e));

      // Prevent browser default actions on touch to block zoom & gestures
      tile.addEventListener('touchstart', (e) => {
        if (e.cancelable) e.preventDefault();
      }, { passive: false });

      this.gridContainer.appendChild(tile);
      this.tilePool.push(tile);
    }
  }

  /**
   * Defensive measures for Capacitor / Mobile WebView.
   * Prevents scroll bouncing, zoom gestures, text selection, and context menus.
   */
  applyWebViewDefense() {
    // Disable text selection and copy/paste triggers
    document.documentElement.style.webkitUserSelect = 'none';
    document.documentElement.style.userSelect = 'none';
    document.documentElement.style.webkitTouchCallout = 'none';

    // Disable context menus
    window.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    }, { capture: true });

    // Block scroll/bounce behavior in the game viewport
    document.body.addEventListener('touchmove', (e) => {
      if (!e.target.closest('.scrollable')) {
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });
  }

  /**
   * Set engine state and notify coordinator
   */
  setState(newState) {
    this.state = newState;
    this.callbacks.onStateChange(newState);
  }

  /**
   * Loads a stage and updates the DOM pool with visible numbers
   */
  loadStage(levelIndex, subject = 'math') {
    this.stopTimer();

    if (levelIndex < 0 || levelIndex >= this.stageList.length) {
      if (levelIndex >= this.stageList.length) {
        this.setState('allclear');
        this.callbacks.onAllClear();
      }
      return;
    }

    this.currentLevelIndex = levelIndex;
    this.levelConfig = this.stageList[levelIndex];
    const { gridSize, showTime } = this.levelConfig;

    this.timeLimit = showTime * 1000;
    this.timeElapsed = 0;

    // Setup Grid columns
    this.gridContainer.style.gridTemplateColumns = `repeat(${gridSize}, 1fr)`;
    this.gridContainer.style.gridTemplateRows = `repeat(${gridSize}, 1fr)`;

    // Populate tile values based on game subject and mode
    const numTiles = gridSize * gridSize;
    const pool = CHARACTER_POOLS[subject] || CHARACTER_POOLS.math;
    const { values, targetSequence } = this.generateTileValues(numTiles, this.levelConfig.mode, pool);

    this.targetSequence = targetSequence;
    this.currentTargetValue = this.targetSequence[0];

    // Reset and configure pooled elements (numbers hidden initially during countdown/ready)
    this.tiles = [];
    for (let i = 0; i < this.poolSize; i++) {
      const tileEl = this.tilePool[i];
      if (i < numTiles) {
        const val = values[i];
        this.tiles.push({ index: i, value: val, clicked: false });

        tileEl.textContent = ''; // Blank during countdown
        tileEl.style.display = 'flex';
        tileEl.className = 'game-tile btn-style1 active covered'; // Hidden view
      } else {
        tileEl.style.display = 'none';
        tileEl.className = 'game-tile btn-style1';
      }
    }

    this.setState('ready');
  }

  /**
   * Helper to select and shuffle dynamic character pool values
   */
  generateTileValues(count, mode, pool) {
    let selectRange = pool;

    if (mode === 'fixed_start') {
      // Type 1: select a fixed range from index 0 of size `count`
      selectRange = pool.slice(0, count);
    } else if (mode === 'contiguous_random') {
      // Type 2: select a contiguous slice of size `count` starting from a random index
      const maxStart = pool.length - count;
      const startIdx = maxStart > 0 ? Math.floor(Math.random() * (maxStart + 1)) : 0;
      selectRange = pool.slice(startIdx, startIdx + count);
    } else {
      // Type 3: select `count` random unique items from the entire pool
      const poolCopy = [...pool];
      for (let i = poolCopy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = poolCopy[i];
        poolCopy[i] = poolCopy[j];
        poolCopy[j] = temp;
      }
      selectRange = poolCopy.slice(0, count);
    }

    // Shuffle the final selectRange so they are scattered on the grid
    const tilesValues = [...selectRange];
    for (let i = tilesValues.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = tilesValues[i];
      tilesValues[i] = tilesValues[j];
      tilesValues[j] = temp;
    }

    return {
      values: tilesValues,
      // Target sequence sorted by their index in the original pool
      targetSequence: [...selectRange].sort((a, b) => pool.indexOf(a) - pool.indexOf(b))
    };
  }

  /**
   * Starts the memorization timer loop and reveals numbers
   */
  startStage() {
    if (this.state !== 'ready' && this.state !== 'paused') return;

    this.setState('memorize'); // Enter memorization phase

    // Reveal numbers for the player to memorize
    this.tiles.forEach(tileState => {
      if (!tileState.clicked) {
        const tileEl = this.tilePool[tileState.index];
        tileEl.textContent = tileState.value;
        tileEl.className = 'game-tile btn-style1 active'; // Remove covered class
      }
    });

    this.lastFrameTime = performance.now();
    this.startTimer();
  }

  /**
   * Precision Scheduler using requestAnimationFrame for memorization countdown
   */
  startTimer() {
    if (this.timerRequestId) cancelAnimationFrame(this.timerRequestId);

    const loop = (timestamp) => {
      if (this.state !== 'memorize') return;

      const delta = timestamp - this.lastFrameTime;
      this.lastFrameTime = timestamp;

      this.timeElapsed += delta;
      const remaining = Math.max(0, this.timeLimit - this.timeElapsed);
      const percentage = (remaining / this.timeLimit) * 100;

      this.callbacks.onTick(percentage, remaining);

      if (this.timeElapsed >= this.timeLimit) {
        this.stopTimer();
        this.coverNumbers(); // Cover numbers and transition to input phase
      } else {
        this.timerRequestId = requestAnimationFrame(loop);
      }
    };

    this.timerRequestId = requestAnimationFrame(loop);
  }

  stopTimer() {
    if (this.timerRequestId) {
      cancelAnimationFrame(this.timerRequestId);
      this.timerRequestId = null;
    }
  }

  pause() {
    if (this.state !== 'memorize' && this.state !== 'input') return;
    this.prePauseState = this.state;
    this.setState('paused');
    this.stopTimer();
    if (this.prePauseState === 'input') {
      this.inputPauseTime = performance.now();
    } else if (this.prePauseState === 'memorize') {
      // Hide active tile values immediately to prevent cheating via pause screenshotting
      this.tiles.forEach(tileState => {
        if (!tileState.clicked) {
          const tileEl = this.tilePool[tileState.index];
          tileEl.textContent = '';
          tileEl.className = 'game-tile btn-style1 active covered';
        }
      });
    }
  }

  resume() {
    if (this.state !== 'paused') return;
    this.setState(this.prePauseState);
    if (this.state === 'memorize') {
      // Reveal the numbers again to resume memorization phase
      this.tiles.forEach(tileState => {
        if (!tileState.clicked) {
          const tileEl = this.tilePool[tileState.index];
          tileEl.textContent = tileState.value;
          tileEl.className = 'game-tile btn-style1 active';
        }
      });
      this.lastFrameTime = performance.now();
      this.startTimer();
    } else if (this.state === 'input') {
      const pauseDuration = performance.now() - this.inputPauseTime;
      this.inputStartTime += pauseDuration;
    }
  }

  /**
   * Hides all numbers on the tiles to start the user input phase
   */
  coverNumbers() {
    this.setState('input');
    this.inputStartTime = performance.now();
    this.inputPauseTime = 0;

    this.tiles.forEach(tileState => {
      if (!tileState.clicked) {
        const tileEl = this.tilePool[tileState.index];
        tileEl.textContent = ''; // Clear text content for security
        tileEl.className = 'game-tile btn-style1 active covered'; // Hide values via CSS and class styling
      }
    });

    this.callbacks.onMemorizeEnd();
  }

  /**
   * Process tile tap (only active during input phase)
   */
  onTileTouch(index, event) {
    if (event) {
      event.preventDefault();
      if (event.pointerType === 'mouse' && event.button !== 0) return;
    }

    // Ignore taps unless we are in the input guessing phase
    if (this.state !== 'input') return;

    const tileState = this.tiles[index];
    const tileEl = this.tilePool[index];

    // Ignore already clicked tiles
    if (!tileState || tileState.clicked) return;

    const tappedVal = tileState.value;

    if (tappedVal === this.currentTargetValue) {
      // Tap SUCCESS (Correct tile)
      tileState.clicked = true;
      tileEl.textContent = tappedVal; // Restore number text
      tileEl.className = 'game-tile btn-style1 clicked'; // Mark as clicked/resolved

      // Check if this is the last number in sequence
      const nextIndex = this.targetSequence.indexOf(tappedVal) + 1;
      if (nextIndex >= this.targetSequence.length) {
        this.currentTargetValue = null;
        this.callbacks.onTileTapSuccess(tappedVal, tileEl);
        // Stage cleared!
        this.setState('success');
        const clearTimeMs = performance.now() - this.inputStartTime;
        const clearTimeSec = parseFloat((clearTimeMs / 1000).toFixed(3));
        this.callbacks.onStageClear(this.levelConfig, clearTimeSec);
      } else {
        // Move to next target number
        this.currentTargetValue = this.targetSequence[nextIndex];

        // Random Location Mode: Shuffle remaining hidden tile values dynamically for 5x5 grids!
        if (this.levelConfig.gridSize === 5) {
          this.shuffleRemainingTiles();
        }
        this.callbacks.onTileTapSuccess(tappedVal, tileEl);
      }
    } else {
      // Tap FAIL (Wrong tile)
      // Reveal only the clicked tile, mark it as wrong
      tileEl.textContent = tappedVal;
      tileEl.className = 'game-tile btn-style1 wrong';
      this.setState('fail');
      this.callbacks.onTileTapFail(tappedVal, this.currentTargetValue, tileEl);
    }
  }

  /**
   * Shuffles unclicked values across remaining tiles in Random Location Mode
   * Re-shuffles the underlying hidden values without mutating DOM hierarchy
   */
  shuffleRemainingTiles() {
    const unclickedTiles = this.tiles.filter(t => !t.clicked);
    if (unclickedTiles.length <= 1) return;

    // Extract unclicked values
    const unclickedValues = unclickedTiles.map(t => t.value);

    // Shuffle the values
    for (let i = unclickedValues.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = unclickedValues[i];
      unclickedValues[i] = unclickedValues[j];
      unclickedValues[j] = temp;
    }

    // Re-assign values (texts remain hidden/empty until correctly clicked)
    unclickedTiles.forEach((tileState, i) => {
      tileState.value = unclickedValues[i];
    });
  }

  /**
   * Reveals all remaining numbers on failure
   */
  revealAllNumbers() {
    this.tiles.forEach(tileState => {
      if (!tileState.clicked) {
        const tileEl = this.tilePool[tileState.index];
        tileEl.textContent = tileState.value;
        tileEl.className = 'game-tile btn-style1 active'; // Remove covered class, restore styling
      }
    });
  }

  deductLife() {
    this.lives--;
    if (this.lives <= 0) {
      this.setState('gameover');
      this.callbacks.onGameOver();
      return true; // Game Over triggered
    }
    return false;
  }

  resetLives() {
    this.lives = this.maxLives;
  }
}
