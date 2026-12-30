"use client";

import { useEffect } from "react";
import { useLanguage } from "@/lib/i18n";
import { setLang, start } from "@/lib/metrics";

export function Metrics() {
  const { language } = useLanguage();
  useEffect(() => setLang(language), [language]);
  useEffect(() => start(), []);
  return null;
}
