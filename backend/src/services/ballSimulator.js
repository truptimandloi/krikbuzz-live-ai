import mongoose from 'mongoose';
import {
  loadMatchContext,
  matchNeedsSync,
  persistNextDelivery,
  syncMatchDocument,
} from './ballPersistence.js';
import { generateNextDelivery } from './deliveryGenerator.js';
import { DEFAULT_MAX_OVERS, startNextCycle } from './scoreEngine.js';

export const DEMO_MATCH_ID = 'demo';
export const DEFAULT_SIMULATOR_INTERVAL_MS = 3000;

let simulatorState = null;

const createEmptyRuntime = () => ({
  isRunning: false,
  isTickInFlight: false,
  needsResync: false,
  timer: null,
  matchId: DEMO_MATCH_ID,
  intervalMs: DEFAULT_SIMULATOR_INTERVAL_MS,
  maxOvers: DEFAULT_MAX_OVERS,
  continuous: true,
  match: null,
  state: null,
});

const clearTimer = (runtime) => {
  if (runtime?.timer) {
    clearInterval(runtime.timer);
    runtime.timer = null;
  }
};

const stopInternal = () => {
  if (!simulatorState) {
    return;
  }

  clearTimer(simulatorState);
  simulatorState.isRunning = false;
};

const resyncFromDatabase = async (runtime) => {
  const context = await loadMatchContext(runtime.matchId, {
    maxOvers: runtime.maxOvers,
    continuous: runtime.continuous,
  });
  if (!context) {
    console.warn(`[simulator] Match "${runtime.matchId}" not found. Stopping simulator.`);
    stopInternal();
    return false;
  }

  runtime.match = context.match;
  runtime.state = context.state;

  if (matchNeedsSync(runtime.match, runtime.state)) {
    runtime.match = await syncMatchDocument(runtime.matchId, runtime.state);
  }

  runtime.needsResync = false;
  return true;
};

const runTick = async (runtime, deliveryFn) => {
  if (!runtime.isRunning || runtime.isTickInFlight) {
    return null;
  }

  if (mongoose.connection.readyState !== 1) {
    console.warn('[simulator] Database disconnected. Skipping delivery tick.');
    runtime.needsResync = true;
    return null;
  }

  runtime.isTickInFlight = true;

  try {
    if (runtime.needsResync) {
      const ok = await resyncFromDatabase(runtime);
      if (!ok) {
        return null;
      }
    }

    if (runtime.state.isMatchComplete && !runtime.continuous) {
      console.log(`[simulator] Match "${runtime.matchId}" is completed. Stopping simulator.`);
      stopInternal();
      return null;
    }

    // Prepare next-cycle batters/bowler when rolling over so commentary matches the fresh cycle
    const generatorState =
      runtime.continuous && runtime.state.isCycleComplete
        ? startNextCycle(runtime.state, {
            teamA: runtime.match.teamA,
            teamB: runtime.match.teamB,
          })
        : runtime.state;

    const previousCycle = runtime.state.cycle;
    const outcome = deliveryFn(generatorState);
    const result = await persistNextDelivery(runtime.match, runtime.state, outcome, {
      maxOvers: runtime.maxOvers,
      continuous: runtime.continuous,
    });

    runtime.match = result.match;
    runtime.state = result.state;

    if (runtime.state.cycle > previousCycle) {
      console.log(
        `[simulator] Started new cycle ${runtime.state.cycle} for "${runtime.matchId}" at seq ${result.ball.seq}`
      );
    }

    if (runtime.state.isCycleComplete && runtime.continuous) {
      console.log(
        `[simulator] Completed cycle ${runtime.state.cycle} for "${runtime.matchId}" (${runtime.state.totalRuns}/${runtime.state.wickets} in ${runtime.state.overs} ov, target ${runtime.state.target}). Next delivery will start cycle ${runtime.state.cycle + 1}.`
      );
    } else if (runtime.state.isMatchComplete) {
      console.log(
        `[simulator] Match "${runtime.matchId}" finished (${runtime.state.totalRuns}/${runtime.state.wickets} in ${runtime.state.overs} ov). Stopping simulator.`
      );
      stopInternal();
    }

    return result;
  } catch (error) {
    if (error?.code === 11000) {
      console.warn(
        `[simulator] Duplicate seq detected for "${runtime.matchId}". Resyncing from database before next delivery.`
      );
    } else if (error?.ballPersisted) {
      console.error(
        `[simulator] Ball seq ${error.savedBall?.seq} saved but failed to update match score. Will resync on next tick:`,
        error.message
      );
    } else {
      console.error('[simulator] Failed to generate/persist delivery:', error.message);
    }

    runtime.needsResync = true;
    return null;
  } finally {
    runtime.isTickInFlight = false;
  }
};

