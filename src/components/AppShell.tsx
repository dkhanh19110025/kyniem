"use client";

import React, { useState } from "react";
import {
  Compass,
  Images,
  Lock,
  Map as MapIcon,
  Plus,
} from "lucide-react";
import { MemoryProvider, useMemories } from "@/context/MemoryContext";
import { AuthScreen } from "./AuthScreen";
import { HomeView } from "./HomeView";
import { TravelMapView } from "./TravelMapView";
import { GalleryView } from "./GalleryView";
import { AlbumDetailView } from "./AlbumDetailView";
import { UploadModal } from "./UploadModal";

type ActiveTab = "home" | "map" | "gallery";

function AppShellInner() {
  const { user, authChecked, isLoaded, signOut } = useMemories();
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleJumpToMap = (albumId?: string) => {
    setOpenAlbumId(null);
    setFocusedMapAlbumId(albumId || null);
    setActiveTab("map");
  };

  const handleTabChange = (tab: ActiveTab) => {
    setOpenAlbumId(null);
    if (tab !== "map") setFocusedMapAlbumId(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!authChecked) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[#FAF7F2] text-[#6B625B]">
        <div className="w-9 h-9 rounded-full border-2 border-[#C86446] border-t-transparent animate-spin" />
        <p className="font-serif text-sm">Đang kiểm tra phiên đăng nhập...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!isLoaded) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[#FAF7F2] text-[#6B625B]">
        <div className="w-9 h-9 rounded-full border-2 border-[#C86446] border-t-transparent animate-spin" />
        <p className="font-serif text-sm">Đang tải cuốn nhật ký kỷ niệm...</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#1F1B18]">
      {/* Desktop Top Navigation */}
      <nav className="hidden md:block sticky top-0 z-[500] bg-[#FAF7F2]/88 backdrop-blur-lg border-b border-[#ECE4D8]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleTabChange("home")}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-[#C86446] text-white font-serif font-bold text-lg flex items-center justify-center shadow-sm">
              K
            </span>
            <div className="text-left">
              <p className="font-serif font-semibold text-base leading-none text-[#1F1B18]">
                Kỷ Niệm
              </p>
              <p className="text-[11px] text-[#4E6B5C] font-medium mt-0.5">
                Đã mở khóa Face ID
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 bg-[#F2ECE1] p-1 rounded-full">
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
              onClick={() => setUploadModalAlbumId(null)}
              className="inline-flex items-center gap-1.5 bg-[#C86446] hover:bg-[#A94F34] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm ảnh
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="p-2.5 rounded-full text-[#8A7F76] hover:text-[#1F1B18] hover:bg-[#EFE9DF] transition-colors cursor-pointer"
              title="Khóa lại"
              aria-label="Khóa lại"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile compact top account strip */}
      <div className="md:hidden flex items-center justify-between px-4 pt-3 pt-safe">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#C86446] text-white font-serif font-bold text-sm flex items-center justify-center">
            K
          </span>
          <span className="text-[11px] font-medium text-[#4E6B5C]">
            Không gian cá nhân
          </span>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B625B] hover:text-[#1F1B18] bg-[#F2ECE1] px-2.5 py-1 rounded-full cursor-pointer active:scale-95"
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
              onBack={() => setOpenAlbumId(null)}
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
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-[500] bg-white/94 backdrop-blur-xl border-t border-[#ECE4D8] pb-safe shadow-[0_-8px_24px_rgba(31,27,24,0.06)]">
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
            <span className="w-10 h-10 -mt-3 rounded-full bg-[#C86446] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(200,100,70,0.45)] active:scale-95 transition-transform">
              <Plus className="w-5 h-5" />
            </span>
            <span className="text-[10px] font-semibold text-[#C86446]">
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
            setOpenAlbumId(savedAlbumId);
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
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
        active
          ? "bg-white text-[#1F1B18] shadow-sm"
          : "text-[#6B625B] hover:text-[#1F1B18]"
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
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 py-1 cursor-pointer transition-colors ${
        active ? "text-[#C86446]" : "text-[#8A7F76]"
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
