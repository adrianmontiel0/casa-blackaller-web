"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VideoDatos } from "@/lib/medios/fotos";
import { Foto } from "./Foto";

/**
 * Change medios-la-casa (design D-7): a muted looping video over its poster photo. Server markup is
 * the poster alone (a lazy <Foto>); the <video> and its sources are added only when the figure comes
 * near the viewport (IntersectionObserver, 200 px margin), so no video byte loads before scroll. It
 * plays while visible and pauses when it leaves. With prefers-reduced-motion the poster stays and the
 * video is never created. muted + playsInline + loop + autoplay, preload="none", no audio track in
 * the file, aria-hidden (the poster's alt describes the scene).
 * Change navegacion-home (design D-1): the video never shows a play glyph or native controls. It stays
 * invisible over the poster until it is actually playing (the `playing` event); if the browser refuses
 * to play it (iOS Low Power Mode, a blocked autoplay) or it fails to load, the element is removed and
 * the poster stays (`data-video-bucle="poster"`). medios.css also hides WebKit's start-playback button.
 */
export function VideoBucle({ video, sizes }: { video: VideoDatos; sizes: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const [activo, setActivo] = useState(false);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [fallido, setFallido] = useState(false);

  // A play() interrupted by pause() (the figure left the viewport) is not a failure; a refusal is.
  const rechazo = useCallback((e: unknown) => {
    if (e instanceof DOMException && e.name === "AbortError") return;
    setFallido(true);
  }, []);

  useEffect(() => {
    const el = caja.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada) return;
        if (entrada.isIntersecting) {
          setActivo(true);
          ref.current?.play().catch(rechazo);
        } else {
          ref.current?.pause();
        }
      },
      { rootMargin: "200px 0px" },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [rechazo]);

  // The first play() after mounting the element: autoplay may be refused, which leaves the poster.
  useEffect(() => {
    if (activo && !fallido) ref.current?.play().catch(rechazo);
  }, [activo, fallido, rechazo]);

  const conVideo = activo && !fallido;
  return (
    <div ref={caja} className="video-bucle" data-video-bucle={conVideo && reproduciendo ? "video" : "poster"}>
      <Foto foto={video.poster} sizes={sizes} />
      {conVideo ? (
        <video
          ref={ref}
          className="photo"
          muted
          loop
          playsInline
          autoPlay
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
          controls={false}
          disablePictureInPicture
          data-reproduciendo={reproduciendo ? "si" : "no"}
          onPlaying={() => setReproduciendo(true)}
        >
          <source src={video.webm} type="video/webm" />
          {/* The last source failing means no source could load: keep the poster. */}
          <source src={video.mp4} type="video/mp4" onError={() => setFallido(true)} />
        </video>
      ) : null}
    </div>
  );
}
