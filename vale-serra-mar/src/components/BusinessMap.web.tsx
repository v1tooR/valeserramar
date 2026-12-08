import React, { useEffect, useMemo, useRef } from "react";
import {
  mapHTML,
  selectedMapItem,
  type MapProps,
} from "../maps/openStreetMap";

export function BusinessMap({ businesses, publicPlaces, onSelect, city, region }: MapProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(
    () => mapHTML(businesses, { city, region }, publicPlaces),
    [businesses, city, publicPlaces, region],
  );
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (
        event.source !== frame.current?.contentWindow ||
        typeof event.data !== "string"
      )
        return;
      const selected = selectedMapItem(event.data, businesses, publicPlaces);
      if (selected) onSelect(selected);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [businesses, onSelect, publicPlaces]);
  return (
    <iframe
      ref={frame}
      title="Mapa de negócios e espaços públicos"
      srcDoc={html}
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="strict-origin-when-cross-origin"
      style={{
        border: 0,
        width: "100%",
        height: "100%",
        flex: 1,
        minHeight: 0,
      }}
    />
  );
}
