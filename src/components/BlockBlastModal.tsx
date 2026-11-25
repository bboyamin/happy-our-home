"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crown, RotateCcw, Sparkles, Trophy, Volume2, VolumeX, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import QuizGateModal from "@/components/QuizGateModal";

interface BlockBlastModalProps {
  onClose: () => void;
}

const GRID_SIZE = 8;
const SAVE_KEY = "happy_home_block_blast_v1";

type CellColor = string | null;
type Board = CellColor[][];

interface Piece {
  id: string;
  shape: number[][]; // 1 = filled, 0 = empty
  color: string;
}

interface BlockPalette {
  bg: string;
  border: string;
  shine: string;
  shadow: string;
}

const PALETTES: Record<string, BlockPalette> = {
  coral: {
    bg: "#F0645C",
    border: "#C9443D",
    shine: "#FF9B95",
    shadow: "#B33932",
  },
  amber: {
    bg: "#F5AE3B",
    border: "#CC861C",
    shine: "#FFD785",
    shadow: "#B57414",
  },
  mint: {
    bg: "#38B884",
    border: "#228E62",
    shine: "#7FE4BA",
    shadow: "#1B7550",
  },
  sky: {
    bg: "#4299E1",
    border: "#2570B5",
    shine: "#8AC9FF",
    shadow: "#1E5D98",
  },
  purple: {
    bg: "#9B6DF0",
    border: "#7446C9",
    shine: "#C7ABFF",
    shadow: "#5F36AB",
  },
  pink: {
    bg: "#EC64A0",
    border: "#C23D78",
    shine: "#FFA1CA",
    shadow: "#A63165",
  },
  orange: {
    bg: "#F38242",
    border: "#C95D22",
    shine: "#FFB488",
    shadow: "#AD4D1A",
  },
};

const COLOR_KEYS = Object.keys(PALETTES);

// 실제 Block Blast 표준 블록 모양 풀
const SHAPES: number[][][] = [
  // 1x1, 1x2, 2x1
  [[1]],
  [[1, 1]],
  [[1], [1]],
  // 1x3, 3x1
  [[1, 1, 1]],
  [[1], [1], [1]],
  // 1x4, 4x1
  [[1, 1, 1, 1]],
  [[1], [1], [1], [1]],
  // 1x5, 5x1
  [[1, 1, 1, 1, 1]],
  [[1], [1], [1], [1], [1]],
  // 2x2, 3x3
  [
    [1, 1],
    [1, 1],
  ],
  [
    [1, 1, 1],
    [1, 1, 1],
    [1, 1, 1],
  ],
  // 2x3, 3x2
  [
    [1, 1, 1],
    [1, 1, 1],
  ],
  [
    [1, 1],
    [1, 1],
    [1, 1],
  ],
  // 작은 ㄱ자 4종
  [
    [1, 1],
    [1, 0],
  ],
  [
    [1, 1],
    [0, 1],
  ],
  [
    [1, 0],
    [1, 1],
  ],
  [
    [0, 1],
    [1, 1],
  ],
  // 큰 L자 4종
  [
    [1, 0],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 1],
    [0, 1],
    [1, 1],
  ],
  [
    [1, 1, 1],
    [1, 0, 0],
  ],
  [
    [1, 1, 1],
    [0, 0, 1],
  ],
  // T자 4종
  [
    [1, 1, 1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [1, 1, 1],
  ],
  [
    [1, 0],
    [1, 1],
    [1, 0],
  ],
  [
    [0, 1],
    [1, 1],
    [0, 1],
  ],
  // Z / S자 2종
  [
    [1, 1, 0],
    [0, 1, 1],
  ],
  [
    [0, 1, 1],
    [1, 1, 0],
  ],
];

function createEmptyBoard(): Board {
  return Array.from({ length: GRID_SIZE }, () => Array<CellColor>(GRID_SIZE).fill(null));
}

function makePieceId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function canPlace(board: Board, shape: number[][], row: number, col: number): boolean {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nr = row + r;
      const nc = col + c;
      if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) return false;
      if (board[nr][nc] !== null) return false;
    }
  }
  return true;
}

function canPlaceAnywhere(board: Board, shape: number[][]): boolean {
  for (let r = 0; r <= GRID_SIZE - shape.length; r++) {
    for (let c = 0; c <= GRID_SIZE - shape[0].length; c++) {
      if (canPlace(board, shape, r, c)) return true;
    }
  }
  return false;
}

