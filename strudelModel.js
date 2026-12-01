const StrudelModel = (() => {
  // Main arrangement: [2 silence, 6 drumsIntro, 8 main, 8 main, 4 variation, 5 main, 7 silence, 6 drumsOutro, 10 silence]
  const SECTIONS = [
    { label: "silence", count: 2 },
    { label: "drumsIntro", count: 6 },
    { label: "main", count: 8 },
    { label: "main", count: 8 },
    { label: "variation", count: 4 },
    { label: "main", count: 5 },
    { label: "silence", count: 7 },
    { label: "drumsOutro", count: 6 },
    { label: "silence", count: 10 }
  ];
  const TOTAL_CYCLES = SECTIONS.reduce((n, s) => n + s.count, 0); // 56

  // Which ride is selected per step, exactly as in Strudel:
  // let path = "<1 0 0 2 1 2 0 2>"
  // rideB if path==0, rideA if path==1, rideC if path==2
  const RIDE_PATH = [1, 0, 0, 2, 1, 2, 0, 2];
  const RIDE_NAMES = ["rideB", "rideA", "rideC"];

  function sectionIndexForCycle(cycleIdx) {
    let acc = 0;
    for (let i = 0; i < SECTIONS.length; i++) {
      acc += SECTIONS[i].count;
      if (cycleIdx < acc) return i;
    }
    return SECTIONS.length - 1;
  }

  function sectionStartCycle(sectionIdx) {
    let acc = 0;
    for (let i = 0; i < sectionIdx; i++) acc += SECTIONS[i].count;
    return acc;
  }

  // Which ride pattern plays during a given global cycle?
  // In Strudel, the ride is only stacked inside "main" and "variation" sections.
  // During silence/drumsIntro/drumsOutro it's not playing at all.
  function rideAtCycle(cycleIdx) {
    if (cycleIdx < 0 || cycleIdx >= TOTAL_CYCLES) return null;
    const sectionIdx = sectionIndexForCycle(cycleIdx);
    const section = SECTIONS[sectionIdx];
    if (section.label !== "main" && section.label !== "variation") return null;

    // The path pattern steps per cycle, independent of section.
    // But note: within a single section it restarts? In Strudel's top-level
    // arrange, the path is evaluated per-cycle since the whole stack is
    // evaluated per-cycle. The pattern position is absolute cycle number.
    const step = cycleIdx % RIDE_PATH.length;
    const which = RIDE_PATH[step];
    return RIDE_NAMES[which];
  }

  // --- Cycle clock ---
  // Strudel runs at 86 BPM with cpm(86/4), so one cycle = 4 beats = 86/4 cycles/min.
  // At 86/4 = 21.5 cycles per minute = 2.7906977 seconds per cycle.
  // But the actual audio file may be exported from Strudel which uses a different
  // rounding. We compute cycles/second from the audio duration itself:
  //   cyclesPerSecond = TOTAL_CYCLES / audio.duration
  // This is the exact model Strudel uses, so no approximation.

  let cyclesPerSecond = 0;
  let totalDuration = 0;

  function configure(duration) {
    totalDuration = duration;
    cyclesPerSecond = duration > 0 ? TOTAL_CYCLES / duration : 0;
  }

  function cycleAtTime(t) {
    if (cyclesPerSecond <= 0) return -1;
    return Math.floor(t * cyclesPerSecond);
  }

  function timeOfCycleStart(cycleIdx) {
    if (cyclesPerSecond <= 0) return 0;
    return cycleIdx / cyclesPerSecond;
  }

  function cycleProgress(t) {
    if (cyclesPerSecond <= 0) return 0;
    const c = t * cyclesPerSecond;
    return c - Math.floor(c);
  }

  function getSection(cycleIdx) {
    const idx = sectionIndexForCycle(cycleIdx);
    return SECTIONS[idx];
  }

  return {
    SECTIONS,
    TOTAL_CYCLES,
    RIDE_PATH,
    RIDE_NAMES,
    configure,
    cycleAtTime,
    timeOfCycleStart,
    cycleProgress,
    rideAtCycle,
    getSection,
    sectionIndexForCycle,
    sectionStartCycle
  };
})();

export default StrudelModel;