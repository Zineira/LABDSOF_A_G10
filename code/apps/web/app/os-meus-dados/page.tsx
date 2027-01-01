import Link from "next/link";
import { getMyData } from "@/lib/api";
import { STATUS_LABEL } from "../lost-items/status";
import { Notice } from "../notice";
import { EraseData } from "./erase-data";

export const metadata = { title: "Os meus dados" };

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** O que o sistema guarda sobre a pessoa: ver, descarregar e apagar (US-04). */
export default async function MyDataPage({
  searchParams,
}: PageProps<"/os-meus-dados">) {
  const [data, { feito }] = await Promise.all([getMyData(), searchParams]);
  const waiting = data.lostReports.filter((report) =>
    data.awaitingHandover.includes(report.id),
  );
  // Só se os dados o confirmarem: um endereço antigo não mostra uma mensagem errada.
  const erased =
    feito === "apagados" &&
    data.lostReports.length === waiting.length &&
    data.notifications.length === 0;
  const nothingLeft =
    data.lostReports.length === waiting.length &&
    data.notifications.length === 0 &&
    data.handedInItems === 0 &&
    data.notificationPreferences.email;

  return (
    <main className="page page-width">
      <h1 className="page-title">Os meus dados</h1>
      {erased && (
        <Notice>
          <p>
            Os teus dados foram apagados.
            {waiting.length > 0 &&
              ` ${plural(waiting.length, "perda fica", "perdas ficam")} até à entrega do objeto.`}
          </p>
        </Notice>
      )}

      <h2 className="section-title">O que guardamos sobre ti</h2>
      <dl className="record">
        <div>
          <dt>Conta</dt>
          <dd>
            {data.account.name}, {data.account.email}
          </dd>
        </div>
        <div>
          <dt>Perdas</dt>
          <dd>
            {data.lostReports.length === 0 ? (
              "Nenhuma"
            ) : (
              <ul className="plain-list">
                {data.lostReports.map((report) => (
                  <li key={report.id}>
                    <Link href={`/lost-items/${report.id}`}>
                      {report.description}
                    </Link>{" "}
                    <span className="muted">
                      ({STATUS_LABEL[report.status].toLowerCase()})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
        <div>
          <dt>Avisos</dt>
          <dd>
            {data.notifications.length === 0 ? (
              "Nenhum"
            ) : (
              <ul className="plain-list">
                {data.notifications.map((notification) => (
                  <li key={notification.id}>
                    <Link href={`/notifications/${notification.id}`}>
                      {notification.subject}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
        <div>
          <dt>Como te avisamos</dt>
          <dd>
            {data.notificationPreferences.email
              ? "Na aplicação e por email"
              : "Só na aplicação"}
          </dd>
        </div>
        <div>
          <dt>Objetos que entregaste</dt>
          <dd>{data.handedInItems}</dd>
        </div>
      </dl>
      <div className="actions">
        {/* Um ficheiro, não uma página: sem o router do Next.js. */}
        <a href="/api/os-meus-dados" download className="button">
          Descarregar em JSON
        </a>
      </div>

      <h2 className="section-title">Apagar</h2>
      <p>
        <strong>Apagamos:</strong> o que escreveste nas perdas, os avisos e a
        tua preferência de avisos. As perdas que ainda procuramos são
        canceladas, e os objetos que entregaste deixam de estar ligados a ti.
      </p>
      <p>
        <strong>Fica, sem ligação a ti:</strong> o estado, as datas e as salas
        das perdas, para as estatísticas.
      </p>
      <p>
        <strong>Não apagamos:</strong> a tua conta e os emails que já recebeste.
        As cópias de segurança desaparecem ao fim de alguns dias.
      </p>
      {waiting.length > 0 && (
        <div className="kept">
          <p>
            Por agora, {plural(waiting.length, "perda fica", "perdas ficam")}: a
            posse já foi aprovada no balcão e o vigilante precisa do registo
            para te entregar o objeto. Depois da entrega, volta aqui para
            apagar.
          </p>
          <ul>
            {waiting.map((report) => (
              <li key={report.id}>{report.description}</li>
            ))}
          </ul>
        </div>
      )}
      {nothingLeft ? (
        <p className="muted">
          {waiting.length > 0
            ? "Por agora, não há mais nada para apagar."
            : "Não há mais nada para apagar."}
        </p>
      ) : (
        <EraseData />
      )}
    </main>
  );
}
