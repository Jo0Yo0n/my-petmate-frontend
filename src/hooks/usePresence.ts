import { useEffect, useState } from 'react';

/** 닫힌 뒤에도 사라지는 움직임이 끝날 때까지 화면에 남긴다. */
export function usePresence(visible: boolean, exitMs: number) {
  const [present, setPresent] = useState(visible);
  if (visible && !present) setPresent(true);
  useEffect(() => {
    if (visible || !present) return;
    const timer = setTimeout(() => setPresent(false), exitMs);
    return () => clearTimeout(timer);
  }, [visible, present, exitMs]);
  return visible || present;
}
