import Link from "next/link";
import {
  getCategories,
  getDropOffPoints,
  type InventoryFilters,
  listFoundItems,
} from "@/lib/api";
import { STATUS_LABELS } from "@/lib/found-item-status";

export const metadata = { title: "Inventário" };

export const dynamic = "force-dynamic";

const FILTERS = [
  "status",
  "category",
  "dropOffPointId",
  "location",
  "from",
  "to",
  "code",
] as const;

const date = (value: string) =>
  new Date(value).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    dateStyle: "short",
    timeStyle: "short",
  });

// US-26: o vigilante lista e filtra os objetos guardados. Os filtros ficam no URL.
export default async function InventoryPage({
  searchParams,
}: PageProps<"/portaria/objetos">) {
  const params = await searchParams;
  const filters: InventoryFilters = {};
  for (const name of FILTERS) {
    const value = params[name];
    if (typeof value === "string" && value.trim()) filters[name] = value.trim();
  }

  const [items, categories, dropOffPoints] = await Promise.all([
    listFoundItems(filters),
    getCategories(),
    getDropOffPoints(),
  ]);

  if (items === null || categories === null) {
    return (
      <main className="page page-width">
        <h1 className="page-title">Inventário</h1>
        <p>Só os vigilantes da portaria podem ver os objetos encontrados.</p>
      </main>
    );
  }

  const categoryName = (id: string) =>
    categories.find((category) => category.id === id)?.name ?? id;
  const filtered = Object.keys(filters).length > 0;

  return (
    <main className="page page-width">
      <h1 className="page-title">Inventário</h1>

      <form className="panel" aria-labelledby="filters-title" method="get">
        <h2 id="filters-title" className="panel-bar">
          Procurar
        </h2>
        <div className="panel-body inventory-filters">
          <div className="field field-wide">
            <label htmlFor="code">Código de custódia</label>
            <input
              id="code"
              name="code"
              defaultValue={filters.code}
              placeholder="OBJ-…"
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="status">Estado</label>
            <select
              id="status"
              name="status"
              defaultValue={filters.status ?? ""}
            >
              <option value="">Todos</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="category">Categoria</label>
            <select
              id="category"
              name="category"
              defaultValue={filters.category ?? ""}
            >
              <option value="">Todas</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="dropOffPointId">Guardado em</label>
            <select
              id="dropOffPointId"
              name="dropOffPointId"
              defaultValue={filters.dropOffPointId ?? ""}
            >
              <option value="">Todos os locais</option>
              {dropOffPoints.map((point) => (
                <option key={point.id} value={point.id}>
                  {point.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="location">Onde foi encontrado</label>
            <input
              id="location"
              name="location"
              defaultValue={filters.location}
              placeholder="Por exemplo: B201"
            />
          </div>
          <div className="field">
            <label htmlFor="from">Encontrado de</label>
            <input
              id="from"
              name="from"
              type="date"
              defaultValue={filters.from}
            />
          </div>
          <div className="field">
            <label htmlFor="to">Encontrado até</label>
            <input id="to" name="to" type="date" defaultValue={filters.to} />
          </div>
          <div className="inventory-actions">
            <button type="submit" className="button">
              Procurar
            </button>
            {filtered && <Link href="/portaria/objetos">Limpar filtros</Link>}
          </div>
        </div>
      </form>

      {"error" in items ? (
        <p role="alert" className="error inventory-message">
          {items.error}
        </p>
      ) : items.length === 0 ? (
        <p className="muted inventory-message">
          {filtered
            ? "Nenhum objeto com estes filtros."
            : "Ainda não há objetos registados."}
        </p>
      ) : (
        <>
          <p className="muted inventory-message" aria-live="polite">
            {items.length === 1 ? "1 objeto" : `${items.length} objetos`}
            {items.length === 100 && " (os 100 mais recentes; usa os filtros)"}
          </p>
          <div className="table-scroll">
            <table className="inventory">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Objeto</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Encontrado</th>
                  <th scope="col">Guardado em</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link
                        href={`/portaria/objetos/${item.id}`}
                        className="inventory-code"
                      >
                        {item.custodyCode}
                      </Link>
                    </td>
                    <td>
                      <span className="inventory-category">
                        {categoryName(item.category)}
                      </span>
                      {item.description}
                    </td>
                    <td>{STATUS_LABELS[item.status] ?? item.status}</td>
                    <td>
                      {date(item.foundAt)}
                      {item.location && (
                        <span className="inventory-sub">{item.location}</span>
                      )}
                    </td>
                    <td>{item.dropOffPoint.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="actions">
        <Link href="/portaria/objetos/novo" className="button">
          Registar objeto
        </Link>
      </div>
    </main>
  );
}
