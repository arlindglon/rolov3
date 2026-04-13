import { create } from 'zustand';
import {
  Dozen,
  getDozen,
  HistoryEntry,
  generateMasterPrediction,
  analyzeHistory,
  calculateWinRate,
  detectPattern,
  Prediction,
  AnalysisData,
} from '@/lib/roulette-engine';

interface SessionInfo {
  id: string;
  sessionName: string;
  totalSpins: number;
  totalBets: number;
  totalWins: number;
  totalLosses: number;
  winRate: number;
  bankroll: number;
  totalScore: number;
  date: string;
  createdAt: string;
}

interface RouletteState {
  history: number[];
  historyEntries: HistoryEntry[];
  uniqueIdCounter: number;
  currentPrediction: Prediction | null;
  analysis: AnalysisData | null;
  winRateStats: ReturnType<typeof calculateWinRate>;
  bankroll: number;
  startingBankroll: number;
  activePrediction: {
    predictedDozens: Dozen[];
    uniqueId: number;
    isExclusionBet: boolean;
    confirmedBy: 'bot' | 'human';
  } | null;
  theme: 'dark' | 'light';
  autoBotMode: boolean;
  currentSessionId: string | null;
  sessionList: SessionInfo[];
  isSaving: boolean;
  isLoading: boolean;

  addSpin: (number: number) => void;
  addMultipleSpins: (numbers: number[]) => void;
  undoLastSpin: () => void;
  clearAll: () => void;
  confirmBet: () => void;
  toggleTheme: () => void;
  toggleAutoBot: () => void;
  saveSession: () => Promise<boolean>;
  loadSessionList: () => Promise<void>;
  loadSession: (sessionId: string) => Promise<boolean>;
  deleteSession: (sessionId: string) => Promise<void>;
}

