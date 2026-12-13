"use client";

import { Camera, CameraOff, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { serialFromQr } from "@/lib/loyalty/card-query";

type CameraState = "off" | "starting" | "on" | "denied" | "unavailable";
type ReadQr = (video: HTMLVideoElement) => Promise<string | null>;

type BarcodeDetectorClass = {
  new (options: { formats: string[] }): { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
  getSupportedFormats(): Promise<string[]>;
};

/** The phone's built-in QR reader when there is one (Android Chrome), else jsQR (iPhone, computers). */
async function createQrReader(): Promise<ReadQr> {
  const Detector = (globalThis as { BarcodeDetector?: BarcodeDetectorClass }).BarcodeDetector;
  if (Detector && (await Detector.getSupportedFormats().catch((): string[] => [])).includes("qr_code")) {
    const detector = new Detector({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }

  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return async (video) => {
    if (!context || video.videoWidth === 0) return null;
    const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(image.data, image.width, image.height, { inversionAttempts: "attemptBoth" })?.data ?? null;
  };
}

/**
 * Live camera that reads the QR code on a customer's card (phone screen or
 * wallet). Calls onSerial with the card's code; ignores other QR codes.
 */
export function QrScanner({
  onSerial,
  paused,
  startNow,
  onStarted,
}: {
  onSerial: (serial: string) => void;
  paused: boolean;
  startNow: boolean;
  onStarted: () => void;
}) {
  const t = useTranslations("Scan");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [wanted, setWanted] = useState(startNow);
  const [state, setState] = useState<CameraState>(startNow ? "starting" : "off");
  const [wrongQr, setWrongQr] = useState(false);

  const handleValue = useEffectEvent((value: string) => {
    if (paused) return;
    const serial = serialFromQr(value);
    setWrongQr(!serial);
    if (serial) onSerial(serial);
  });
  const started = useEffectEvent(() => {
    setState("on");
    onStarted();
  });
  const failed = useEffectEvent((error: unknown) => {
    setState(error instanceof DOMException && error.name === "NotAllowedError" ? "denied" : "unavailable");
    setWanted(false);
  });

  useEffect(() => {
    if (!wanted) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function run() {
      try {
        // Missing on http pages (except localhost) and on very old browsers.
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("No camera API");
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        const video = videoRef.current;
        if (stopped || !video) return;
        video.srcObject = stream;
        await video.play();
        const read = await createQrReader();
        if (stopped) return;
        started();

        const tick = async () => {
          if (stopped) return;
          const value = await read(video).catch(() => null);
          if (value && !stopped) handleValue(value);
          timer = setTimeout(tick, 200);
        };
        void tick();
      } catch (error) {
        if (!stopped) failed(error);
      }
    }
    void run();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [wanted]);

  const live = state === "starting" || state === "on";

  return (
    <div className="space-y-3">
      <div
        className={`relative overflow-hidden rounded-3xl bg-black ${live ? "aspect-square sm:aspect-video" : "hidden"}`}
      >
        <video ref={videoRef} className="size-full object-cover" playsInline muted aria-label={t("cameraLabel")} />
        <div className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-white/80" aria-hidden />
        {state === "starting" && (
          <p className="absolute inset-0 grid place-items-center text-white">
            <LoaderCircle className="size-8 animate-spin" aria-label={t("cameraStarting")} />
          </p>
        )}
        {paused && state === "on" && (
          <p className="absolute inset-0 grid place-items-center bg-black/40 text-white">
            <LoaderCircle className="size-8 animate-spin" aria-hidden />
          </p>
        )}
      </div>

      {wrongQr && live && (
        <p role="status" className="text-center text-sm font-medium text-warning">
          {t("wrongQr")}
        </p>
      )}
      {(state === "denied" || state === "unavailable") && (
        <p role="alert" className="rounded-2xl border border-warning/30 bg-warning-soft p-3 text-sm text-warning" data-testid="camera-problem">
          {state === "denied" ? t("cameraDenied") : t("cameraUnavailable")}
        </p>
      )}

      {live ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => {
            setWanted(false);
            setState("off");
          }}
        >
          <CameraOff aria-hidden />
          {t("stopCamera")}
        </Button>
      ) : (
        <Button
          type="button"
          size="xl"
          className="w-full"
          data-testid="open-camera"
          onClick={() => {
            setState("starting");
            setWanted(true);
          }}
        >
          <Camera aria-hidden />
          {t("openCamera")}
        </Button>
      )}
    </div>
  );
}
