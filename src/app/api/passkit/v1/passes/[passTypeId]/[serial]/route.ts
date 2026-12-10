import { answerPassKit } from "@/lib/wallet/apple/passkit-store";
import { latestPass } from "@/lib/wallet/apple/web-service";

/** The newest version of one card (after a push, or when the customer pulls to refresh). */
export async function GET(request: Request, context: RouteContext<"/api/passkit/v1/passes/[passTypeId]/[serial]">) {
  const params = await context.params;
  return answerPassKit((passKit) => latestPass(passKit, params, request));
}
