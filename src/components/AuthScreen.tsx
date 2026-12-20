"use client";

import React, { useEffect, useState } from "react";
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import {
  ArrowLeft,
  ChevronRight,
  KeyRound,
  Loader2,
  MapPin,
  ScanFace,
  ShieldCheck,
} from "lucide-react";
import { JournalMark } from "./JournalMark";
import styles from "./AuthScreen.module.css";
import { supabase } from "@/lib/supabase";

export function AuthScreen({ checkingSession }: { checkingSession: boolean }) {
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
    if (checkingSession) return;
    const controller = new AbortController();
    fetch("/api/passkey/status", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (typeof data.enrolled !== "boolean") throw new Error();
        if (controller.signal.aborted) return;
        setEnrolled(data.enrolled);
        setShowSetupForm(!data.enrolled);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setErrorMsg(
            "Chưa kiểm tra được trạng thái Face ID. Hãy kiểm tra kết nối rồi thử mở khóa."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingStatus(false);
      });
    return () => controller.abort();
  }, [checkingSession]);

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

      const { error } = await supabase.auth.setSession({
        access_token: verifyJson.access_token,
        refresh_token: verifyJson.refresh_token,
      });
      if (error)
        throw new Error("Không thể mở phiên đăng nhập. Vui lòng thử lại.");
    } catch (err) {
      if (err instanceof Error && err.name === "NotAllowedError") {
        setErrorMsg("Đã hủy quét Face ID. Chạm lại nút để mở khóa.");
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : "Không thể mở khóa bằng Face ID."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEnrollFaceId = async () => {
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

      const { error } = await supabase.auth.setSession({
        access_token: verifyJson.access_token,
        refresh_token: verifyJson.refresh_token,
      });
      if (error)
        throw new Error("Không thể mở phiên đăng nhập. Vui lòng thử lại.");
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
          err instanceof Error ? err.message : "Không thể kích hoạt Face ID."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const checking = checkingSession || checkingStatus;
  const actionLabel = checking
    ? "Đang kiểm tra khóa…"
    : loading
      ? "Đang xác thực…"
      : showSetupForm
        ? "Kích hoạt Face ID"
        : "Mở khóa bằng Face ID";

  return (
    <main className={styles.cover}>
      <div className={styles.landscape}>
        <img src="/ha-long.webp" alt="" fetchPriority="high" />
        <span className={styles.location}>
          <MapPin size={16} /> Vịnh Hạ Long, Việt Nam
        </span>
      </div>
      <section className={styles.page} aria-labelledby="journal-title">
        <JournalMark className={styles.mark} />
        <h1 id="journal-title" className="font-serif">
          Kỷ Niệm
        </h1>
        <p className={styles.eyebrow}>Nhật ký hành trình</p>
        <form
          className={styles.form}
          aria-busy={checking || loading}
          onSubmit={(event) => {
            event.preventDefault();
            if (checking || loading) return;
            if (showSetupForm) void handleEnrollFaceId();
            else void handleUnlockWithFaceId();
          }}
        >
          {showSetupForm ? (
            <div className="space-y-3 animate-view-enter">
              <label
                htmlFor="owner-pin"
                className="block text-sm text-body leading-relaxed"
              >
                Nhập mã xác nhận của chủ nhân để thiết lập Face ID trên thiết bị
                này.
              </label>
              <input
                id="owner-pin"
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                disabled={loading}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Mã xác nhận"
                className="w-full bg-white/80 border border-line rounded-2xl px-4 py-3 text-center tracking-[0.3em] font-semibold text-base placeholder:tracking-normal placeholder:font-normal placeholder:text-sm focus:outline-none focus:border-clay"
              />
            </div>
          ) : (
            <p className="text-body text-sm leading-relaxed text-balance">
              Mở khóa để xem lại những chuyến đi và những khoảnh khắc đáng nhớ.
            </p>
          )}

          {isInAppBrowser && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3 text-left">
              Nếu không quét được Face ID, hãy chọn <strong>⋯</strong> rồi{" "}
              <strong>Mở bằng Safari</strong>.
            </p>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="text-xs leading-relaxed text-red-800 bg-red-50 border border-red-200 rounded-xl p-3 text-left"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={checking || loading}
            className={styles.unlock}
          >
            {checking || loading ? (
              <Loader2 className="animate-spin" size={22} />
            ) : (
              <ScanFace size={23} />
            )}
            <span aria-live="polite">{actionLabel}</span>
          </button>
          {(!showSetupForm || enrolled) && (
            <button
              type="button"
              disabled={checking || loading}
              onClick={() => {
                setErrorMsg(null);
                setPin("");
                setShowSetupForm(!showSetupForm);
              }}
              className={styles.secondary}
            >
              {showSetupForm ? (
                <>
                  <ArrowLeft size={16} /> Quay lại mở khóa
                </>
              ) : (
                <>
                  <KeyRound size={16} /> Thiết lập trên thiết bị mới{" "}
                  <ChevronRight size={15} />
                </>
              )}
            </button>
          )}
        </form>
        <p className={styles.security}>
          <ShieldCheck size={16} /> Bảo mật bằng Passkey
        </p>
      </section>
    </main>
  );
}
