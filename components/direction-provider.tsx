"use client";

import { Direction } from "radix-ui";

// Radix primitives read direction from context, not from <html dir>.
export function DirectionProvider({
  dir,
  children,
}: {
  dir: "rtl" | "ltr";
  children: React.ReactNode;
}) {
  return <Direction.Provider dir={dir}>{children}</Direction.Provider>;
}
