"use client";

import * as React from "react";

/**
 * Real microphone amplitude, for driving the orb.
 *
 * The existing speech hook wraps `SpeechRecognition`, which reports *words* and
 * nothing about loudness — so anything reacting to "the user speaking" could
 * only have been a CSS loop running on a boolean. That is the thing this
 * deliberately is not: the value below is measured from the live input stream,
 * so a quiet answer moves the orb less than a loud one, and silence settles it.
 *
 * Mechanics that matter:
 *
 * - **RMS, not peak.** Peak amplitude jumps on every consonant and reads as
 *   jitter. Root-mean-square over the frame is what perceived loudness follows.
 * - **Asymmetric smoothing.** Rising fast and falling slow is how a level meter
 *   behaves and how a voice actually decays; symmetric smoothing either lags
 *   the onset or twitches on the tail.
 * - **A noise floor.** Room tone would otherwise hold the orb permanently
 *   slightly awake, which reads as broken rather than alive.
 *
 * The stream and the AudioContext are torn down on stop. Leaving a mic open
 * after an interview ends is a privacy problem, not just a leak — the browser
 * keeps showing the recording indicator.
 */

export type AudioLevelState = "idle" | "requesting" | "active" | "denied" | "unsupported";

const NOISE_FLOOR = 0.012;
const ATTACK = 0.45; // toward a louder reading — fast
const RELEASE = 0.12; // toward a quieter one — slow

export function useAudioLevel() {
  const [state, setState] = React.useState<AudioLevelState>("idle");

  /*
   * The level lives in a ref, not in state.
   *
   * It updates on every animation frame; routing that through React would
   * re-render the whole interview sixty times a second. The orb reads the ref
   * from inside its own frame loop instead.
   */
  const levelRef = React.useRef(0);

  const streamRef = React.useRef<MediaStream | null>(null);
  const contextRef = React.useRef<AudioContext | null>(null);
  const rafRef = React.useRef<number | null>(null);

  const stop = React.useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;

    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;

    void contextRef.current?.close().catch(() => {});
    contextRef.current = null;

    levelRef.current = 0;
    setState((current) => (current === "denied" || current === "unsupported" ? current : "idle"));
  }, []);

  const start = React.useCallback(async () => {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }
    if (streamRef.current) return;

    setState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          // The browser's own processing keeps room tone out of the reading,
          // which matters more here than fidelity — nothing is recorded.
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) {
        setState("unsupported");
        return;
      }

      const context = new Ctx();
      contextRef.current = context;
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      // Small FFT: this is an envelope follower, not a spectrum analyser, and a
      // shorter window responds faster.
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.5;
      source.connect(analyser);

      const buffer = new Float32Array(analyser.fftSize);

      const tick = () => {
        analyser.getFloatTimeDomainData(buffer);

        let sum = 0;
        for (let i = 0; i < buffer.length; i += 1) sum += buffer[i] * buffer[i];
        const rms = Math.sqrt(sum / buffer.length);

        // Above the floor, mapped to 0–1 with a curve: speech sits low in the
        // linear range, so a square root spends more of the visual range where
        // the voice actually lives.
        const raw = Math.min(1, Math.sqrt(Math.max(0, rms - NOISE_FLOOR) * 7.5));
        const coefficient = raw > levelRef.current ? ATTACK : RELEASE;
        levelRef.current += (raw - levelRef.current) * coefficient;

        rafRef.current = requestAnimationFrame(tick);
      };

      setState("active");
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Denied, or no device. Either way the UI falls back to typing.
      setState("denied");
      stop();
      setState("denied");
    }
  }, [stop]);

  React.useEffect(() => stop, [stop]);

  return { start, stop, state, levelRef };
}
