"use client";

/**
 * Dictation for the prompt box, with no new dependency.
 *
 * Uses the browser's own speech recognition (Chrome, Edge, Safari). The browser
 * sends the audio to its speech service to turn it into text, so the words
 * leave the device; nothing here stores audio. Where the API does not exist
 * (Firefox, most embedded browsers), `supported` stays false and the caller
 * shows nothing.
 *
 * The microphone level for the waveform is read from the same microphone with
 * an AnalyserNode, so the bars follow the voice rather than a simulation.
 */

import { useCallback, useEffect, useRef, useState } from "react";

type RecognitionEvent = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
};
type Recognizer = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};
type RecognizerCtor = new () => Recognizer;

function recognizerCtor(): RecognizerCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognizerCtor;
    webkitSpeechRecognition?: RecognizerCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const LEVEL_EVERY_MS = 50;

export function useVoiceInput() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const transcriptRef = useRef("");
  const recognizerRef = useRef<Recognizer | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setSupported(recognizerCtor() !== null);
  }, []);

  const releaseMicrophone = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    contextRef.current?.close().catch(() => undefined);
    contextRef.current = null;
  }, []);

  /** Stops listening. The last phrase can arrive a moment later, before Send. */
  const stop = useCallback(() => {
    const recognizer = recognizerRef.current;
    recognizerRef.current = null;
    try {
      recognizer?.stop();
    } catch {
      // Already stopped.
    }
    releaseMicrophone();
    setListening(false);
    setLevel(0);
  }, [releaseMicrophone]);

  const start = useCallback(async () => {
    const Ctor = recognizerCtor();
    if (!Ctor) {
      setError("Voice input is not available in this browser.");
      return;
    }
    stop();
    setError(null);
    transcriptRef.current = "";

    const recognizer = new Ctor();
    recognizer.lang = navigator.language || "en-US";
    recognizer.continuous = true;
    recognizer.interimResults = false;
    recognizer.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          transcriptRef.current = `${transcriptRef.current} ${result[0].transcript}`.trim();
        }
      }
    };
    recognizer.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      setError(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone access was blocked. Allow it in the browser to dictate."
          : `Voice input stopped (${event.error}).`
      );
      stop();
    };
    recognizer.onend = () => {
      // The browser ends a session on silence; stay in sync with that.
      if (recognizerRef.current === recognizer) stop();
    };

    recognizerRef.current = recognizer;
    try {
      recognizer.start();
    } catch {
      recognizerRef.current = null;
      setError("Could not start voice input.");
      return;
    }
    setListening(true);

    // The waveform. If the level cannot be read, recognition still works and
    // the bars stay flat.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (recognizerRef.current !== recognizer) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const context = new AudioContext();
      contextRef.current = context;
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      timerRef.current = setInterval(() => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const value of samples) {
          const centred = (value - 128) / 128;
          sum += centred * centred;
        }
        const rms = Math.sqrt(sum / samples.length);
        setLevel(Math.min(1, rms * 4));
      }, LEVEL_EVERY_MS);
    } catch {
      // Recognition keeps going without a waveform.
    }
  }, [stop]);

  /** The words heard so far in this take. */
  const transcript = useCallback(() => transcriptRef.current, []);

  const clear = useCallback(() => {
    transcriptRef.current = "";
  }, []);

  // Never leave the microphone open when the prompt goes away.
  useEffect(() => stop, [stop]);

  return { supported, listening, level, error, start, stop, transcript, clear };
}
