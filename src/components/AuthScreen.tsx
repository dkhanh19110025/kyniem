"use client";

import React, { useEffect, useState } from "react";
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { KeyRound, Loader2, Lock, ScanFace, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

export function AuthScreen() {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [enrolled, setEnrolled] = useState(true);
  const [showSetupForm, setShowSetupForm] = useState(false);
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      const ua = navigator.userAgent || "";
      if (/Zalo|FBAN|FBAV|Instagram|Line|TikTok/i.test(ua)) {
        setIsInAppBrowser(true);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/passkey/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { enrolled?: boolean }) => {
        if (!active) return;
        const isEnrolled = Boolean(data.enrolled);
        setEnrolled(isEnrolled);
        setShowSetupForm(!isEnrolled);
      })
      .catch(() => {
        if (!active) return;
        setEnrolled(true);
      })
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUnlockWithFaceId = async () => {
    setErrorMsg(null);

    if (!browserSupportsWebAuthn()) {
      setErrorMsg(
        "Trình duyệt này không hỗ trợ Face ID / Passkey. Bạn hãy mở trên Safari iPhone nhé."
      );
      return;
    }

    setLoading(true);
    try {
      const optRes = await fetch("/api/passkey/login/options", {
        method: "POST",
      });
      const optJson = await optRes.json();
      if (!optRes.ok) {
        throw new Error(optJson.error || "Không thể khởi tạo quét Face ID.");
      }

      const authResponse = await startAuthentication({ optionsJSON: optJson });

      const verifyRes = await fetch("/api/passkey/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response: authResponse }),
      });
      const verifyJson = await verifyRes.json();
      if (!verifyRes.ok || !verifyJson.verified) {
        throw new Error(verifyJson.error || "Face ID không khớp chủ sở hữu.");
      }

      await supabase.auth.setSession({
        access_token: verifyJson.access_token,
        refresh_token: verifyJson.refresh_token,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "NotAllowedError") {
        setErrorMsg("Đã hủy quét Face ID. Chạm lại nút bên dưới để mở khóa.");
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Không thể mở khóa bằng Face ID."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEnrollFaceId = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!browserSupportsWebAuthn()) {
      setErrorMsg(
        "Thiết bị hoặc trình duyệt này không hỗ trợ Face ID / Passkey. Hãy mở bằng Safari trên iPhone."
      );
      return;
    }

    if (!pin.trim()) {
      setErrorMsg("Vui lòng nhập mã xác nhận chủ nhân.");
      return;
    }

    setLoading(true);
    try {
      const optRes = await fetch("/api/passkey/register/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pin.trim() }),
      });
      const optJson = await optRes.json();
      if (!optRes.ok) {
        throw new Error(optJson.error || "Mã xác nhận không đúng.");
      }

      const regResponse = await startRegistration({ optionsJSON: optJson });

      const verifyRes = await fetch("/api/passkey/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: pin.trim(),
          response: regResponse,
          deviceName: "iPhone Face ID",
        }),
      });
      const verifyJson = await verifyRes.json();
      if (!verifyRes.ok || !verifyJson.verified) {
        throw new Error(
          verifyJson.error || "Không thể lưu Face ID cho thiết bị này."
        );
      }

      await supabase.auth.setSession({
        access_token: verifyJson.access_token,
        refresh_token: verifyJson.refresh_token,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "NotAllowedError") {
        setErrorMsg("Đã hủy quét Face ID. Bạn bấm thử lại nhé.");
      } else if (err instanceof Error && err.name === "InvalidStateError") {
        setErrorMsg(
          "Thiết bị này đã được gắn Face ID rồi! Bạn quay lại bấm Mở khóa bằng Face ID nhé."
        );
        setEnrolled(true);
        setShowSetupForm(false);
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Không thể kích hoạt Face ID."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#1F1B18] flex items-center justify-center p-5 pt-safe pb-safe">
      <div className="w-full max-w-sm space-y-6 animate-view-enter">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#C86446] text-white font-serif font-bold text-2xl flex items-center justify-center shadow-[0_12px_28px_rgba(200,100,70,0.35)]">
            K
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C86446]">
              Nhật ký khóa riêng
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#1F1B18] mt-0.5">
              Kỷ Niệm Của Tôi
            </h1>
          </div>
        </div>

        {/* Face ID Vault Card */}
        <div className="bg-white border border-[#ECE4D8] rounded-[32px] p-7 shadow-[0_16px_44px_rgba(31,27,24,0.07)] text-center space-y-6">
          {/* Animated Face ID Emblem */}
          <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
            <div
              className={`absolute inset-0 rounded-[28px] bg-[#FBF0EC] border border-[#F0D5CB] transition-transform duration-700 ${
                loading ? "scale-110 animate-pulse" : ""
              }`}
            />
            <ScanFace className="relative w-12 h-12 text-[#C86446] stroke-[1.6]" />
          </div>

          {isInAppBrowser && (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl px-3.5 py-2.5 text-left leading-relaxed">
              Bạn đang mở link bên trong ứng dụng chat (Zalo/Messenger) nên iPhone sẽ chặn quét Face ID. Hãy bấm nút <strong>⋯</strong> chọn <strong>Mở bằng Safari</strong> nhé!
            </div>
          )}

          {checkingStatus ? (
            <div className="py-4 flex flex-col items-center gap-2 text-xs text-[#6B625B]">
              <Loader2 className="w-5 h-5 text-[#C86446] animate-spin" />
              <span>Đang kiểm tra khóa Face ID...</span>
            </div>
          ) : !showSetupForm ? (
            <div className="space-y-5">
              <div className="space-y-1">
                <h2 className="font-serif text-xl font-semibold text-[#1F1B18]">
                  Xác thực chủ sở hữu
                </h2>
                <p className="text-xs text-[#6B625B] leading-relaxed">
                  Chạm nút bên dưới để mở khóa nhanh bằng Face ID trên iPhone của bạn.
                </p>
              </div>

              {errorMsg && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-2xl px-3.5 py-2.5 text-left">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleUnlockWithFaceId()}
                className="w-full bg-[#1F1B18] hover:bg-[#C86446] disabled:bg-[#B8AFA6] text-white text-sm font-semibold py-3.5 px-5 rounded-full shadow-[0_10px_24px_rgba(31,27,24,0.18)] transition-all active:scale-[0.98] flex items-center justify-center gap-2.5 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ScanFace className="w-5 h-5" />
                )}
                {loading ? "Đang quét Face ID..." : "Mở khóa bằng Face ID"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setShowSetupForm(true);
                }}
                className="text-[11px] font-medium text-[#8A7F76] hover:text-[#1F1B18] transition-colors cursor-pointer"
              >
                Thiết lập Face ID trên thiết bị mới
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleEnrollFaceId(e)}
              className="space-y-4 text-left"
            >
              <div className="text-center space-y-1">
                <h2 className="font-serif text-xl font-semibold text-[#1F1B18]">
                  Kích hoạt Face ID
                </h2>
                <p className="text-xs text-[#6B625B] leading-relaxed">
                  Nhập mã xác nhận chủ nhân 1 lần duy nhất để gắn Face ID của iPhone này.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-[#5C534C] flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-[#C86446]" />
                  Mã xác nhận chủ nhân
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Nhập mã 6 số của bạn"
                  className="w-full bg-[#FAF7F2] border border-[#E8E0D4] rounded-2xl px-4 py-3 text-center tracking-[0.3em] font-semibold text-base text-[#1F1B18] placeholder:tracking-normal placeholder:font-normal placeholder:text-xs focus:outline-none focus:border-[#C86446]"
                />
              </div>

              {errorMsg && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-2xl px-3.5 py-2.5">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#C86446] hover:bg-[#A94F34] disabled:bg-[#D8CFC4] text-white text-sm font-semibold py-3.5 px-5 rounded-full shadow-[0_10px_24px_rgba(200,100,70,0.3)] transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ScanFace className="w-5 h-5" />
                )}
                {loading ? "Đang gắn Face ID..." : "Quét Face ID & Khóa máy này"}
              </button>

              {enrolled && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setShowSetupForm(false);
                  }}
                  className="w-full text-center text-xs font-medium text-[#6B625B] hover:text-[#1F1B18] pt-1 cursor-pointer"
                >
                  ← Quay lại mở khóa Face ID
                </button>
              )}
            </form>
          )}
        </div>

        {/* Footer Security Note */}
        <div className="flex items-center justify-center gap-4 text-[11px] text-[#7D7269]">
          <span className="inline-flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-[#C86446]" />
            Không cho đăng ký ngoài
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#4E6B5C]" />
            Bảo mật Apple Passkey
          </span>
        </div>
      </div>
    </div>
  );
}
