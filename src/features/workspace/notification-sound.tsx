"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";

const preference = "ale-notification-sound";
let audio: AudioContext | undefined;
let enabled = true;
let lastPlayed = 0;
const heard = new Set<string>();

function unlockAudio() {
  audio ??= new AudioContext();
  void audio.resume().catch(() => {});
}

export function playNotificationSound(id: string) {
  if (heard.has(id)) return;
  heard.add(id);
  if (heard.size > 500) heard.delete(heard.values().next().value!);
  if (!enabled || !audio || audio.state !== "running" || Date.now() - lastPlayed < 1500) return;
  lastPlayed = Date.now();
  for (const [offset, frequency] of [[0, 660], [0.15, 880]]) {
    const start = audio.currentTime + offset;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.12, start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    tone.connect(volume);
    volume.connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.22);
    tone.onended = () => { tone.disconnect(); volume.disconnect(); };
  }
}

export function NotificationSoundButton() {
  const soundOn = useSyncExternalStore(
    (listener) => {
      window.addEventListener("notification-sound-preference", listener);
      return () => window.removeEventListener("notification-sound-preference", listener);
    }, () => enabled, () => true);
  const muted = !soundOn;
  useEffect(() => {
    try { enabled = localStorage.getItem(preference) !== "off"; } catch {}
    window.dispatchEvent(new Event("notification-sound-preference"));
    const unlock = () => {
      if (enabled && "AudioContext" in window) unlockAudio();
    };
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, []);
  return <button type="button" className="request-bell"
    aria-label={muted ? "Enable notification sound" : "Mute notification sound"}
    title={muted ? "Enable notification sound" : "Mute notification sound"}
    aria-pressed={!muted}
    onClick={() => {
      enabled = !enabled;
      window.dispatchEvent(new Event("notification-sound-preference"));
      try { localStorage.setItem(preference, enabled ? "on" : "off"); } catch {}
      if (enabled && "AudioContext" in window) {
        unlockAudio();
        void audio?.resume().then(() => playNotificationSound("test-" + Date.now()));
      }
    }}>
    {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
  </button>;
}
