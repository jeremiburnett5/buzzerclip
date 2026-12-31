"use client";
import { useEffect } from "react";
import { keepUtm } from "@/lib/utm";

/** In every page, so an ad link works wherever it lands. */
export function KeepUtm() {
  useEffect(keepUtm, []);
  return null;
}
