import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../services/api.js';
import { createMatchSocket } from '../services/socket.js';

const MatchContext = createContext(null);

export const DEFAULT_MATCH_ID = 'demo';

export function MatchProvider({ children }) {
  const [matchId] = useState(DEFAULT_MATCH_ID);
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [banner, setBanner] = useState(null);
  const [inningsSummary, setInningsSummary] = useState(null);

  const lastSeqRef = useRef(0);
  const seenSeqsRef = useRef(new Set());
  const socketHandleRef = useRef(null);

  const fetchMatchDetail = useCallback(async () => {
    try {
      const res = await api.get(`/matches/${matchId}`);
      setMatch(res.data.match);
      setError(null);
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to load live match data.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  const fetchLeaderboard = useCallback(async () => {
    try {
      const res = await api.get(`/matches/${matchId}/leaderboard`);
      setLeaderboard(res.data.leaderboard || []);
    } catch {
      // Non-fatal
    }
  }, [matchId]);

  // Initial load + realtime socket connection with gapless replay
  useEffect(() => {
    let active = true;
    setLoading(true);
    seenSeqsRef.current = new Set();
    lastSeqRef.current = 0;

    async function bootstrap() {
      await Promise.all([fetchMatchDetail(), fetchLeaderboard()]);

      let initialBalls = [];
      try {
        const res = await api.get(`/matches/${matchId}/balls?since=0`);
        initialBalls = res.data.balls || [];
      } catch {
        // Fallback to socket replay starting at 0
      }

      if (!active) return;

      for (const b of initialBalls) {
        seenSeqsRef.current.add(b.seq);
        if (b.seq > lastSeqRef.current) lastSeqRef.current = b.seq;
      }
      setBalls(initialBalls.slice(-120));

      const handle = createMatchSocket({
        matchId,
        since: lastSeqRef.current,
      });
      socketHandleRef.current = handle;
      const { socket } = handle;

      socket.on('connect', () => {
        if (active) setConnectionStatus('live');
      });

      socket.on('disconnect', () => {
        if (active) setConnectionStatus('reconnecting');
      });

      socket.on('connect_error', () => {
        if (active) setConnectionStatus('offline');
      });

      socket.on('ball', (ballEvent) => {
        if (!active || !ballEvent || typeof ballEvent.seq !== 'number') return;

        // Deduplicate by sequence number
        if (seenSeqsRef.current.has(ballEvent.seq)) return;
        seenSeqsRef.current.add(ballEvent.seq);

        if (ballEvent.seq > lastSeqRef.current) {
          lastSeqRef.current = ballEvent.seq;
          handle.updateSince(ballEvent.seq);
        }

        setBalls((prev) => {
          const next = [...prev, ballEvent];
          next.sort((a, b) => a.seq - b.seq);
          return next.slice(-120);
        });

        // Update scoreboard immediately from broadcast payload
        if (ballEvent.scoreboard) {
          setMatch((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              lastSeq: ballEvent.seq,
              status: ballEvent.scoreboard.matchStatus || prev.status,
              resultSummary: ballEvent.scoreboard.resultSummary ?? prev.resultSummary,
              currentInningsNumber:
                ballEvent.scoreboard.inningsNumber ?? prev.currentInningsNumber,
              activeInnings: {
                ...(prev.activeInnings || {}),
                ...ballEvent.scoreboard,
              },
            };
          });
        }

        // Refresh full batting/bowling/over analytics in background on every over or wicket
        if (
          ballEvent.wicket ||
          (ballEvent.isLegal && ballEvent.ballInOver === 6) ||
          ballEvent.seq % 6 === 0
        ) {
          fetchMatchDetail();
        }
      });

      socket.on('commentary', (payload) => {
        if (!active || !payload?.seq) return;
        setBalls((prev) =>
          prev.map((b) => (b.seq === payload.seq ? { ...b, commentary: payload.commentary } : b))
        );
      });

      socket.on('match_state', (payload) => {
        if (!active) return;
        if (payload?.message) {
          setBanner(payload.message);
          setTimeout(() => {
            if (active) setBanner(null);
          }, 8000);
        }
        fetchMatchDetail();
      });

      socket.on('innings_summary', (payload) => {
        if (!active || !Array.isArray(payload?.highlights)) return;
        setInningsSummary(payload);
      });

      socket.on('leaderboard', (payload) => {
        if (!active) return;
        if (Array.isArray(payload?.leaderboard)) {
          setLeaderboard(payload.leaderboard);
        } else {
          fetchLeaderboard();
        }
      });

      socket.on('chat', (msg) => {
        if (!active || !msg?.id) return;
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg].slice(-200);
        });
      });
    }

    bootstrap();

    return () => {
      active = false;
      if (socketHandleRef.current) {
        socketHandleRef.current.disconnect();
        socketHandleRef.current = null;
      }
    };
  }, [matchId, fetchMatchDetail, fetchLeaderboard]);

  const appendChatMessage = useCallback((msg) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev, msg].slice(-200);
    });
  }, []);

  return (
    <MatchContext.Provider
      value={{
        matchId,
        match,
        balls,
        leaderboard,
        chatMessages,
        setChatMessages,
        appendChatMessage,
        connectionStatus,
        lastSeq: lastSeqRef.current,
        loading,
        error,
        banner,
        dismissBanner: () => setBanner(null),
        inningsSummary,
        dismissInningsSummary: () => setInningsSummary(null),
        refreshMatch: fetchMatchDetail,
        refreshLeaderboard: fetchLeaderboard,
      }}
    >
      {children}
    </MatchContext.Provider>
  );
}

export function useMatch() {
  const ctx = useContext(MatchContext);
  if (!ctx) throw new Error('useMatch must be used inside MatchProvider');
  return ctx;
}
