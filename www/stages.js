/**
 * CSAT Physical Time-Attack Game Stage Data Generator
 * Generates 90 stages mapping to 9 grades with progressive difficulty,
 * grid sizes, modes, and precise timing curves.
 */

export function generateStageData() {
  const stages = [];
  for (let level = 1; level <= 90; level++) {
    // 10 levels per grade, from 9등급 down to 1등급.
    // Level 1-10: 9등급, Level 11-20: 8등급, ..., Level 81-90: 1등급
    const grade = 10 - Math.ceil(level / 10);
    const test = level % 10 === 0; // The 10th stage of each grade is the grade-cut test
    
    let gridSize;
    let mode;
    let showTime;
    let numberRange;
    
    if (level <= 30) {
      gridSize = 3;
      numberRange = { min: 1, max: 9 };
      const ratio = (level - 1) / 29;
      showTime = parseFloat((3.0 - (3.0 - 0.5) * ratio).toFixed(3));
    } else if (level <= 60) {
      gridSize = 4;
      numberRange = { min: 1, max: 50 }; // Range expanded up to 50
      const ratio = (level - 31) / 29;
      showTime = parseFloat((2.0 - (2.0 - 0.3) * ratio).toFixed(3));
    } else {
      gridSize = 5;
      numberRange = { min: 1, max: 99 }; // Range expanded up to 99
      const ratio = (level - 61) / 29;
      showTime = parseFloat((1.2 - (1.2 - 0.1) * ratio).toFixed(3));
    }

    if (test) {
      mode = 'random_spread';
    } else {
      const innerStageNum = ((level - 1) % 10) + 1;
      const groupIdx = (innerStageNum - 1) % 3;
      if (groupIdx === 0) mode = 'fixed_start';
      else if (groupIdx === 1) mode = 'contiguous_random';
      else mode = 'random_spread';
    }
    
    stages.push({
      level,
      grade,
      test,
      gridSize,
      mode,
      showTime,
      numberRange
    });
  }
  return stages;
}

// Generate immediately and make it available globally for vanilla compatibility
if (typeof window !== 'undefined') {
  window.generateStageData = generateStageData;
  window.STAGE_DATA = generateStageData();
}
