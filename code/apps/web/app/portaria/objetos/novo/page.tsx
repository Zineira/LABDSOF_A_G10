import { getCategories, getDropOffPoints } from "@/lib/api";
import { FoundItemForm } from "./found-item-form";

export const metadata = { title: "Registar objeto encontrado" };

export const dynamic = "force-dynamic";

// US-08.1: o vigilante regista um objeto que lhe entregaram.
export default async function NewFoundItemPage() {
  const [categories, dropOffPoints] = await Promise.all([
    getCategories(),
    getDropOffPoints(),
  ]);

  return (
    <main className="page page-width">
      <h1 className="page-title">Registar objeto encontrado</h1>
      {categories === null ? (
        <p>Só os vigilantes da portaria podem registar objetos encontrados.</p>
      ) : (
        <FoundItemForm categories={categories} dropOffPoints={dropOffPoints} />
      )}
    </main>
  );
}
