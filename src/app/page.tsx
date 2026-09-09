import { loadActiveCatalogue } from "@/lib/persistence/catalogue-repository";
import { HomeClient } from "@/features/home";

export const dynamic = "force-dynamic";

export default async function Home() {
  const catalogueResult = await loadActiveCatalogue();

  return (
    <HomeClient
      initialProducts={catalogueResult.success ? catalogueResult.products : []}
      isDegraded={!catalogueResult.success}
      errorMessage={!catalogueResult.success ? catalogueResult.error : undefined}
    />
  );
}
