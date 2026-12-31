import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cookieNames, handle } from "../../src/server";
import { Panel } from "../panel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export default async function Page() {
  const jar = await cookies(),
    names = cookieNames(),
    cookie = jar.get(names.auth)?.value,
    device = jar.get(names.device)?.value;
  if (!cookie || !device) redirect("/");
  const { body } = await handle(
    { action: "check" },
    await headers(),
    cookie,
    device,
  );
  if (body.step === "denied") return <p role="alert">Acesso negado.</p>;
  if (body.step !== "panel")
    redirect(
      body.step === "unavailable" ? "/?status=unavailable" : "/?status=expired",
    );
  return <Panel session={body} />;
}
