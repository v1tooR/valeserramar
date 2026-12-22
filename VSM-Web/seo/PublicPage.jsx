import React from "react";
import { regions } from "../domain/catalog";
import { legalLinks } from "../legal";
import { Feather } from "@expo/vector-icons";
import { Logo } from "./Portal";

const guide = (city, id) =>
  "/#guia/" + encodeURIComponent(city) + (id ? "/" + id : "");
const locationOf = (b) =>
  [b.address, b.number, b.district, b.city].filter(Boolean).join(", ");
function Option({ href, children }) {
  return (
    <a className="option" href={href}>
      {children}
      <Feather name="chevron-right" size={19} />
    </a>
  );
}
const date = (s) =>
  new Date(s).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
function Links({ items }) {
  return (
    <nav>
      {items.map((x) => (
        <Option key={x.path} href={x.path}>
          {x.name}
        </Option>
      ))}
    </nav>
  );
}
function Contact({ v }) {
  const point =
    Number.isFinite(v.latitude) && Number.isFinite(v.longitude)
      ? [v.latitude, v.longitude].join(",")
      : null;
  const tel = v.phone?.replace(/\D/g, "");
  return (
    <>
      {tel && (
        <p>
          <a href={"tel:+" + (tel.length > 11 ? tel : "55" + tel)}>{v.phone}</a>
        </p>
      )}
      {point && (
        <p>
          <a
            href={
              "https://www.google.com/maps/dir/?api=1&destination=" +
              encodeURIComponent(point)
            }
          >
            Como chegar
          </a>{" "}
          · {point}
        </p>
      )}
      {v.instagram && (
        <p>
          <a href={"https://www.instagram.com/" + v.instagram + "/"}>
            @{v.instagram}
          </a>
        </p>
      )}
    </>
  );
}
function Events({ items }) {
  return items.map((x) => (
    <Option key={x.path} href={x.path}>
      {date(x.start)} · {x.title} · {x.venue}
    </Option>
  ));
}
export function PublicPage({ p }) {
  const { name, kind, city, crumbs, b, event: e, line: l } = p;
  const future = p.events?.filter((x) => !x.past && x.path !== p.path),
    past = p.events?.filter((x) => x.past);
  return (
    <main className="portal guide-public" data-kind={kind}>
      <header>
        <div className="bound bar">
          <a href="/">
            <Logo />
          </a>
          <a className="return" href={crumbs.at(-1)?.path || "/"}>
            <Feather name="arrow-left" size={19} /> Voltar
          </a>
        </div>
      </header>
      <section
        className="vista"
        style={{
          backgroundImage:
            "linear-gradient(90deg,rgba(2,35,32,.84),rgba(2,35,32,.42) 46%,rgba(2,35,32,.05)),url(/fotos-v1/" +
            p.land +
            ".webp)",
        }}
      >
        <div className="bound">
          <div className="kicker">
            <Feather name="compass" size={18} /> GUIA REGIONAL
          </div>
          <h1>{name}</h1>
        </div>
      </section>
      <section className="bound explore">
        {crumbs.length > 0 && (
          <nav className="trail" aria-label="Caminho da página">
            {crumbs.map((x) => (
              <React.Fragment key={x.path}>
                <a href={x.path}>{x.name}</a> /{" "}
              </React.Fragment>
            ))}
            <span aria-current="page">{name}</span>
          </nav>
        )}
        {kind === "region" && (
          <>
            <h2>Escolha sua cidade</h2>
            <Links items={p.links} />
          </>
        )}
        {kind === "city" && (
          <>
            <p>{p.summary}</p>
            <h2>Explore {city}</h2>
            <Links items={p.links} />
            <Option href={guide(city)}>Abrir o guia de {city}</Option>
            <h2>Outras cidades da região</h2>
            <Links items={p.near} />
          </>
        )}
        {p.rows && (
          <>
            <ul>
              {p.rows.map((x) => (
                <li key={x.path}>
                  <a href={x.path} className="option">
                    {x.photo && (
                      <img
                        width="84"
                        height="84"
                        loading="lazy"
                        decoding="async"
                        src={x.photo}
                        alt={x.name + " em " + city}
                      />
                    )}
                    <div>
                      <h2>{x.name}</h2>
                      <address>{locationOf(x)}</address>
                    </div>
                    <Feather name="chevron-right" size={19} />
                  </a>
                </li>
              ))}
            </ul>
            {p.other.length > 0 && (
              <>
                <h2>Outras categorias</h2>
                <Links items={p.other} />
              </>
            )}
          </>
        )}
        {b && (
          <article>
            <h2>
              {p.label} em {city}
            </h2>
            {b.photo && (
              <img
                className="localphoto"
                width="600"
                height="360"
                loading="lazy"
                src={b.photo}
                alt={name + " em " + city}
              />
            )}
            {b.description
              .split(/\n+/)
              .filter(Boolean)
              .map((x, i) => (
                <p key={i}>{x}</p>
              ))}
            <address>
              {locationOf(b)} · SP {b.cep}
            </address>
            <Contact v={b} />
            {b.hours.length > 0 && (
              <>
                <h2>Horários</h2>
                <dl>
                  {b.hours.map((h, i) => (
                    <div key={i}>
                      <dt>{h.day}</dt>
                      <dd>{h.open ? h.from + " – " + h.to : "Fechado"}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
            <Option href={guide(city, b.id)}>Abrir {name} no guia</Option>
            {p.similar.length > 1 && (
              <>
                <h2>Na mesma categoria</h2>
                <Links
                  items={p.similar.filter((x) => x.id !== b.id).slice(0, 4)}
                />
              </>
            )}
          </article>
        )}
        {kind === "events" && (
          <>
            {future.length > 0 ? (
              <>
                <h2>Programação</h2>
                <Events items={future} />
              </>
            ) : (
              <p>Não há novas datas confirmadas nesta agenda.</p>
            )}
            {past.length > 0 && (
              <>
                <h2>Arquivo</h2>
                <Events items={past} />
              </>
            )}
          </>
        )}
        {e && (
          <article>
            {e.past && (
              <p>
                <strong>Esta data já passou.</strong>
              </p>
            )}
            <h2>
              {e.category} em {city}
            </h2>
            <p>
              <time dateTime={e.start}>{date(e.start)}</time>
              {e.end && " até " + date(e.end)} · horário de Brasília
            </p>
            <p>
              {e.venue} · {city} {e.address}
            </p>
            <Contact v={e} />
            <p>{e.description}</p>
            {e.free === true && <p>Entrada gratuita</p>}
            {e.image && (
              <img
                width="600"
                height="360"
                className="localphoto"
                loading="lazy"
                src={e.image}
                alt={name + " em " + city}
              />
            )}
            <a href={e.link}>Consultar programação na fonte</a>
            {future.length > 0 && (
              <>
                <h2>Outras datas em {city}</h2>
                <Events items={future.slice(0, 5)} />
              </>
            )}
          </article>
        )}
        {p.lines?.map((x) => (
          <Option key={x.path} href={x.path}>
            {x.name} · {x.direction} · {x.company}
          </Option>
        ))}
        {l && (
          <article>
            <h2>Ônibus em {city}</h2>
            <p>
              {l.company} · {l.direction}
            </p>
            <p>
              De {l.from} para {l.to}
            </p>
            <table>
              <caption>Partidas informadas para a linha {l.number}</caption>
              <thead>
                <tr>
                  <th scope="col">Dias</th>
                  <th scope="col">Horários</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Dias úteis", l.weekdays],
                  ["Sábado", l.saturday],
                  ["Domingo", l.sunday],
                ].map(([d, times], i) => (
                  <tr key={d}>
                    <th scope="row">{d}</th>
                    <td>
                      {times
                        .map((t) =>
                          l.notes?.[i]?.[t]
                            ? t + " (" + l.notes[i][t] + ")"
                            : t,
                        )
                        .join(" · ") || "Sem informação"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {l.holidayTable === "saturday" && (
              <p>Feriados seguem os horários de sábado.</p>
            )}
            {l.stops.length > 0 && <p>Paradas · {l.stops.join(" · ")}</p>}
            <p>
              Atualizado em {l.updated.split("-").reverse().join("/")}.{" "}
              <a href={l.source}>Conferir horários na fonte</a>
            </p>
          </article>
        )}
        {p.points && (
          <>
            <p>
              Base cartográfica de 08/12/2026 ·{" "}
              <a href="https://www.openstreetmap.org/copyright">
                © OpenStreetMap contributors
              </a>
              . Confirme horários e acesso antes de sair.
            </p>
            {p.points.map((x) => (
              <article key={x.id} id={"local-" + x.id}>
                <h2>{x.name}</h2>
                {x.address && <address>{x.address}</address>}
                {x.hours && <p>{x.hours}</p>}
                <Contact v={x} />
                {x.services && <p>{x.services}</p>}
                {x.access && <p>{x.access}</p>}
                {x.official && (
                  <a href="https://cacapava.sp.gov.br/saude/postos-de-saude-esfs">
                    Prefeitura de Caçapava
                  </a>
                )}
              </article>
            ))}
            {p.count > 1 && (
              <nav aria-label="Paginação">
                {Array.from({ length: p.count }, (_, i) => (
                  <a
                    key={i}
                    href={p.prefix + (i ? "/pagina/" + (i + 1) : "")}
                    aria-current={p.n === i + 1 ? "page" : undefined}
                  >
                    {" "}
                    Página {i + 1}{" "}
                  </a>
                ))}
              </nav>
            )}
          </>
        )}
        {kind === "info" &&
          (p.path === "/sobre" ? (
            <>
              <p>
                O Vale, Serra e Mar reúne negócios, serviços públicos, agenda
                cultural e transporte das três regiões do guia.
              </p>
              <Links
                items={regions.map((x) => ({
                  name: x.name,
                  path:
                    "/regiao/" +
                    {
                      "Vale do Paraíba": "vale-do-paraiba",
                      "Litoral Norte": "litoral-norte",
                      "Serra da Mantiqueira": "serra-da-mantiqueira",
                    }[x.name],
                }))}
              />
            </>
          ) : p.path === "/contato" ? (
            <p>
              Para falar com a equipe ou pedir a correção de informações,
              escreva para{" "}
              <a href="mailto:contato@mmkmidia.com.br">
                contato@mmkmidia.com.br
              </a>
              .
            </p>
          ) : (
            <>
              <p>
                {p.path === "/anunciar"
                  ? "Selecione a cidade do negócio para iniciar o cadastro de anunciante. A publicação depende de aprovação."
                  : "Escolha a cidade para indicar um negócio. A equipe analisa a indicação antes da publicação."}
              </p>
              {p.cities.map((c) => (
                <Option
                  key={c}
                  href={
                    guide(c) +
                    (p.path === "/anunciar" ? "/anunciar" : "/indicar")
                  }
                >
                  {c}
                </Option>
              ))}
            </>
          ))}
        {kind === "missing" && <Option href="/">Voltar ao início</Option>}
      </section>
      <footer className="bound">
        {[
          ["/sobre", "Sobre"],
          ["/contato", "Contato"],
          ["/anunciar", "Anunciar"],
          ["/indicar-empresa", "Indicar empresa"],
          ["/termos", "Termos de uso"],
          ["/privacidade", "Privacidade"],
          ["/creditos-fotos.html", "Créditos das fotos"],
        ].map(([href, t]) => (
          <a key={href} href={href}>
            {t}
          </a>
        ))}
      </footer>
    </main>
  );
}
