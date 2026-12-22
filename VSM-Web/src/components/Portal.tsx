import React, { useState, useEffect, useRef } from "react";
import { regions, cityKey, allCities } from "../domain/catalog";
import { legalLinks } from "../legal";

import { Feather } from "@expo/vector-icons";
export type Target = "Home" | "Map" | "Services" | "Profile" | "Advertise";
export const links = [
  ["Home", "Início", "home"],
  ["Map", "Mapa", "map"],
  ["Services", "Serviços", "grid"],
  ["Profile", "Perfil", "user"],
] as const;
export function Logo() {
  return (
    <img className="marca" src="/fotos-v1/marca.webp" alt="Vale, Serra e Mar" />
  );
}
const pictures = [
  "/fotos-v1/litoral.webp",
  "/fotos-v1/serra.webp",
  "/fotos-v1/vale.webp",
];
const cards = [regions[2], regions[1], regions[0]];
function Glyph({
  name,
  size = 19,
}: {
  name: React.ComponentProps<typeof Feather>["name"];
  size?: number;
}) {
  return <Feather name={name} size={size} color="currentColor" />;
}
export function Portal({
  choose,
  back,
  first = false,
  requestedCity = "",
}: {
  choose: (city: string, target: Target) => Promise<void> | void;
  back?: () => void;
  first?: boolean;
  requestedCity?: string;
}) {
  const [query, setQuery] = useState(""),
    [slide, setSlide] = useState(0),
    [region, setRegion] = useState(""),
    [city, setCity] = useState(""),
    [target, setTarget] = useState<Target>("Home"),
    [error, setError] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (first && requestedCity) {
      setCity(requestedCity);
      modal.current?.showModal();
    }
  }, [first, requestedCity]);
  const matches = allCities.filter(
    (c) =>
      (!region || regions.find((r) => r.name === region)?.cities.includes(c)) &&
      cityKey(c).includes(cityKey(query)),
  );
  function open(r = "", t: Target = "Home") {
    setRegion(r);
    setTarget(t);
    setCity("");
    setError("");
    modal.current?.showModal();
  }
  function pick(c: string) {
    if (first) setCity(c);
    else void choose(c, target);
  }
  const change = (i: number) => setSlide((i + 3) % 3);
  return (
    <main className="portal">
      <header>
        <div className="bound bar">
          <Logo />
          {back ? (
            <button onClick={back}>
              <Glyph name="arrow-left" /> Voltar
            </button>
          ) : (
            <>
              <nav>
                {links.map(([k, l, i]) => (
                  <button
                    key={k}
                    className={k === "Home" ? "on" : ""}
                    onClick={() => {
                      setQuery("");
                      if (k === "Home") change(0);
                      else open("", k);
                    }}
                  >
                    <Glyph name={i} />
                    {l}
                  </button>
                ))}
              </nav>
              <button
                className="action"
                onClick={() => {
                  setQuery("");
                  open("", "Advertise");
                }}
              >
                <Glyph name="briefcase" />
                Anunciar
              </button>
            </>
          )}
        </div>
      </header>
      <section
        className="vista"
        style={{
          backgroundImage:
            "linear-gradient(90deg,rgba(2,35,32,.84),rgba(2,35,32,.42) 46%,rgba(2,35,32,.05)),url(" +
            pictures[slide] +
            ")",
        }}
      >
        <div className="bound">
          <div className="kicker">
            <Glyph name="compass" size={18} /> GUIA REGIONAL
          </div>
          <h1>Qual é o seu destino?</h1>
          <p>
            Encontre lugares, eventos e serviços no Vale, na Serra e no Litoral.
          </p>
          <form
            action="/busca"
            method="get"
            onSubmit={(e) => {
              e.preventDefault();
              open();
            }}
          >
            <Glyph name="map-pin" size={22} />
            <input
              type="search"
              name="q"
              aria-label="Buscar cidade"
              placeholder="Buscar cidade"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button aria-label="Buscar" className="action">
              <Glyph name="search" />
              <span>Buscar</span>
            </button>
          </form>
          <div className="controls">
            <button
              aria-label="Paisagem anterior"
              onClick={() => change(slide - 1)}
            >
              <Glyph name="chevron-left" />
            </button>
            {pictures.map((p, i) => (
              <button
                key={p}
                className={i === slide ? "dot now" : "dot"}
                onClick={() => change(i)}
                aria-label={regions[i].name}
              />
            ))}
            <button
              aria-label="Próxima paisagem"
              onClick={() => change(slide + 1)}
            >
              <Glyph name="chevron-right" />
            </button>
          </div>
        </div>
      </section>
      <section className="bound explore">
        <div className="line">
          <h2>Explore por região</h2>
          <button
            onClick={() => {
              setQuery("");
              open();
            }}
          >
            Todas as cidades <Glyph name="arrow-right" size={17} />
          </button>
        </div>
        <div className="regions">
          {cards.map((r, i) => {
            const publicLink = first;
            const Item = publicLink ? "a" : "button";
            return (
              <Item
                href={
                  publicLink
                    ? "/regiao/" +
                      [
                        "vale-do-paraiba",
                        "serra-da-mantiqueira",
                        "litoral-norte",
                      ][i]
                    : undefined
                }
                key={r.name}
                style={{
                  backgroundImage:
                    "linear-gradient(0deg,rgba(2,27,25,.86),transparent 73%),url(/fotos-v1/" +
                    ["vale", "serra", "litoral"][i] +
                    "-card.webp)",
                }}
                onClick={() => {
                  setQuery("");
                  if (!publicLink) open(r.name);
                }}
              >
                <span>
                  <b>{r.name}</b>
                  <small>{r.cities.length} cidades</small>
                </span>
                <i>
                  <Glyph name="arrow-up-right" size={21} />
                </i>
              </Item>
            );
          })}
        </div>
      </section>
      <footer className="bound">
        <a href={legalLinks.terms} target="_blank" rel="noreferrer">
          Termos de uso
        </a>
        <a href={legalLinks.privacy} target="_blank" rel="noreferrer">
          Privacidade
        </a>
        <a href="/creditos-fotos.html" target="_blank" rel="noreferrer">
          Créditos das fotos
        </a>
      </footer>
      <dialog
        ref={modal}
        aria-label="Escolha de cidade"
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        <article>
          <button
            aria-label="Fechar"
            className="close"
            onClick={() => modal.current?.close()}
          >
            <Glyph name="x" />
          </button>
          {city ? (
            <>
              <h2>Termos e condições</h2>
              <p>
                Para acessar o guia de {city}, leia os{" "}
                <a href={legalLinks.terms} rel="noreferrer" target="_blank">
                  Termos de Uso
                </a>{" "}
                e a{" "}
                <a href={legalLinks.privacy} rel="noreferrer" target="_blank">
                  Política de Privacidade
                </a>
                .
              </p>
              <button
                className="action"
                onClick={async () => {
                  try {
                    await choose(city, target);
                  } catch {
                    setError(
                      "Permita o armazenamento no navegador e tente novamente.",
                    );
                  }
                }}
              >
                Aceitar e continuar <Glyph name="arrow-right" />
              </button>
              {error && <p role="alert">{error}</p>}
            </>
          ) : (
            <>
              <h2>{region || "Escolha sua cidade"}</h2>
              {target !== "Home" && (
                <p>
                  Selecione a cidade para acessar{" "}
                  {target === "Advertise"
                    ? "a área do anunciante"
                    : links.find((l) => l[0] === target)?.[1]}
                  .
                </p>
              )}
              <input
                type="search"
                placeholder="Buscar cidade"
                aria-label="Filtrar cidades"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {matches.map((c) => (
                <button className="option" key={c} onClick={() => pick(c)}>
                  {c}
                  <Glyph name="chevron-right" />
                </button>
              ))}
              {!matches.length && (
                <p>Nenhuma cidade encontrada. Tente outro nome.</p>
              )}
            </>
          )}
        </article>
      </dialog>
    </main>
  );
}
