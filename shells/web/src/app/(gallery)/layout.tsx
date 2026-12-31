/**
 * The frame of the kit's gallery: the signed-in pages' own, less the band's run (`(app)/layout.tsx`),
 * which reads the request. So in production, where the gallery is a «not found» (`allowed.ts`), it is
 * made once at the build and drawn at no request (W-183, floors `missing-file`).
 */
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { galleryAllowed } from "@/features/gallery/allowed";
import { AppFrame } from "@/features/shell/AppFrame";
import Loading from "../(app)/loading";

export default function GalleryLayout({ children }: { children: ReactNode }) {
  if (!galleryAllowed(process.env.NODE_ENV, process.env.KIT_GALLERY)) notFound();
  return <AppFrame wait={<Loading />}>{children}</AppFrame>;
}
