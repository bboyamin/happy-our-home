"use client";

import React, { useRef, useState } from "react";
import { Camera, Cloud, FileText, Heart, Loader2, MessageCircle, Send, Trash2, Upload, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import BottomSheet from "@/components/BottomSheet";
import { formatRelativeTime } from "@/lib/dateUtils";
import { AlbumItem } from "@/types/family";

export function AlbumTab() {
  const {
    currentMemberId,
    getMember,
    albums,
    hasMoreAlbums,
    loadingMoreAlbums,
    loadMoreAlbums,
    addAlbumItem,
    deleteAlbumItem,
    toggleAlbumLike,
    addAlbumComment,
    showToast,
  } = useFamily();

  const [uploading, setUploading] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [takenLabel, setTakenLabel] = useState("");

  const [detailItem, setDetailItem] = useState<AlbumItem | null>(null);
  const [commentInput, setCommentInput] = useState("");
  const [visibleAlbumCount, setVisibleAlbumCount] = useState(6);
  const [submittingComment, setSubmittingComment] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const shownAlbums = albums.slice(0, visibleAlbumCount);
  const remainingLocalAlbums = Math.max(0, albums.length - shownAlbums.length);
  const canShowMoreAlbums = remainingLocalAlbums > 0 || hasMoreAlbums;

  // 대용량 사진(아이폰 고화질 등)은 Vercel 4.5MB 제한에 걸리지 않도록 자동 리사이즈/압축
  const compressImageIfNeeded = async (file: File): Promise<File> => {
    if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
    if (file.size <= 2.5 * 1024 * 1024) return file;
    return new Promise<File>((resolve) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const maxDim = 1920;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(objUrl);
            resolve(file);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(objUrl);
              if (blob && blob.size < file.size) {
                const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
                resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
              } else {
                resolve(file);
              }
            },
            "image/jpeg",
            0.84
          );
        } catch {
          URL.revokeObjectURL(objUrl);
          resolve(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(file);
      };
      img.src = objUrl;
    });
  };

  const clearPreviewAndFile = () => {
    if (localPreview) {
      URL.revokeObjectURL(localPreview);
    }
    setLocalPreview(null);
    setSelectedFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (localPreview) {
      URL.revokeObjectURL(localPreview);
    }
    setSelectedFile(f);
    if (f.type.startsWith("image/")) {
      const url = URL.createObjectURL(f);
      setLocalPreview(url);
    } else {
      setLocalPreview(null);
    }
    setUploadModalOpen(true);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !currentMemberId || uploading) return;
    setUploading(true);
    try {
      const fileToUpload = await compressImageIfNeeded(selectedFile);
      if (fileToUpload.size > 4.2 * 1024 * 1024) {
        throw new Error("파일 용량이 너무 커요(4MB 이하 권장). 사진 크기를 줄여서 올려주세요!");
      }
      const fd = new FormData();
      fd.append("file", fileToUpload);
      const res = await fetch("/api/drive/upload", {
        method: "POST",
        body: fd,
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }
      if (!res.ok) {
        const errMsg =
          typeof data.error === "string"
            ? data.error
            : res.status === 413
            ? "파일 용량이 너무 커서 업로드할 수 없어요. 조금 더 작은 파일로 시도해 주세요."
            : `업로드에 실패했어요 (HTTP ${res.status}).`;
        throw new Error(errMsg);
      }

      await addAlbumItem({
        driveFileId: data.driveFileId as string | undefined,
        fileName: String(data.fileName || fileToUpload.name),
        mimeType: String(data.mimeType || fileToUpload.type || "image/jpeg"),
        previewUrl: String(data.previewUrl || ""),
        caption: caption.trim(),
        uploadedBy: currentMemberId,
        takenLabel: takenLabel.trim() || "주말의 기록",
      });

      if (data.storage === "google_drive") {
        showToast("아빠 구글 드라이브에 안전하게 저장됐어요 ☁️");
      }

      clearPreviewAndFile();
      setCaption("");
      setTakenLabel("");
      setUploadModalOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : "업로드 중 오류가 발생했어요.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const activeDetail = detailItem ? albums.find((a) => a.id === detailItem.id) || null : null;

  const canDeleteItem = (item: AlbumItem) =>
    currentMemberId === item.uploadedBy || currentMemberId === "dad" || currentMemberId === "mom";

  const handleDeleteAlbum = async (item: AlbumItem) => {
    const msg = item.driveFileId
      ? "이 추억을 앨범에서 삭제할까요?\n(구글 드라이브 원본 파일도 휴지통으로 이동해요)"
      : "이 추억을 앨범에서 삭제할까요?";
    if (!window.confirm(msg)) return;
    if (detailItem?.id === item.id) {
      setDetailItem(null);
    }
    await deleteAlbumItem(item.id);
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDetail || !commentInput.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      await addAlbumComment(activeDetail.id, commentInput);
      setCommentInput("");
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 상단 업로드 배너 */}
      <section className="doodle-card washi-tape washi-tape-sky p-4 pt-6 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-[#5C86B0]" />
            <h2 className="font-bold text-sm text-[#4A3B2C]">우리 가족 추억 앨범</h2>
          </div>
          <p className="text-xs text-[#7C6A58] mt-1">
            사진·자료가 아빠 구글 드라이브에 차곡차곡 쌓여요 ☁️
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="shrink-0 px-3.5 py-2.5 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm active:scale-95"
        >
          <Upload className="w-3.5 h-3.5" />
          올리기
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.pdf,.doc,.docx,.hwp,.ppt,.pptx"
          className="hidden"
          onChange={handleFileSelect}
        />
      </section>

      {/* 앨범 피드 (폴라로이드 다꾸 스타일) */}
      {albums.length === 0 ? (
        <div className="doodle-card-dashed p-8 text-center space-y-3">
          <div className="text-4xl">📷</div>
          <p className="font-hand text-xl font-bold text-[#5C4B3B]">
            아직 첫 번째 추억이 비어 있어요!
          </p>
          <p className="text-xs text-[#8F7C68] leading-relaxed">
            주말에 함께 먹은 맛있는 밥, 기숙사 풍경, 공유하고 싶은 자료를
            <br />
            올리면 여기 폴라로이드처럼 예쁘게 정리돼요.
          </p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-2 px-4 py-2 rounded-full bg-[#FAF6F0] border border-[#DCCBB5] text-xs font-bold text-[#5C4B3B]"
          >
            + 첫 사진/자료 올리기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {shownAlbums.map((item, idx) => {
            const uploader = getMember(item.uploadedBy);
            const isImg = item.mimeType.startsWith("image/");
            const liked = currentMemberId ? item.likes.includes(currentMemberId) : false;
            const tiltClass = idx % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.6deg]";

            return (
              <article
                key={item.id}
                className={`polaroid-frame transition-transform ${tiltClass}`}
              >
                <div
                  onClick={() => setDetailItem(item)}
                  className="cursor-pointer relative overflow-hidden rounded-[4px] bg-[#F5EFE6] aspect-[4/3] flex items-center justify-center"
                >
                  {isImg ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.previewUrl}
                      alt={item.caption || item.fileName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 p-6 text-center">
                      <FileText className="w-12 h-12 text-[#8F7C68]" />
                      <p className="text-sm font-bold text-[#4A3B2C] break-all">{item.fileName}</p>
                      <span className="text-xs text-[#8F7C68] underline">눌러서 자료 열기</span>
                    </div>
                  )}

                  {item.driveFileId && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/50 text-white text-[10px]">
                      <Cloud className="w-3 h-3" />
                      Drive 저장됨
                    </span>
                  )}
                </div>

                {/* 폴라로이드 하단 손글씨 캡션 */}
                <div className="pt-3 px-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-hand text-lg font-bold text-[#4A3B2C] leading-snug">
                        {item.caption || item.fileName}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <AnimalAvatar
                          animalType={uploader.animalType}
                          avatarUrl={uploader.avatarUrl}
                          size={20}
                        />
                        <span className="text-[11px] text-[#8F7C68]">
                          {uploader.name} · {item.takenLabel || "추억"} ·{" "}
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleAlbumLike(item.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border ${
                          liked
                            ? "bg-[#FCE5E3] border-[#F0B4AC] text-[#C95B4A] font-bold"
                            : "bg-[#FAF6F0] border-[#E5D9C8] text-[#8F7C68]"
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${liked ? "fill-current" : ""}`} />
                        {item.likes.length}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-[#FAF6F0] border border-[#E5D9C8] text-[#8F7C68]"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {item.comments.length}
                      </button>
                      {canDeleteItem(item) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAlbum(item)}
                          className="p-1.5 rounded-full text-[#B8A795] hover:text-[#C95B4A] hover:bg-[#FDF0ED] transition-colors"
                          aria-label="삭제"
                          title="삭제"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {canShowMoreAlbums && (
            <button
              type="button"
              disabled={loadingMoreAlbums}
              onClick={async () => {
                if (remainingLocalAlbums > 0) {
                  setVisibleAlbumCount((c) => c + 6);
                } else if (hasMoreAlbums) {
                  await loadMoreAlbums();
                  setVisibleAlbumCount((c) => c + 6);
                }
              }}
              className="w-full py-3 rounded-2xl bg-[#FFFDF9] border border-[#E5D9C8] text-xs font-bold text-[#5C4B3B] inline-flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-60"
            >
              {loadingMoreAlbums ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  이전 추억 불러오는 중...
                </>
              ) : remainingLocalAlbums > 0 ? (
                `이전 추억 더 보기 (${remainingLocalAlbums}${hasMoreAlbums ? "+" : ""}개 남음) 📸`
              ) : (
                "이전 추억 더 보기 📸"
              )}
            </button>
          )}
        </div>
      )}

      {/* 업로드 확인 모달 */}
      {uploadModalOpen && selectedFile && (
        <BottomSheet
          onClose={() => {
            if (uploading) return;
            setUploadModalOpen(false);
            clearPreviewAndFile();
          }}
          disabled={uploading}
          sheetClassName="max-h-[88dvh]"
          backdropClassName="bg-[#3B2E22]/55 backdrop-blur-[2px]"
          onSubmit={handleUploadSubmit}
          header={(requestClose) => (
            <div className="flex items-center justify-between px-5 pt-2 pb-2">
              <h3 className="font-bold text-base text-[#4A3B2C]">앨범에 추억 올리기 📸</h3>
              <button
                type="button"
                disabled={uploading}
                onClick={requestClose}
                className="p-1 text-[#7C6A58]"
                aria-label="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        >
          <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-2 modal-bottom-safe space-y-4">
            {localPreview ? (
              <div className="rounded-2xl overflow-hidden border border-[#E5D9C8] max-h-56 bg-[#FAF6F0] flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={localPreview} alt="미리보기" className="max-h-56 object-contain" />
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] flex items-center gap-3">
                <FileText className="w-8 h-8 text-[#8F7C68] shrink-0" />
                <span className="text-xs font-bold text-[#4A3B2C] break-all">
                  {selectedFile.name}
                </span>
              </div>
            )}

            <input
              type="text"
              value={takenLabel}
              onChange={(e) => setTakenLabel(e.target.value)}
              placeholder="태그 (예: 11월 주말, 기숙사 간식, 가족 나들이)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm"
            />
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="사진 아래에 적을 따뜻한 한 줄"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm"
            />

            <button
              type="submit"
              disabled={uploading}
              className="w-full py-3 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  구글 드라이브에 올리는 중...
                </>
              ) : (
                "앨범에 올리기"
              )}
            </button>
          </div>
        </BottomSheet>
      )}

      {/* 상세 미리보기 + 가족 댓글 모달 */}
      {activeDetail && (
        <BottomSheet
          onClose={() => setDetailItem(null)}
          backdropClassName="bg-[#2C2219]/75 backdrop-blur-xs"
          sheetClassName="max-h-[90vh]"
          headerClassName="border-b border-[#E6D9C5] bg-[#FAF4E8]"
          header={(requestClose) => (
            <div className="flex items-center justify-between gap-2 px-5 pt-2 pb-3">
              <span className="font-bold text-sm text-[#4A3B2C] truncate">
                {activeDetail.caption || activeDetail.fileName}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {canDeleteItem(activeDetail) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAlbum(activeDetail)}
                    className="p-1.5 rounded-full text-[#A69583] hover:text-[#C95B4A] hover:bg-[#FDF0ED]"
                    aria-label="삭제"
                    title="삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={requestClose}
                  className="p-1 text-[#7C6A58]"
                  aria-label="닫기"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        >
          <div className="overflow-y-auto p-4 space-y-4">
              {activeDetail.mimeType.startsWith("image/") ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={activeDetail.previewUrl}
                  alt={activeDetail.caption || activeDetail.fileName}
                  className="w-full rounded-2xl border border-[#E5D9C8] object-contain max-h-[45vh] bg-[#FAF6F0]"
                />
              ) : (
                <div className="p-6 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] text-center space-y-3">
                  <FileText className="w-10 h-10 text-[#8F7C68] mx-auto" />
                  <p className="text-sm font-bold text-[#4A3B2C]">{activeDetail.fileName}</p>
                  <a
                    href={activeDetail.previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={activeDetail.fileName}
                    className="inline-block px-4 py-2 rounded-full bg-[#4A3B2C] text-white text-xs font-bold"
                  >
                    파일 열기 / 다운로드
                  </a>
                </div>
              )}

              {/* 댓글 목록 */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#7C6A58]">
                  가족 한 줄 댓글 ({activeDetail.comments.length})
                </h4>
                {activeDetail.comments.length === 0 ? (
                  <p className="text-xs text-[#A69583] py-2">첫 댓글을 남겨보세요!</p>
                ) : (
                  activeDetail.comments.map((cm) => {
                    const who = getMember(cm.memberId);
                    return (
                      <div
                        key={cm.id}
                        className="flex items-start gap-2 bg-[#FAF6F0] p-2.5 rounded-xl"
                      >
                        <AnimalAvatar
                          animalType={who.animalType}
                          avatarUrl={who.avatarUrl}
                          size={26}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#4A3B2C]">{who.name}</span>
                            <span className="text-[10px] text-[#A69583]">
                              {formatRelativeTime(cm.createdAt)}
                            </span>
                          </div>
                          <p className="text-[13.5px] leading-snug text-[#4A3B2C] mt-0.5">{cm.content}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <form
              onSubmit={handleCommentSubmit}
              className="px-4 pt-3.5 modal-bottom-safe border-t border-[#E6D9C5] bg-[#FAF6F0] flex items-center gap-2 w-full min-w-0"
            >
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="따뜻한 한 줄 남기기..."
                className="flex-1 min-w-0 w-full px-3.5 py-2 rounded-full bg-[#FFFDF9] border border-[#E2D4C0] text-sm focus:outline-none"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-full bg-[#4A3B2C] text-white shrink-0 inline-flex items-center justify-center"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
        </BottomSheet>
      )}
    </div>
  );
}
