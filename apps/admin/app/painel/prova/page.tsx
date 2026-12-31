import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { cookieNames, handle } from "../../../src/server";
import { Proof } from "./proof";
import { AccessDenied } from "../../panel";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const jar = await cookies(),
    names = cookieNames();
  const cookie = jar.get(names.auth)?.value,
    device = jar.get(names.device)?.value;
  if (!cookie || !device) redirect("/");
  const selection = z
    .strictObject({ id: z.uuid().optional() })
    .safeParse(await searchParams);
  if (!selection.success) return <AccessDenied back />;
  const { body } = await handle(
    { action: "proof", resource: selection.data.id },
    await headers(),
    cookie,
    device,
  );
  if (body.step === "expired") redirect("/?status=expired");
  if (body.step === "unavailable")
    return (
      <p role="alert">Serviço temporariamente indisponível. Tente novamente.</p>
    );
  if (body.step !== "panel" || !body.resources?.length)
    return <AccessDenied back />;
  return (
    <Proof
      records={body.resources}
      remaining={body.remaining ?? 0}
      revision={body.revision}
    />
  );
}
