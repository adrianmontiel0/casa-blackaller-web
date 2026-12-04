"use client";

import { useEffect, useRef, useState } from "react";
import type { VideoDatos } from "@/lib/medios/fotos";
import { Foto } from "./Foto";

/**
 * Change medios-la-casa (design D-7): a muted looping video over its poster photo. Server markup is
 * the poster alone (a lazy <Foto>); the <video> and its sources are added only when the figure comes
 * near the viewport (IntersectionObserver, 200 px margin), so no video byte loads before scroll. It
 * plays while visible and pauses when it leaves. With prefers-reduced-motion the poster stays and the
 * video is never created. muted + playsInline + loop + autoplay, preload="none", no audio track in
 * the file, aria-hidden (the poster's alt describes the scene).
 */
export function VideoBucle({ video, sizes }: { video: VideoDatos; sizes: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const [activo, setActivo] = useState(false);

  useEffect(() => {
    const el = caja.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada) return;
        if (entrada.isIntersecting) {
          setActivo(true);
          ref.current?.play().catch(() => {});
        } else {
          ref.current?.pause();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  return (
    <div ref={caja} className="video-bucle" data-video-bucle={activo ? "video" : "poster"}>
      <Foto foto={video.poster} sizes={sizes} />
      {activo ? (
        <video ref={ref} className="photo" muted loop playsInline autoPlay preload="none" aria-hidden="true" tabIndex={-1}>
          <source src={video.webm} type="video/webm" />
          <source src={video.mp4} type="video/mp4" />
        </video>
      ) : null}
    </div>
  );
}