export const startDemoBallSimulator = async (options = {}) => {
  if (simulatorState?.isRunning) {
    console.log(`[simulator] Simulator is already running for "${simulatorState.matchId}".`);
    return { started: false, reason: 'already_running', status: getSimulatorStatus() };
  }

  if (mongoose.connection.readyState !== 1) {
    console.warn('[simulator] Database is not connected. Skipping demo ball simulator startup.');
    return { started: false, reason: 'db_not_connected', status: getSimulatorStatus() };
  }

  const matchId = options.matchId || DEMO_MATCH_ID;
  const intervalMs = options.intervalMs ?? DEFAULT_SIMULATOR_INTERVAL_MS;
  const maxOvers = options.maxOvers ?? DEFAULT_MAX_OVERS;
  const continuous = options.continuous ?? true;
  const deliveryFn = options.deliveryGenerator || generateNextDelivery;

  const context = await loadMatchContext(matchId, { maxOvers, continuous });
  if (!context) {
    console.warn(
      `[simulator] Demo match "${matchId}" not found. Run "npm --prefix backend run seed:demo" first.`
    );
    return { started: false, reason: 'match_not_found', status: getSimulatorStatus() };
  }

  const runtime = createEmptyRuntime();
  runtime.matchId = matchId;
  runtime.intervalMs = intervalMs;
  runtime.maxOvers = maxOvers;
  runtime.continuous = continuous;
  runtime.match = context.match;
  runtime.state = context.state;

  if (runtime.state.isMatchComplete && !continuous) {
    console.log(
      `[simulator] Match "${matchId}" is already completed (${runtime.state.lastSeq} balls stored). No new deliveries will be generated.`
    );
    simulatorState = runtime;
    return { started: false, reason: 'match_completed', status: getSimulatorStatus() };
  }

  // Ensure demo match is marked live and score matches stored balls (never resets existing balls)
  if (matchNeedsSync(runtime.match, runtime.state)) {
    runtime.match = await syncMatchDocument(matchId, runtime.state);
  }

  runtime.isRunning = true;
  simulatorState = runtime;

  console.log(
    `[simulator] Started for "${matchId}" (cycle ${runtime.state.cycle}, resuming from seq ${runtime.state.lastSeq + 1}, innings ${runtime.state.currentInnings}, ${runtime.state.totalRuns}/${runtime.state.wickets} in ${runtime.state.overs} ov, interval ${intervalMs}ms, continuous=${continuous})`
  );

  runtime.timer = setInterval(() => {
    void runTick(runtime, deliveryFn);
  }, intervalMs);

  // Do not block process shutdown if only the timer remains
  if (typeof runtime.timer.unref === 'function') {
    runtime.timer.unref();
  }

  return { started: true, reason: 'started', status: getSimulatorStatus() };
};

export const stopDemoBallSimulator = () => {
  if (!simulatorState?.isRunning) {
    return;
  }

  console.log(`[simulator] Stopping simulator for "${simulatorState.matchId}"...`);
  stopInternal();
};

export const getSimulatorStatus = () => ({
  isRunning: Boolean(simulatorState?.isRunning),
  matchId: simulatorState?.matchId || DEMO_MATCH_ID,
  cycle: simulatorState?.state?.cycle ?? 1,
  currentSeq: simulatorState?.state?.lastSeq ?? 0,
  innings: simulatorState?.state?.currentInnings ?? 1,
  intervalMs: simulatorState?.intervalMs ?? DEFAULT_SIMULATOR_INTERVAL_MS,
  continuous: simulatorState?.continuous ?? true,
});
