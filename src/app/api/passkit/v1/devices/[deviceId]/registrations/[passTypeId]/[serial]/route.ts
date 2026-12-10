import { answerPassKit } from "@/lib/wallet/apple/passkit-store";
import { registerDevice, unregisterDevice } from "@/lib/wallet/apple/web-service";

type Context = RouteContext<"/api/passkit/v1/devices/[deviceId]/registrations/[passTypeId]/[serial]">;

/** An iPhone added the card and wants its updates. */
export async function POST(request: Request, context: Context) {
  const params = await context.params;
  return answerPassKit((passKit) => registerDevice(passKit, params, request));
}

/** The card was removed from an iPhone. */
export async function DELETE(request: Request, context: Context) {
  const params = await context.params;
  return answerPassKit((passKit) => unregisterDevice(passKit, params, request));
}