function countCells(shape: number[][]): number {
  let n = 0;
  for (const row of shape) for (const v of row) if (v) n++;
  return n;
}

// 15분(900초) 이후부터 25분(1500초)까지 0 -> 1로 아주 자연스럽게 상승
function getHiddenDifficulty(elapsedSec: number): number {
  if (elapsedSec <= 900) return 0;
  return Math.min(1, (elapsedSec - 900) / 600);
}

function pickWeightedShape(pool: number[][][], difficulty: number): number[][] {
  if (difficulty <= 0 || pool.length <= 1) {
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const weights = pool.map((shape) => {
    const cells = countCells(shape);
    const maxDim = Math.max(shape.length, shape[0].length);
    if (cells <= 2) return Math.max(0.12, 1 - difficulty * 0.88);
    if (cells === 3) return Math.max(0.45, 1 - difficulty * 0.55);
    if (cells === 4) return 1 + difficulty * (maxDim >= 4 ? 1.1 : 0.75);
    return 1 + difficulty * 2.2;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function randomPiece(board?: Board, requirePlayable = false, difficulty = 0): Piece {
  let pool = SHAPES;
  if (board && requirePlayable) {
    const playable = SHAPES.filter((s) => canPlaceAnywhere(board, s));
    if (playable.length > 0) {
      pool = playable;
    }
  }
  const shape = pickWeightedShape(pool, difficulty);
  const color = COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)];
  return { id: makePieceId(), shape, color };
}

function generateTray(board: Board, elapsedSec = 0): (Piece | null)[] {
  const difficulty = getHiddenDifficulty(elapsedSec);
  const guaranteePlayable = Math.random() < 1 - difficulty * 0.85;
  const first = randomPiece(board, guaranteePlayable, difficulty);
  const second = randomPiece(board, false, difficulty);
  const third = randomPiece(board, false, difficulty);
  // 3개 중 위치를 섞어 자연스럽게 배치
  const arr: (Piece | null)[] = [first, second, third];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getPreviewClears(
  board: Board,
  shape: number[][],
  row: number,
  col: number
): { rows: Set<number>; cols: Set<number> } {
  const temp = board.map((r) => [...r]);
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c]) temp[row + r][col + c] = "preview";
    }
  }
  const rows = new Set<number>();
  const cols = new Set<number>();
  for (let r = 0; r < GRID_SIZE; r++) {
    if (temp[r].every((cell) => cell !== null)) rows.add(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (temp[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) cols.add(c);
  }
  return { rows, cols };
}

// 간단한 Web Audio 효과음 합성 (외부 파일 불필요)
function playTone(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  enabled: boolean,
  type: "place" | "clear" | "gameover",
  combo = 1
) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") void ctx.resume();

    const now = ctx.currentTime;
    if (type === "place") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.06);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (type === "clear") {
      const base = 440 * Math.pow(1.08, Math.min(combo, 6));
      [1, 1.25, 1.5].forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        const t = now + idx * 0.055;
        osc.frequency.setValueAtTime(base * mult, t);
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.23);
      });
    } else if (type === "gameover") {
      [330, 277, 220].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        const t = now + idx * 0.12;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    }
  } catch {
    // 오디오 불가 환경 무시
  }
}

function BlockCell({
  colorKey,
  ghost = false,
  highlight = false,
  clearing = false,
  sizeClass = "w-full h-full",
}: {
  colorKey: string;
  ghost?: boolean;
  highlight?: boolean;
  clearing?: boolean;
  sizeClass?: string;
}) {
  const pal = PALETTES[colorKey] || PALETTES.coral;
  return (
    <div
      className={`${sizeClass} rounded-[6px] relative overflow-hidden ${
        clearing ? "animate-block-clear" : ""
      } ${highlight ? "ring-2 ring-[#FFE58F] brightness-110" : ""}`}
      style={{
        backgroundColor: pal.bg,
        opacity: ghost ? 0.42 : 1,
        boxShadow: ghost
          ? `inset 0 0 0 1.5px ${pal.shine}`
          : `inset 0 3px 0 ${pal.shine}, inset 0 -3px 0 ${pal.shadow}, 0 1px 2px rgba(0,0,0,0.22)`,
      }}
    >
      {!ghost && (
        <div
          className="absolute top-[2px] left-[3px] right-[3px] h-[30%] rounded-full opacity-35"
          style={{ backgroundColor: "#FFFFFF" }}
        />
      )}
    </div>
  );
}