export const useRouletteStore = create<RouletteState>((set, get) => ({
  history: [],
  historyEntries: [],
  uniqueIdCounter: 1,
  currentPrediction: null,
  analysis: null,
  winRateStats: { totalBets: 0, totalWins: 0, winRate: 0, last10WinRate: 0, recentStreak: '-' as const, streakLength: 0 },
  bankroll: 1000,
  startingBankroll: 1000,
  activePrediction: null,
  theme: 'light',
  autoBotMode: true,
  currentSessionId: null,
  sessionList: [],
  isSaving: false,
  isLoading: false,

  addSpin: (number: number) => {
    const state = get();
    const dozen = getDozen(number);
    const newHistory = [number, ...state.history];
    let newEntries = [...state.historyEntries];
    let newBankroll = state.bankroll;
    let newUniqueId = state.uniqueIdCounter;

    // ===== VERIFY ACTIVE PREDICTION =====
    if (state.activePrediction) {
      const lastEntryIdx = newEntries.findIndex(
        e => e.uniqueId === state.activePrediction!.uniqueId
      );

      if (lastEntryIdx !== -1) {
        const entry = newEntries[lastEntryIdx];
        const isCorrect = dozen !== 0 && state.activePrediction.predictedDozens.includes(dozen as Dozen);

        // WIN = +1, LOSS = -2 (Total System)
        const totalChange = isCorrect ? 1 : -2;

        const prevTotal = lastEntryIdx > 0 ? newEntries[lastEntryIdx - 1].totalNumber : 0;
        const newTotal = prevTotal + totalChange;

        // Find the next pattern after this number for explanation
        const nextLast6 = [...newHistory].slice(0, 6).reverse();
        const nextPattern = detectPattern(nextLast6);

        const patternLabel = nextPattern && nextPattern.patternCode !== 'wait'
          ? nextPattern.result
          : entry.result;

        const confirmTag = entry.confirmedBy === 'bot' ? ' [BOT]' : entry.confirmedBy === 'human' ? ' [HUMAN]' : '';

        newEntries[lastEntryIdx] = {
          ...entry,
          nextNumber: number,
          nextDozen: dozen,
          isCorrect,
          totalNumber: newTotal,
          explanation: isCorrect
            ? `✅ YES${confirmTag} — ${number} (${dozen === 0 ? '0' : `${dozen}ডজন`}) মিলেছে ${patternLabel}`
            : `❌ NO${confirmTag} — ${number} (${dozen === 0 ? '0' : `${dozen}ডজন`}) মেলেনি ${patternLabel}`,
        };

        // Recalculate all subsequent entries' totalNumber
        for (let i = lastEntryIdx + 1; i < newEntries.length; i++) {
          const prev = newEntries[i - 1];
          const curr = newEntries[i];
          if (curr.isCorrect !== null) {
            const change = curr.isCorrect ? 1 : -2;
            newEntries[i] = { ...curr, totalNumber: prev.totalNumber + change };
          } else {
            newEntries[i] = { ...curr, totalNumber: prev.totalNumber };
          }
        }

        if (isCorrect) newBankroll += 20;
        else newBankroll -= 10;
      }
    }

    // ===== DETECT NEW PATTERN & ADD ENTRY =====
    if (newHistory.length >= 6) {
      const last6Reversed = [...newHistory].slice(0, 6).reverse();
      const pattern = detectPattern(last6Reversed);

      if (pattern && pattern.patternCode !== 'wait') {
        const prevTotal = newEntries.length > 0 ? newEntries[newEntries.length - 1].totalNumber : 0;

        newEntries.push({
          uniqueId: newUniqueId,
          result: pattern.result,
          patternCode: pattern.patternCode,
          triggerNumber: number,
          predictedDozens: pattern.predictedDozens,
          nextNumber: null,
          nextDozen: null,
          isCorrect: null,
          totalNumber: prevTotal,
          explanation: '',
          confirmedBy: null,
          confidence: null,
        });

        newUniqueId++;
      }
    }

    const prediction = generateMasterPrediction(newHistory, newEntries);
    const analysis = analyzeHistory(newHistory);
    const winRateStats = calculateWinRate(newEntries);

    // ===== AUTO-CONFIRM BOT: confidence 82-95% (only if autoBotMode ON) =====
    let newActivePrediction: typeof state.activePrediction = null;
    if (
      state.autoBotMode &&
      prediction.action === 'BET' &&
      prediction.confidence >= 82 &&
      prediction.confidence <= 95
    ) {
      // Bot auto-confirms — find the entry we just created
      const lastEntry = newEntries[newEntries.length - 1];
      if (lastEntry && lastEntry.isCorrect === null) {
        newEntries[newEntries.length - 1] = {
          ...lastEntry,
          confirmedBy: 'bot',
          confidence: prediction.confidence,
        };
        newActivePrediction = {
          predictedDozens: prediction.recommendedDozens,
          uniqueId: lastEntry.uniqueId,
          isExclusionBet: prediction.isExclusionBet,
          confirmedBy: 'bot',
        };
      }
    }

    set({
      history: newHistory,
      historyEntries: newEntries,
      uniqueIdCounter: newUniqueId,
      currentPrediction: prediction,
      analysis,
      winRateStats,
      bankroll: newBankroll,
      activePrediction: newActivePrediction,
    });
  },

  addMultipleSpins: (numbers: number[]) => {
    for (const num of numbers) {
      get().addSpin(num);
    }
  },

  undoLastSpin: () => {
    const state = get();
    if (state.history.length === 0) return;
    const removedNumber = state.history[0];
    const newHistory = state.history.slice(1);
    let newEntries = [...state.historyEntries];
    let idAdjust = 0;

    if (newEntries.length > 0 && newEntries[newEntries.length - 1].triggerNumber === removedNumber && newEntries[newEntries.length - 1].isCorrect === null) {
      newEntries = newEntries.slice(0, -1);
      idAdjust = 1;
    }

    if (newEntries.length > 0) {
      const last = newEntries[newEntries.length - 1];
      if (last.nextNumber !== null) {
        const prevTotal = newEntries.length > 1 ? newEntries[newEntries.length - 2].totalNumber : 0;
        newEntries[newEntries.length - 1] = {
          ...last,
          nextNumber: null,
          nextDozen: null,
          isCorrect: null,
          totalNumber: prevTotal,
          explanation: '',
          confirmedBy: null,
        };
      }
    }

    for (let i = 0; i < newEntries.length; i++) {
      if (newEntries[i].isCorrect !== null) {
        const prevTotal = i > 0 ? newEntries[i - 1].totalNumber : 0;
        const change = newEntries[i].isCorrect ? 1 : -2;
        newEntries[i] = { ...newEntries[i], totalNumber: prevTotal + change };
      } else if (i > 0) {
        newEntries[i] = { ...newEntries[i], totalNumber: newEntries[i - 1].totalNumber };
      } else {
        newEntries[i] = { ...newEntries[i], totalNumber: 0 };
      }
    }

    const prediction = generateMasterPrediction(newHistory, newEntries);
    const analysis = analyzeHistory(newHistory);
    const winRateStats = calculateWinRate(newEntries);

    set({
      history: newHistory,
      historyEntries: newEntries,
      uniqueIdCounter: Math.max(1, state.uniqueIdCounter - idAdjust),
      currentPrediction: prediction,
      analysis,
      winRateStats,
      activePrediction: null,
    });
  },

  clearAll: () => {
    set({
      history: [],
      historyEntries: [],
      uniqueIdCounter: 1,
      currentPrediction: null,
      analysis: null,
      winRateStats: { totalBets: 0, totalWins: 0, winRate: 0, last10WinRate: 0, recentStreak: '-' as const, streakLength: 0 },
      bankroll: get().startingBankroll,
      activePrediction: null,
      currentSessionId: null,
    });
  },

  confirmBet: () => {
    const state = get();
    if (state.currentPrediction && state.currentPrediction.action === 'BET' && !state.activePrediction) {
      // Find the last entry that hasn't been confirmed yet
      const lastEntry = state.historyEntries[state.historyEntries.length - 1];
      if (lastEntry && lastEntry.isCorrect === null) {
        // Update entry with human confirmation
        const newEntries = [...state.historyEntries];
        newEntries[newEntries.length - 1] = {
          ...lastEntry,
          confirmedBy: 'human',
          confidence: state.currentPrediction.confidence,
        };

        set({
          activePrediction: {
            predictedDozens: state.currentPrediction.recommendedDozens,
            uniqueId: lastEntry.uniqueId,
            isExclusionBet: state.currentPrediction.isExclusionBet,
            confirmedBy: 'human',
          },
          historyEntries: newEntries,
        });
      }
    }
  },

  toggleTheme: () => {
    const state = get();
    set({ theme: state.theme === 'dark' ? 'light' : 'dark' });
  },

  toggleAutoBot: () => {
    const state = get();
    set({ autoBotMode: !state.autoBotMode });
  },

  saveSession: async () => {
    const state = get();
    if (state.history.length < 6) return false;

    set({ isSaving: true });
    try {
      const res = await fetch('/api/session/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          history: state.history,
          historyEntries: state.historyEntries,
          bankroll: state.bankroll,
          sessionName: `Session ${new Date().toLocaleDateString('bn-BD')}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        set({ currentSessionId: data.sessionId });
        await get().loadSessionList();
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      set({ isSaving: false });
    }
  },

  loadSessionList: async () => {
    set({ isLoading: true });
    try {
      const res = await fetch('/api/sessions');
      const data = await res.json();
      if (data.success) {
        set({ sessionList: data.sessions || [] });
      }
    } catch {
      // silently fail
    } finally {
      set({ isLoading: false });
    }
  },

  loadSession: async (sessionId: string) => {
    set({ isLoading: true });
    try {
      const res = await fetch(`/api/session/load?sessionId=${sessionId}`);
      const data = await res.json();
      if (data.success) {
        const { history, historyEntries, bankroll } = data;

        // Rebuild state
        const analysis = analyzeHistory(history);
        const winRateStats = calculateWinRate(historyEntries);
        const prediction = history.length >= 6
          ? generateMasterPrediction(history, historyEntries)
          : null;

        const maxId = historyEntries.length > 0
          ? Math.max(...historyEntries.map(e => e.uniqueId))
          : 1;

        set({
          history,
          historyEntries,
          bankroll,
          currentSessionId: sessionId,
          uniqueIdCounter: maxId + 1,
          analysis,
          winRateStats,
          currentPrediction: prediction,
          activePrediction: null,
        });
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      set({ isLoading: false });
    }
  },

  deleteSession: async (sessionId: string) => {
    try {
      await fetch(`/api/session/delete?sessionId=${sessionId}`, { method: 'DELETE' });
      const state = get();
      if (state.currentSessionId === sessionId) {
        set({ currentSessionId: null });
      }
      await get().loadSessionList();
    } catch {
      // silently fail
    }
  },
}));
