"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

interface BottomSheetProps {
  onClose: () => void;
  /** true일 경우 드래그·배경 클릭·ESC로 닫기 비활성화 (예: 업로드 중) */
  disabled?: boolean;
  /** 배경 오버레이 색상/블러 클래스 */
  backdropClassName?: string;
  /** 외부 래퍼 추가 패딩 등 */
  containerClassName?: string;
  /** 시트 본체 추가 클래스 */
  sheetClassName?: string;
  /** 상단 드래그 영역(핸들 바 + 헤더) 배경/보더 등 클래스 */
  headerClassName?: string;
  /** 상단 헤더 영역 (핸들 바와 함께 드래그로 닫기 가능) */
  header?: React.ReactNode | ((requestClose: () => void) => React.ReactNode);
  /** 시트 내부 본문 */
  children: React.ReactNode | ((requestClose: () => void) => React.ReactNode);
  /** 시트 전체를 form으로 사용할 경우 전달 */
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
}

export default function BottomSheet({
  onClose,
  disabled = false,
  backdropClassName = "bg-[#3B2E22]/50 backdrop-blur-[2px]",
  containerClassName = "",
  sheetClassName = "",
  headerClassName = "",
  header,
  children,
  onSubmit,
}: BottomSheetProps) {
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const dragState = useRef<{
    active: boolean;
    pointerId: number | null;
    startY: number;
    startTime: number;
    currentY: number;
  }>({
    active: false,
    pointerId: null,
    startY: 0,
    startTime: 0,
    currentY: 0,
  });

  const onCloseRef = useRef(onClose);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const requestClose = useCallback(() => {
    if (disabled || closingRef.current) return;
    closingRef.current = true;
    setClosing(true);

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;

    if (sheet) {
      sheet.style.transition = "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)";
      sheet.style.transform = "translateY(100%)";
    }
    if (backdrop) {
      backdrop.style.transition = "opacity 200ms ease-out";
      backdrop.style.opacity = "0";
    }

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current();
    }, 210);
  }, [disabled]);

  // ESC 키로 닫기 및 뒷배경 스크롤 잠금
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        requestClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [requestClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || closingRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    // 버튼, 링크, 입력창 등을 누른 경우 드래그 대신 기본 클릭 동작 허용
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, select, [data-no-drag]")) {
      return;
    }

    dragState.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      startTime: Date.now(),
      currentY: 0,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 일부 브라우저에서 캡처 미지원 시 무시
    }

    if (sheetRef.current) {
      sheetRef.current.style.transition = "none";
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = "none";
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active || dragState.current.pointerId !== e.pointerId) return;

    const deltaY = Math.max(0, e.clientY - dragState.current.startY);
    dragState.current.currentY = deltaY;

    if (sheetRef.current) {
      sheetRef.current.style.transform = `translateY(${deltaY}px)`;
    }
    if (backdropRef.current) {
      const sheetHeight = sheetRef.current?.offsetHeight || 400;
      const progress = Math.min(1, deltaY / sheetHeight);
      backdropRef.current.style.opacity = String(Math.max(0.15, 1 - progress * 0.85));
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active || dragState.current.pointerId !== e.pointerId) return;

    const { currentY, startTime } = dragState.current;
    dragState.current.active = false;
    dragState.current.pointerId = null;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // 무시
    }

    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = currentY / elapsed; // px/ms
    const sheetHeight = sheetRef.current?.offsetHeight || 400;
    const shouldClose = currentY > Math.min(100, sheetHeight * 0.22) || (velocity > 0.45 && currentY > 24);

    if (shouldClose) {
      requestClose();
    } else {
      if (sheetRef.current) {
        sheetRef.current.style.transition = "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)";
        sheetRef.current.style.transform = "translateY(0px)";
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = "opacity 220ms ease-out";
        backdropRef.current.style.opacity = "1";
      }
    }
  };

  const renderedHeader = typeof header === "function" ? header(requestClose) : header;
  const renderedChildren = typeof children === "function" ? children(requestClose) : children;

  const dragZone = (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      className={`touch-none select-none cursor-grab active:cursor-grabbing shrink-0 ${headerClassName}`}
    >
      {/* 상단 드래그 핸들 바 */}
      <div className="flex justify-center pt-2.5 pb-1" aria-hidden="true">
        <div className="w-10 h-1.5 rounded-full bg-[#D6C7B2]" />
      </div>
      {renderedHeader}
    </div>
  );

  return (
    <div
      ref={backdropRef}
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center animate-backdrop-in ${backdropClassName} ${containerClassName}`}
      onClick={requestClose}
    >
      <div
        ref={sheetRef}
        data-readable-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`animate-sheet-up w-full max-w-md bg-[#FFFDF9] rounded-t-[28px] sm:rounded-[26px] border-t-2 sm:border-2 border-[#E5D9C8] flex flex-col overflow-hidden ${
          closing ? "pointer-events-none" : ""
        } ${sheetClassName}`}
      >
        {onSubmit ? (
          <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0">
            {dragZone}
            {renderedChildren}
          </form>
        ) : (
          <>
            {dragZone}
            {renderedChildren}
          </>
        )}
      </div>
    </div>
  );
}