export default function BlockBlastModal({ onClose }: BlockBlastModalProps) {
  const { members, currentMember, updateBlockBlastBest } = useFamily();

  const [board, setBoard] = useState<Board>(() => createEmptyBoard());
  const [tray, setTray] = useState<(Piece | null)[]>(() => generateTray(createEmptyBoard()));
  const [score, setScore] = useState(0);
  const [localBest, setLocalBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [clearingKeys, setClearingKeys] = useState<Set<string>>(new Set());
  const [banner, setBanner] = useState<{ id: number; text: string; sub?: string } | null>(null);
  const elapsedSecRef = useRef(0);

  // 드래그 상태
  const [dragging, setDragging] = useState<{
    trayIndex: number;
    piece: Piece;
    x: number;
    y: number;
    offsetY: number;
    hoverRow: number | null;
    hoverCol: number | null;
    cellSize: number;
  } | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const initializedRef = useRef(false);
  const draggingRef = useRef<typeof dragging>(null);
  const memberSaveKey = `${SAVE_KEY}_${currentMember?.id || "guest"}`;

  useEffect(() => {
    draggingRef.current = dragging;
  }, [dragging]);

  // 진행 중 게임 불러오기 (프로필별 독립 저장)
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(memberSaveKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            board?: Board;
            tray?: (Piece | null)[];
            score?: number;
            best?: number;
            combo?: number;
            gameOver?: boolean;
            t?: number;
          };
          if (
            Array.isArray(parsed.board) &&
            parsed.board.length === GRID_SIZE &&
            Array.isArray(parsed.tray) &&
            parsed.tray.length === 3
          ) {
            setBoard(parsed.board);
            setTray(parsed.tray);
            setScore(parsed.score || 0);
            setLocalBest(parsed.best || 0);
            setCombo(parsed.combo || 0);
            const stillPlayable = parsed.tray.some(
              (p) => p !== null && canPlaceAnywhere(parsed.board!, p.shape)
            );
            setGameOver(Boolean(parsed.gameOver) || !stillPlayable);
            elapsedSecRef.current = typeof parsed.t === "number" ? parsed.t : 0;
          }
        }
      } catch {
        // ignore broken save
      }
      initializedRef.current = true;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [memberSaveKey]);

  const myDbBest = currentMember?.blockBlastBest || 0;
  const bestScore = Math.max(localBest, myDbBest, score);

  // 실제 플레이 시간 조용히 누적 (UI 표시 없음)
  useEffect(() => {
    if (gameOver) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        elapsedSecRef.current += 1;
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gameOver]);

  // 자동 저장 (프로필별 독립 키)
  useEffect(() => {
    if (!initializedRef.current || typeof window === "undefined") return;
    try {
      localStorage.setItem(
        memberSaveKey,
        JSON.stringify({
          board,
          tray,
          score,
          best: bestScore,
          combo,
          gameOver,
          t: elapsedSecRef.current,
        })
      );
    } catch {
      // ignore
    }
  }, [memberSaveKey, board, tray, score, bestScore, combo, gameOver]);

  const handleRestart = useCallback(() => {
    const empty = createEmptyBoard();
    elapsedSecRef.current = 0;
    setBoard(empty);
    setTray(generateTray(empty, 0));
    setScore(0);
    setCombo(0);
    setGameOver(false);
    setIsNewRecord(false);
    setClearingKeys(new Set());
    setBanner(null);
  }, []);

  // 보드 좌표 계산
  const computeHoverPos = useCallback(
    (piece: Piece, clientX: number, clientY: number, offsetY: number) => {
      const el = boardRef.current;
      if (!el) return { row: null, col: null, cellSize: 38 };
      const rect = el.getBoundingClientRect();
      const pad = 6; // 보드 내부 패딩
      const innerW = rect.width - pad * 2;
      const innerH = rect.height - pad * 2;
      const cellSize = innerW / GRID_SIZE;

      const rows = piece.shape.length;
      const cols = piece.shape[0].length;
      const centerX = clientX;
      const centerY = clientY - offsetY;

      const topLeftX = centerX - (cols * cellSize) / 2;
      const topLeftY = centerY - (rows * cellSize) / 2;

      const col = Math.round((topLeftX - (rect.left + pad)) / cellSize);
      const row = Math.round((topLeftY - (rect.top + pad)) / cellSize);

      // 보드 근처를 크게 벗어나면 무효
      if (
        centerX < rect.left - cellSize ||
        centerX > rect.right + cellSize ||
        centerY < rect.top - cellSize ||
        centerY > rect.bottom + cellSize ||
        innerH <= 0
      ) {
        return { row: null, col: null, cellSize };
      }

      if (canPlace(board, piece.shape, row, col)) {
        return { row, col, cellSize };
      }
      return { row: null, col: null, cellSize };
    },
    [board]
  );

  // 블록 배치 실행
  const placePiece = useCallback(
    (trayIndex: number, piece: Piece, row: number, col: number) => {
      const nextBoard = board.map((r) => [...r]);
      for (let r = 0; r < piece.shape.length; r++) {
        for (let c = 0; c < piece.shape[r].length; c++) {
          if (piece.shape[r][c]) {
            nextBoard[row + r][col + c] = piece.color;
          }
        }
      }

      const fullRows: number[] = [];
      const fullCols: number[] = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        if (nextBoard[r].every((cell) => cell !== null)) fullRows.push(r);
      }
      for (let c = 0; c < GRID_SIZE; c++) {
        let full = true;
        for (let r = 0; r < GRID_SIZE; r++) {
          if (nextBoard[r][c] === null) {
            full = false;
            break;
          }
        }
        if (full) fullCols.push(c);
      }

      const clearedLines = fullRows.length + fullCols.length;
      const placedPts = countCells(piece.shape);
      const nextCombo = clearedLines > 0 ? combo + 1 : 0;

      let linePts = 0;
      if (clearedLines > 0) {
        const base = clearedLines * 10 * clearedLines;
        linePts = Math.round(base * (1 + (nextCombo - 1) * 0.5));
      }

      const postClearBoard = nextBoard.map((r) => [...r]);
      const clearSet = new Set<string>();
      for (const r of fullRows) {
        for (let c = 0; c < GRID_SIZE; c++) {
          clearSet.add(`${r}-${c}`);
          postClearBoard[r][c] = null;
        }
      }
      for (const c of fullCols) {
        for (let r = 0; r < GRID_SIZE; r++) {
          clearSet.add(`${r}-${c}`);
          postClearBoard[r][c] = null;
        }
      }

      const isAllClear =
        clearedLines > 0 && postClearBoard.every((r) => r.every((cell) => cell === null));
      const allClearBonus = isAllClear ? 300 : 0;

      const gained = placedPts + linePts + allClearBonus;
      const nextScore = score + gained;

      const nextTray = tray.map((p, idx) => (idx === trayIndex ? null : p));
      const allUsed = nextTray.every((p) => p === null);
      const finalTray = allUsed ? generateTray(postClearBoard, elapsedSecRef.current) : nextTray;

      // 효과음 & 햅틱
      if (clearedLines > 0) {
        playTone(audioCtxRef, soundOn, "clear", nextCombo);
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          navigator.vibrate(clearedLines >= 2 ? [25, 30, 35] : 22);
        }
      } else {
        playTone(audioCtxRef, soundOn, "place");
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          navigator.vibrate(10);
        }
      }

      // 신기록 체크 & DB 반영
      const prevBest = Math.max(localBest, myDbBest);
      if (nextScore > prevBest) {
        setLocalBest(nextScore);
        setIsNewRecord(true);
        void updateBlockBlastBest(nextScore);
      }

      setScore(nextScore);
      setCombo(nextCombo);
      setTray(finalTray);

      if (clearedLines > 0) {
        setBoard(nextBoard);
        setClearingKeys(clearSet);

        const praise = isAllClear
          ? "ALL CLEAR! ✨"
          : clearedLines >= 4
          ? "UNBELIEVABLE! 🔥"
          : clearedLines === 3
          ? "AMAZING! 🌟"
          : clearedLines === 2
          ? "GREAT! 💥"
          : nextCombo >= 2
          ? `COMBO x${nextCombo}! 🔥`
          : `+${gained}`;
        const sub =
          clearedLines >= 2 || isAllClear
            ? `+${gained}${nextCombo >= 2 ? ` · COMBO x${nextCombo}` : ""}`
            : nextCombo >= 2
            ? `+${gained}`
            : undefined;
        setBanner({ id: Date.now(), text: praise, sub });

        window.setTimeout(() => {
          setBoard(postClearBoard);
          setClearingKeys(new Set());

          const canContinue = finalTray.some(
            (p) => p !== null && canPlaceAnywhere(postClearBoard, p.shape)
          );
          if (!canContinue) {
            setGameOver(true);
            playTone(audioCtxRef, soundOn, "gameover");
          }
        }, 260);
      } else {
        setBoard(nextBoard);
        const canContinue = finalTray.some(
          (p) => p !== null && canPlaceAnywhere(nextBoard, p.shape)
        );
        if (!canContinue) {
          setGameOver(true);
          playTone(audioCtxRef, soundOn, "gameover");
        }
      }
    },
    [board, combo, localBest, myDbBest, score, soundOn, tray, updateBlockBlastBest]
  );

  // 전역 포인터 이벤트 연결 (드래그 중 1회만 등록해 iOS 터치 끊김 방지)
  const isDraggingNow = Boolean(dragging);
  useEffect(() => {
    if (!isDraggingNow) return;

    const handleMove = (e: PointerEvent) => {
      const cur = draggingRef.current;
      if (!cur) return;
      e.preventDefault();
      const { row, col, cellSize } = computeHoverPos(
        cur.piece,
        e.clientX,
        e.clientY,
        cur.offsetY
      );
      setDragging((prev) =>
        prev
          ? {
              ...prev,
              x: e.clientX,
              y: e.clientY,
              hoverRow: row,
              hoverCol: col,
              cellSize,
            }
          : null
      );
    };

    const handleUp = (e: PointerEvent) => {
      const cur = draggingRef.current;
      if (!cur) return;
      const { row, col } = computeHoverPos(
        cur.piece,
        e.clientX,
        e.clientY,
        cur.offsetY
      );
      const { trayIndex, piece } = cur;
      draggingRef.current = null;
      setDragging(null);
      if (row !== null && col !== null) {
        placePiece(trayIndex, piece, row, col);
      }
    };

    const handleCancel = () => {
      draggingRef.current = null;
      setDragging(null);
    };

    window.addEventListener("pointermove", handleMove, { passive: false });
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleCancel);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleCancel);
    };
  }, [isDraggingNow, computeHoverPos, placePiece]);

  // 현재 드래그 위치 기준 고스트 셀 & 완성 예정 줄
  const preview = useMemo(() => {
    const ghostCells = new Set<string>();
    let clearRows = new Set<number>();
    let clearCols = new Set<number>();

    if (dragging && dragging.hoverRow !== null && dragging.hoverCol !== null) {
      const { shape } = dragging.piece;
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (shape[r][c]) {
            ghostCells.add(`${dragging.hoverRow + r}-${dragging.hoverCol + c}`);
          }
        }
      }
      const res = getPreviewClears(board, shape, dragging.hoverRow, dragging.hoverCol);
      clearRows = res.rows;
      clearCols = res.cols;
    }
    return { ghostCells, clearRows, clearCols };
  }, [board, dragging]);

  // 가족 4명 랭킹 정렬
  const rankings = useMemo(() => {
    return [...members]
      .map((m) => ({
        ...m,
        displayBest:
          m.id === currentMember?.id
            ? Math.max(m.blockBlastBest || 0, bestScore)
            : m.blockBlastBest || 0,
      }))
      .sort((a, b) => b.displayBest - a.displayBest);
  }, [members, currentMember?.id, bestScore]);

  const topScore = rankings[0]?.displayBest || 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF6F0] flex flex-col items-center overflow-hidden select-none">
      <div className="w-full max-w-md h-dvh flex flex-col px-4 pt-2 pb-4 header-safe justify-between">
        {/* 상단 바 */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl leading-none">🧩</span>
            <h2 className="font-hand text-2xl font-bold text-[#4A3B2C] leading-none pt-0.5 truncate">
              블록블라스트
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSoundOn((s) => !s)}
              className="w-9 h-9 rounded-full bg-[#FFFDF9] border border-[#E5D9C8] flex items-center justify-center text-[#7C6A58] active:scale-95"
              aria-label={soundOn ? "소리 끄기" : "소리 켜기"}
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#4A3B2C] text-[#FFFDF9] flex items-center justify-center active:scale-95"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 점수 & 가족 랭킹 바 */}
        <div className="space-y-2 shrink-0 mt-1.5">
          <div className="flex items-center justify-between px-4 py-2 rounded-2xl bg-[#FFFDF9] border border-[#E5D9C8] shadow-xs">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#E09B3D]" />
              <span className="text-xs font-bold text-[#8F7C68]">최고</span>
              <span className="font-bold text-base text-[#C98A54] tabular-nums">
                {bestScore.toLocaleString()}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xs font-bold text-[#8F7C68]">현재</span>
              <span className="font-hand text-3xl font-bold text-[#4A3B2C] leading-none tabular-nums">
                {score.toLocaleString()}
              </span>
            </div>
          </div>

          {/* 우리 가족 4인방 랭킹 */}
          <div className="grid grid-cols-4 gap-1.5">
            {rankings.map((m, idx) => {
              const isLeader = idx === 0 && topScore > 0;
              const isMe = m.id === currentMember?.id;
              return (
                <div
                  key={m.id}
                  className={`relative flex flex-col items-center py-1.5 px-1 rounded-xl border ${
                    isMe
                      ? "bg-[#FDF1EE] border-[#E8B4A2]"
                      : "bg-[#FFFDF9] border-[#EAE0D0]"
                  }`}
                >
                  {isLeader && (
                    <Crown className="w-3.5 h-3.5 text-[#E5A024] fill-[#FBD36B] absolute -top-2 left-1/2 -translate-x-1/2" />
                  )}
                  <div className="flex items-center gap-1">
                    <AnimalAvatar animalType={m.animalType} avatarUrl={m.avatarUrl} size={18} />
                    <span className="text-[11px] font-bold text-[#4A3B2C] truncate">{m.name}</span>
                  </div>
                  <span className="text-[11px] font-bold text-[#8F6540] tabular-nums mt-0.5">
                    {m.displayBest.toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 8x8 게임 보드 */}
        <div className="relative flex items-center justify-center my-2 flex-1 min-h-0">
          <div
            ref={boardRef}
            className="relative w-full max-w-[356px] aspect-square rounded-[22px] bg-[#2D2638] p-[6px] shadow-[0_10px_28px_rgba(45,38,56,0.22)] border-[3px] border-[#423852] touch-none"
          >
            <div className="w-full h-full grid grid-cols-8 grid-rows-8 gap-[3px]">
              {board.map((rowArr, r) =>
                rowArr.map((cell, c) => {
                  const key = `${r}-${c}`;
                  const isGhost = preview.ghostCells.has(key);
                  const willClear = preview.clearRows.has(r) || preview.clearCols.has(c);
                  const isClearing = clearingKeys.has(key);

                  return (
                    <div
                      key={key}
                      className={`rounded-[6px] transition-colors ${
                        willClear && !cell && !isGhost
                          ? "bg-[#4A4160]"
                          : "bg-[#221C2C]"
                      }`}
                    >
                      {cell ? (
                        <BlockCell
                          colorKey={cell}
                          highlight={willClear}
                          clearing={isClearing}
                        />
                      ) : isGhost && dragging ? (
                        <BlockCell
                          colorKey={dragging.piece.color}
                          ghost
                          highlight={willClear}
                        />
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            {/* 콤보 / 칭찬 플로팅 배너 */}
            {banner && (
              <div
                key={banner.id}
                className="pointer-events-none absolute left-1/2 top-1/2 z-20 animate-combo-rise text-center whitespace-nowrap"
              >
                <div className="px-4 py-1.5 rounded-full bg-[#4A3B2C]/92 text-[#FFFDF9] font-hand text-2xl font-bold shadow-lg border-2 border-[#FBD36B]">
                  {banner.text}
                </div>
                {banner.sub && (
                  <p className="mt-1 text-xs font-bold text-[#FFE58F] drop-shadow">
                    {banner.sub}
                  </p>
                )}
              </div>
            )}

            {/* 게임 오버 오버레이 */}
            {gameOver && (
              <div className="absolute inset-0 z-30 rounded-[19px] bg-[#231D2D]/88 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center space-y-3 animate-pop-in">
                {isNewRecord ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FBD36B] text-[#4A3B2C] text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    최고 기록 경신! 🎉
                  </span>
                ) : (
                  <span className="text-3xl">🧩</span>
                )}
                <h3 className="font-hand text-3xl font-bold text-white">게임 종료!</h3>
                <div className="space-y-0.5">
                  <p className="text-xs text-[#C7BED4]">이번 점수</p>
                  <p className="font-hand text-4xl font-bold text-[#FFE58F] tabular-nums">
                    {score.toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setQuizOpen(true)}
                  className="mt-2 px-5 py-3 rounded-2xl bg-[#F0645C] text-white font-bold text-sm inline-flex items-center gap-2 shadow-lg active:scale-95"
                >
                  <RotateCcw className="w-4 h-4" />
                  퀴즈 3연속 맞추고 다시 도전!
                </button>
                <p className="text-[11px] text-[#C7BED4]">
                  국어 · 영단어 · 한국사 · 상식 3문제 연속 정답 시 재시작
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 하단 3개 블록 트레이 */}
        <div className="shrink-0 grid grid-cols-3 gap-2.5 h-[108px] items-center px-2 py-2 rounded-2xl bg-[#FFFDF9] border border-[#E5D9C8] shadow-xs touch-none">
          {tray.map((piece, idx) => {
            if (!piece) {
              return <div key={`empty-${idx}`} className="h-full" />;
            }
            const isBeingDragged = dragging?.trayIndex === idx;
            const playable = canPlaceAnywhere(board, piece.shape);
            const maxDim = Math.max(piece.shape.length, piece.shape[0].length);
            const miniSize = maxDim >= 5 ? 14 : maxDim === 4 ? 17 : maxDim === 3 ? 21 : 24;

            return (
              <div
                key={piece.id}
                onPointerDown={(e) => {
                  if (gameOver || clearingKeys.size > 0) return;
                  e.preventDefault();
                  const offsetY = e.pointerType === "touch" ? 76 : 0;
                  const { row, col, cellSize } = computeHoverPos(
                    piece,
                    e.clientX,
                    e.clientY,
                    offsetY
                  );
                  setDragging({
                    trayIndex: idx,
                    piece,
                    x: e.clientX,
                    y: e.clientY,
                    offsetY,
                    hoverRow: row,
                    hoverCol: col,
                    cellSize,
                  });
                }}
                className={`h-full flex items-center justify-center rounded-xl touch-none cursor-grab active:cursor-grabbing transition-opacity ${
                  isBeingDragged
                    ? "opacity-0"
                    : playable
                    ? "opacity-100 hover:bg-[#FAF6F0]"
                    : "opacity-35 grayscale"
                }`}
              >
                <div
                  className="grid gap-[2px]"
                  style={{
                    gridTemplateColumns: `repeat(${piece.shape[0].length}, ${miniSize}px)`,
                    gridTemplateRows: `repeat(${piece.shape.length}, ${miniSize}px)`,
                  }}
                >
                  {piece.shape.map((rArr, r) =>
                    rArr.map((val, c) =>
                      val ? (
                        <BlockCell key={`${r}-${c}`} colorKey={piece.color} />
                      ) : (
                        <div key={`${r}-${c}`} />
                      )
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 손가락을 따라다니는 플로팅 블록 */}
      {dragging && (
        <div
          className="pointer-events-none fixed z-[80]"
          style={{
            left: dragging.x,
            top: dragging.y - dragging.offsetY,
            transform: "translate(-50%, -50%)",
          }}
        >
          <div
            className="grid gap-[3px] drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]"
            style={{
              gridTemplateColumns: `repeat(${dragging.piece.shape[0].length}, ${Math.max(
                28,
                dragging.cellSize - 3
              )}px)`,
              gridTemplateRows: `repeat(${dragging.piece.shape.length}, ${Math.max(
                28,
                dragging.cellSize - 3
              )}px)`,
            }}
          >
            {dragging.piece.shape.map((rArr, r) =>
              rArr.map((val, c) =>
                val ? (
                  <BlockCell key={`${r}-${c}`} colorKey={dragging.piece.color} />
                ) : (
                  <div key={`${r}-${c}`} />
                )
              )
            )}
          </div>
        </div>
      )}
      {/* 3연속 퀴즈 관문 모달 */}
      {quizOpen && (
        <QuizGateModal
          onClose={() => setQuizOpen(false)}
          onPass={() => {
            setQuizOpen(false);
            handleRestart();
          }}
        />
      )}
    </div>
  );
}

