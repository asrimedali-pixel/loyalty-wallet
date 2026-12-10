import { answerPassKit } from "@/lib/wallet/apple/passkit-store";
import { listUpdatedSerials } from "@/lib/wallet/apple/web-service";

/** "Which of my cards changed since last time?" */
export async function GET(
  request: Request,
  context: RouteContext<"/api/passkit/v1/devices/[deviceId]/registrations/[passTypeId]">,
) {
  const params = await context.params;
  return answerPassKit((passKit) => listUpdatedSerials(passKit, params, new URL(request.url)));
}
