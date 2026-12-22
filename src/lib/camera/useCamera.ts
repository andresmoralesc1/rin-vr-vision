'use client';
import { useState, useCallback, useEffect, useRef } from 'react';
import type { CameraStatus } from './permissionStates';
import { isUnsupported } from './permissionStates';

export function useCamera() {
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (isUnsupported()) setStatus('unsupported');
  }, []);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const stop = useCallback(() => {
    requestIdRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setStream(null);
    setStatus(isUnsupported() ? 'unsupported' : 'idle');
  }, []);

  const request = useCallback(async () => {
    if (isUnsupported()) {
      setStatus('unsupported');
      return;
    }
    const id = ++requestIdRef.current;
    setStatus('requesting');
    setError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (id !== requestIdRef.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      streamRef.current = s;
      setStream(s);
      setStatus('granted');
    } catch (e) {
      if (id !== requestIdRef.current) return;
      setError(e instanceof Error ? e : new Error(String(e)));
      setStatus('denied');
    }
  }, []);

  return { status, stream, error, request, stop };
}