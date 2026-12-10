import { logMessages } from "@/lib/wallet/apple/web-service";

/** Error messages iPhones send about our cards. */
export async function POST(request: Request) {
  return logMessages(request);
}
