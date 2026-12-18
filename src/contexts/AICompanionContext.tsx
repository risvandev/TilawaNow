"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { updateUserData, useUserData } from "@/lib/user-data/store";

interface UserAIMemory {
  lastReadAyah: string | null;
}

interface AICompanionContextType {
  currentContext: {
    surahId: number | null;
    ayahNumber: number | null;
    verseKey: string | null;
  };
  userAIMemory: UserAIMemory;
  updateCurrentContext: (surahId: number, ayahNumber: number, verseKey: string) => void;
  refreshMemory: () => Promise<void>;
  isLoading: boolean;
}

const AICompanionContext = createContext<AICompanionContextType | undefined>(undefined);

export const AICompanionProvider = ({ children }: { children: React.ReactNode }) => {
  const { lastReadAyah } = useUserData();
  const [currentContext, setCurrentContext] = useState<AICompanionContextType["currentContext"]>({
    surahId: null,
    ayahNumber: null,
    verseKey: null,
  });
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateCurrentContext = useCallback((surahId: number, ayahNumber: number, verseKey: string) => {
    setCurrentContext({ surahId, ayahNumber, verseKey });
    // Remember where the reader is, without saving on every scroll step.
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      updateUserData((data) => ({ ...data, lastReadAyah: verseKey }));
      timeoutRef.current = null;
    }, 2000);
  }, []);

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  const refreshMemory = useCallback(async () => {}, []);

  const value = useMemo<AICompanionContextType>(() => ({
    currentContext,
    userAIMemory: { lastReadAyah },
    updateCurrentContext,
    refreshMemory,
    isLoading: false,
  }), [currentContext, lastReadAyah, updateCurrentContext, refreshMemory]);

  return <AICompanionContext.Provider value={value}>{children}</AICompanionContext.Provider>;
};

export const useAICompanion = () => {
  const context = useContext(AICompanionContext);
  if (context === undefined) {
    throw new Error("useAICompanion must be used within an AICompanionProvider");
  }
  return context;
};
