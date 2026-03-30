import { useEffect, useMemo, useRef, useState } from "react";
import { getAdSettings } from "../lib/api";

let adsenseScriptPromise = null;
let otherScriptPromise = null;

function loadScriptOnce(src, key) {
  const existing = document.querySelector(`script[data-ad-script="${key}"]`);
  if (existing) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = src;
    script.dataset.adScript = key;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
    document.head.appendChild(script);
  });
}

function loadAdsense(clientId) {
  if (!clientId) return Promise.reject(new Error("Missing AdSense client id"));
  if (!adsenseScriptPromise) {
    adsenseScriptPromise = loadScriptOnce(
      `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${clientId}`,
      "adsense"
    );
  }
  return adsenseScriptPromise;
}

function loadOtherScript(scriptUrl) {
  if (!scriptUrl) return Promise.reject(new Error("Missing other ad script url"));
  if (!otherScriptPromise) {
    otherScriptPromise = loadScriptOnce(scriptUrl, "other-network");
  }
  return otherScriptPromise;
}

function getPlacementSlot(placement) {
  const map = {
    top: import.meta.env.VITE_ADSENSE_SLOT_TOP,
    inline: import.meta.env.VITE_ADSENSE_SLOT_INLINE,
    bottom: import.meta.env.VITE_ADSENSE_SLOT_BOTTOM,
  };
  return map[placement] || "";
}

export default function AdSlot({
  placement = "inline",
  className = "",
  title = "Sponsored",
  compact = false,
}) {
  const [remoteConfig, setRemoteConfig] = useState(null);
  const provider = (remoteConfig?.provider || import.meta.env.VITE_AD_PROVIDER || "placeholder").toLowerCase();
  const adsenseClient = remoteConfig?.adsense_client_id || import.meta.env.VITE_ADSENSE_CLIENT_ID || "";
  const slot = (remoteConfig && {
    top: remoteConfig.adsense_slot_top,
    inline: remoteConfig.adsense_slot_inline,
    bottom: remoteConfig.adsense_slot_bottom,
  }[placement]) || getPlacementSlot(placement);
  const otherScriptUrl = remoteConfig?.other_script_url || import.meta.env.VITE_OTHER_AD_SCRIPT_URL || "";
  const otherSlot = (remoteConfig && {
    top: remoteConfig.other_slot_top,
    inline: remoteConfig.other_slot_inline,
    bottom: remoteConfig.other_slot_bottom,
  }[placement]) || "";
  const labelText = remoteConfig?.sponsored_label || title;
  const slotRef = useRef(null);

  const mode = useMemo(() => {
    if (provider === "adsense" && adsenseClient && slot) return "adsense";
    if (provider === "other" && otherScriptUrl) return "other";
    return "placeholder";
  }, [provider, adsenseClient, slot, otherScriptUrl]);

  useEffect(() => {
    let mounted = true;
    getAdSettings()
      .then((data) => {
        if (mounted) setRemoteConfig(data || null);
      })
      .catch(() => {
        if (mounted) setRemoteConfig(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (mode === "adsense") {
      loadAdsense(adsenseClient)
        .then(() => {
          try {
            window.adsbygoogle = window.adsbygoogle || [];
            window.adsbygoogle.push({});
          } catch (_) {
            // Ignore push errors to keep UI stable.
          }
        })
        .catch(() => {});
    }
    if (mode === "other") {
      loadOtherScript(otherScriptUrl).catch(() => {});
    }
  }, [mode, adsenseClient, otherScriptUrl]);

  return (
    <section className={`ad-shell ${compact ? "ad-compact" : ""} ${className}`.trim()} aria-label="Advertisement">
      <div className="ad-label">
        <span>{labelText}</span>
        <small>Advertisement</small>
      </div>
      <div className="ad-frame">
        {mode === "adsense" && (
          <ins
            ref={slotRef}
            className={`adsbygoogle ad-unit ad-unit-${placement}`}
            style={{ display: "block" }}
            data-ad-client={adsenseClient}
            data-ad-slot={slot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        )}
        {mode === "other" && (
          <div className="ad-other-slot" data-placement={placement} data-slot={otherSlot}>
            <strong>Partner Placement</strong>
            <span>{placement.toUpperCase()} ad slot</span>
          </div>
        )}
        {mode === "placeholder" && (
          <div className="ad-placeholder">
            <strong>{placement.toUpperCase()} Placement</strong>
            <span>Configure AdSense or your ad network to activate live ads.</span>
          </div>
        )}
      </div>
    </section>
  );
}
