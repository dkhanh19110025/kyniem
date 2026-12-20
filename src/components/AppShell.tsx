"use client";

import React, { useState } from "react";
import { Compass, Images, Lock, Map as MapIcon, Plus } from "lucide-react";
import { MemoryProvider, useMemories } from "@/context/MemoryContext";
import { JournalMark } from "./JournalMark";
import { AuthScreen } from "./AuthScreen";
import { HomeView } from "./HomeView";
import { TravelMapView } from "./TravelMapView";
import { GalleryView } from "./GalleryView";
import { AlbumDetailView } from "./AlbumDetailView";
import { UploadModal } from "./UploadModal";

type ActiveTab = "home" | "map" | "gallery";

function AppShellInner() {
  const { user, authChecked, isLoaded, loadError, refreshMemories, signOut } =
    useMemories();
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [openAlbumId, setOpenAlbumId] = useState<string | null>(null);
  const [focusedMapAlbumId, setFocusedMapAlbumId] = useState<string | null>(
    null
  );
  const [uploadModalAlbumId, setUploadModalAlbumId] = useState<
    string | null | undefined
  >(undefined);

  const handleOpenAlbum = (albumId: string) => {
    setOpenAlbumId(albumId);
    window.scrollTo(0, 0);
  };

  const handleJumpToMap = (albumId?: string) => {
    setOpenAlbumId(null);
    setFocusedMapAlbumId(albumId || null);
    setActiveTab("map");
    window.scrollTo(0, 0);
  };

  const handleTabChange = (tab: ActiveTab) => {
    setOpenAlbumId(null);
    if (tab !== "map") setFocusedMapAlbumId(null);
    setActiveTab(tab);
    window.scrollTo(0, 0);
  };

  if (!authChecked || !user) {
    return <AuthScreen checkingSession={!authChecked} />;
  }

  if (loadError) {
    return (
      <main className="min-h-dvh grid place-content-center justify-items-center gap-5 p-6 text-center">
        <JournalMark className="size-16" />
        <p role="alert" className="text-body text-sm">
          {loadError}
        </p>
        <button
          type="button"
          onClick={() => void refreshMemories()}
          className="bg-clay text-white px-6 py-3 rounded-full cursor-pointer"
        >
          Thử lại
        </button>
        <button
          type="button"
          onClick={() => void signOut()}
          className="text-pine text-sm cursor-pointer"
        >
          Khóa lại
        </button>
      </main>
    );
  }

  if (!isLoaded) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-paper text-muted">
        <div className="w-9 h-9 rounded-full border-2 border-clay border-t-transparent animate-spin" />
        <p className="font-serif text-sm">Đang tải cuốn nhật ký kỷ niệm...</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-paper text-ink">
      {/* Desktop Top Navigation */}
      <nav className="hidden md:block sticky top-0 z-[500] bg-paper/88 backdrop-blur-lg border-b border-edge">
        <div className="max-w-6xl mx-auto px-6 h-[72px] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleTabChange("home")}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <JournalMark className="size-10" />
            <span className="font-serif font-semibold text-xl tracking-tight">
              Kỷ Niệm
            </span>
          </button>

          <div className="flex items-center gap-1 bg-linen p-1 rounded-full">
            <DesktopNavButton
              active={activeTab === "home" && !openAlbumId}
              onClick={() => handleTabChange("home")}
              icon={<Compass className="w-4 h-4" />}
              label="Khám phá"
            />
            <DesktopNavButton
              active={activeTab === "map" && !openAlbumId}
              onClick={() => handleTabChange("map")}
              icon={<MapIcon className="w-4 h-4" />}
              label="Bản đồ"
            />
            <DesktopNavButton
              active={activeTab === "gallery" && !openAlbumId}
              onClick={() => handleTabChange("gallery")}
              icon={<Images className="w-4 h-4" />}
              label="Kho ảnh"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUploadModalAlbumId(openAlbumId)}
              className="inline-flex items-center gap-1.5 bg-clay hover:bg-brick text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm ảnh
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="p-2.5 rounded-full text-muted hover:text-ink hover:bg-linen transition-colors cursor-pointer"
              title="Khóa lại"
              aria-label="Khóa lại"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile compact top account strip */}
      <div className="md:hidden flex items-center justify-between px-4 pt-safe">
        <div className="flex items-center gap-2">
          <JournalMark className="size-9" />
          <span className="font-serif font-semibold text-lg tracking-tight">
            Kỷ Niệm
          </span>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink bg-linen px-3 py-2 rounded-full cursor-pointer active:scale-95"
        >
          <Lock className="w-3 h-3" />
          Khóa lại
        </button>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 md:pt-4">
        {openAlbumId ? (
          <div key={`album-${openAlbumId}`} className="animate-view-enter">
            <AlbumDetailView
              albumId={openAlbumId}
              onBack={() => handleTabChange(activeTab)}
              onJumpToMap={handleJumpToMap}
              onAddPhotosToAlbum={(id) => setUploadModalAlbumId(id)}
            />
          </div>
        ) : activeTab === "home" ? (
          <div key="tab-home" className="animate-view-enter">
            <HomeView
              onOpenAlbum={handleOpenAlbum}
              onJumpToMap={handleJumpToMap}
              onOpenUpload={() => setUploadModalAlbumId(null)}
            />
          </div>
        ) : activeTab === "map" ? (
          <div key="tab-map" className="animate-view-enter">
            <TravelMapView
              focusedAlbumId={focusedMapAlbumId}
              onOpenAlbum={handleOpenAlbum}
            />
          </div>
        ) : (
          <div key="tab-gallery" className="animate-view-enter">
            <GalleryView />
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar (iPhone-first) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-[500] bg-white/94 backdrop-blur-xl border-t border-edge pb-safe shadow-[0_-8px_24px_rgba(19,54,48,0.06)]">
        <div className="grid grid-cols-4 items-center h-16 px-2">
          <MobileNavButton
            active={activeTab === "home" && !openAlbumId}
            onClick={() => handleTabChange("home")}
            icon={<Compass className="w-5 h-5" />}
            label="Khám phá"
          />
          <MobileNavButton
            active={activeTab === "map" && !openAlbumId}
            onClick={() => handleTabChange("map")}
            icon={<MapIcon className="w-5 h-5" />}
            label="Bản đồ"
          />
          <MobileNavButton
            active={activeTab === "gallery" && !openAlbumId}
            onClick={() => handleTabChange("gallery")}
            icon={<Images className="w-5 h-5" />}
            label="Kho ảnh"
          />
          <button
            type="button"
            onClick={() => setUploadModalAlbumId(openAlbumId || null)}
            className="flex flex-col items-center justify-center gap-0.5 cursor-pointer"
          >
            <span className="w-10 h-10 -mt-3 rounded-full bg-clay text-white flex items-center justify-center shadow-[0_6px_16px_rgba(179,73,39,0.45)] active:scale-95 transition-transform">
              <Plus className="w-5 h-5" />
            </span>
            <span className="text-[10px] font-semibold text-clay">
              Thêm ảnh
            </span>
          </button>
        </div>
      </nav>

      {/* Upload / Create Album Modal */}
      {uploadModalAlbumId !== undefined && (
        <UploadModal
          defaultAlbumId={uploadModalAlbumId}
          onClose={() => setUploadModalAlbumId(undefined)}
          onSaved={(savedAlbumId) => {
            setUploadModalAlbumId(undefined);
            handleOpenAlbum(savedAlbumId);
          }}
        />
      )}
    </div>
  );
}

function DesktopNavButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
        active ? "bg-pine text-white shadow-sm" : "text-muted hover:text-ink"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function MobileNavButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 py-1 cursor-pointer transition-colors [&_svg]:transition-transform aria-[current=page]:[&_svg]:-translate-y-0.5 ${
        active ? "text-pine" : "text-muted"
      }`}
    >
      {icon}
      <span className="text-[10px] font-semibold">{label}</span>
    </button>
  );
}

export function AppShell() {
  return (
    <MemoryProvider>
      <AppShellInner />
    </MemoryProvider>
  );
}
