(() => {
  const id = document.querySelector('meta[name="vsm-ga4"]')?.content;
  if (!/^G-[A-Z0-9]{5,20}$/.test(id || "")) return;
  const key = "vsm:analytics:1";
  let value;
  try {
    value = localStorage.getItem(key);
  } catch {
    return;
  }
  function start() {
    if (value !== "sim") return;
    window.dataLayer = window.dataLayer || [];
    function tag() {
      window.dataLayer.push(arguments);
    }
    tag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_personalization: "denied",
      ad_user_data: "denied",
    });
    tag("js", new Date());
    const page_location = location.origin + location.pathname;
    tag("config", id, {
      page_location,
      page_referrer: "",
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      send_page_view: false,
    });
    const script = document.createElement("script");
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    script.referrerPolicy = "no-referrer";
    script.async = true;
    document.head.append(script);
    const send = (e) => {
      if (value === "sim") tag("event", e, { page_location });
    };
    send("page_view");
    document.addEventListener(
      "submit",
      (e) => {
        if (e.target.querySelector("input[type=search]")) send("busca_interna");
      },
      true,
    );
    document.addEventListener(
      "click",
      (e) => {
        const el = e.target.closest('a,button,[role="button"]');
        if (!el) return;
        const h = el.getAttribute("href") || "",
          t = (el.getAttribute("aria-label") || el.innerText || "")
            .trim()
            .toLowerCase();
        if (h.startsWith("tel:") || t === "ligar") send("clique_ligar");
        else if (/wa\.me|whatsapp/.test(h) || t.includes("whatsapp"))
          send("clique_whatsapp");
        else if (h.includes("maps/dir") || t.includes("como chegar"))
          send("como_chegar");
        else if (
          h === "/indicar-empresa" ||
          t.includes("indicar empresa") ||
          t.includes("indicar uma empresa")
        )
          send("indicar_empresa");
        else if (h === "/anunciar" || t.includes("anunciar")) send("anunciar");
        else if (
          el.matches(".option") &&
          el.closest('dialog,.guide-public[data-kind="region"]')
        )
          send("filtro_cidade");
      },
      true,
    );
  }
  function options() {
    if (document.getElementById("medicao-vsm")) return;
    const d = document.createElement("dialog");
    d.id = "medicao-vsm";
    d.setAttribute("aria-label", "Preferências de privacidade");
    d.style.cssText =
      "position:fixed;bottom:18px;margin:auto auto 0;max-width:min(455px,90vw);padding:22px;border:none;border-radius:21px;color:#073c34;font:16px/1.5 Arial;box-shadow:0 8px 40px #001d1e44;z-index:99999";
    d.innerHTML =
      '<b>Medição de audiência</b><p>Podemos usar o Google Analytics para medir visitas e cliques com cookies? A escolha é opcional e pode ser alterada em Preferências. <a href="/privacidade" target="_blank" rel="noopener">Privacidade</a></p>';
    for (const [label, next] of [
      ["Recusar", "nao"],
      ["Aceitar", "sim"],
    ]) {
      const btn = document.createElement("button");
      btn.textContent = label;
      btn.style.cssText =
        "border:0;border-radius:24px;background:#075448;color:white;padding:12px 20px;margin:4px;cursor:pointer";
      btn.onclick = () => {
        const prev = value;
        try {
          localStorage.setItem(key, next);
        } catch {
          return;
        }
        value = next;
        d.remove();
        if (next === "nao") {
          window["ga-disable-" + id] = true;
          for (const name of document.cookie
            .split(";")
            .map((s) => s.trim().split("=")[0])
            .filter((s) => /^_ga($|_)/.test(s)))
            for (const domain of [
              "",
              "; Domain=" + location.hostname,
              "; Domain=valeserraemar.com.br",
            ])
              document.cookie = name + "=; Max-Age=0; Path=/" + domain;
          if (prev === "sim") location.reload();
        } else if (prev !== "sim") {
          window["ga-disable-" + id] = false;
          start();
        }
      };
      d.append(btn);
    }
    document.body.append(d);
    d.show();
  }
  const prefs = document.createElement("button");
  prefs.textContent = "Preferências";
  prefs.style.cssText =
    "position:fixed;bottom:4px;right:4px;z-index:99998;color:#075448;background:white;border:1px solid #075448;border-radius:20px;padding:6px;font:12px Arial";
  prefs.onclick = options;
  document.body.append(prefs);
  if (value) start();
  else options();
})();
