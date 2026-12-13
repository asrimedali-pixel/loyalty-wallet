"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";

import { newRequestId } from "@/lib/request-id";
import {
  addStamps,
  lookupCard,
  redeemReward,
  undoVisit,
  type CardChange,
  type CounterError,
  type FoundCard,
} from "./actions";
import { CardPanel } from "./card-panel";
import { ManualLookup } from "./manual-lookup";
import { QrScanner } from "./qr-scanner";

type Notice = { tone: "success" | "error"; text: string };

/**
 * The counter screen: find a card (camera or typing), then add stamps or give
 * the reward. Each tap gets a request id; if the internet drops and the same
 * tap is tried again, the same id is reused, so nothing is counted twice.
 */
export function ScanStation({ brandColor }: { brandColor: string }) {
  const t = useTranslations("Scan");
  const [card, setCard] = useState<FoundCard | null>(null);
  const [count, setCount] = useState(1);
  const [lastVisit, setLastVisit] = useState<{ visitId: string; count: number } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [cameraUsed, setCameraUsed] = useState(false);
  const [pending, startTransition] = useTransition();
  const retry = useRef<{ key: string; id: string } | null>(null);
  const lastScan = useRef({ serial: "", at: 0 });

  function requestIdFor(key: string): string {
    if (retry.current?.key !== key) retry.current = { key, id: newRequestId() };
    return retry.current.id;
  }

  function showError(error: CounterError | "network") {
    setNotice({ tone: "error", text: t(`errors.${error}`) });
  }

  /** The camera sees the same card many times a second: look it up once, then ignore it for 5 seconds. */
  function scanned(serial: string) {
    const now = Date.now();
    if (serial === lastScan.current.serial && now - lastScan.current.at < 5000) return;
    lastScan.current = { serial, at: now };
    lookup(serial);
  }

  function lookup(text: string) {
    startTransition(async () => {
      try {
        const result = await lookupCard(text);
        if (!result.ok) return showError(result.error);
        setCard(result.card);
        setCount(1);
        setLastVisit(null);
        setNotice(null);
      } catch {
        showError("network");
      }
    });
  }

  /** Runs a change on the card; on success updates the stamps shown. */
  function change(action: () => Promise<CardChange>, onDone: (result: Extract<CardChange, { ok: true }>) => void) {
    if (!card) return;
    startTransition(async () => {
      let result: CardChange;
      try {
        result = await action();
      } catch {
        return showError("network"); // keep the request id: the retry is safe
      }
      retry.current = null;
      if (!result.ok) {
        if (result.error === "notActive") setCard({ ...card, businessActive: false });
        if (result.stamps !== undefined) setCard({ ...card, stamps: result.stamps });
        return showError(result.error);
      }
      setCard({ ...card, stamps: result.stamps, stampsRequired: result.stampsRequired });
      navigator.vibrate?.(60);
      onDone(result);
    });
  }

  function add() {
    if (!card) return;
    const stamps = count;
    const id = requestIdFor(`add:${card.passId}:${stamps}`);
    change(
      () => addStamps(card.passId, stamps, id),
      (result) => {
        setLastVisit(result.visitId ? { visitId: result.visitId, count: stamps } : null);
        setNotice({ tone: "success", text: t("stampsAdded", { count: stamps }) });
        setCount(1);
      },
    );
  }

  function redeem() {
    if (!card) return;
    const question = t("giveRewardConfirm", {
      reward: card.rewardText,
      name: card.customerName,
      count: card.stampsRequired,
    });
    if (!window.confirm(question)) return;
    const id = requestIdFor(`redeem:${card.passId}`);
    change(
      () => redeemReward(card.passId, id),
      () => {
        setLastVisit(null);
        setNotice({ tone: "success", text: t("rewardGiven") });
      },
    );
  }

  function undo() {
    if (!card || !lastVisit) return;
    const { visitId } = lastVisit;
    change(
      () => undoVisit(card.passId, visitId),
      () => {
        setLastVisit(null);
        setNotice({ tone: "success", text: t("undone") });
      },
    );
  }

  function next() {
    // The last customer may still hold their phone in front of the camera.
    lastScan.current.at = Date.now();
    setCard(null);
    setLastVisit(null);
    setNotice(null);
  }

  return (
    <div className="space-y-4">
      {notice && (
        <p
          role={notice.tone === "error" ? "alert" : "status"}
          className={
            notice.tone === "error"
              ? "rounded-2xl border border-danger/25 bg-danger-soft p-3 text-center font-medium text-danger"
              : "rounded-2xl border border-success/25 bg-success-soft p-3 text-center text-lg font-bold text-success"
          }
          data-testid="scan-notice"
        >
          {notice.text}
        </p>
      )}

      {card ? (
        <CardPanel
          card={card}
          brandColor={brandColor}
          count={count}
          onCountChange={setCount}
          pending={pending}
          canUndo={lastVisit !== null}
          undoCount={lastVisit?.count ?? 0}
          onAdd={add}
          onRedeem={redeem}
          onUndo={undo}
          onNext={next}
        />
      ) : (
        <div className="space-y-6">
          <QrScanner onSerial={scanned} paused={pending} startNow={cameraUsed} onStarted={() => setCameraUsed(true)} />
          <ManualLookup onSearch={lookup} pending={pending} />
        </div>
      )}
    </div>
  );
}
