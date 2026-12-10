import "server-only";

import { getSiteUrl } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { getWalletSettings } from "../settings";
import type { PassKitContext, PassKitStore } from "./web-service";

/**
 * The Apple web service's database calls. iPhones are not logged in, so they
 * use the public key; each database function checks the card's secret token
 * (or the device's own id) itself.
 */
function passKitStore(): PassKitStore {
  const db = createPublicClient();
  const fail = (what: string, message: string) => new Error(`Apple web service: ${what} failed: ${message}`);
  return {
    async register(serial, token, deviceId, pushToken) {
      const { data, error } = await db.rpc("apple_register_device", {
        p_serial: serial,
        p_token: token,
        p_device_id: deviceId,
        p_push_token: pushToken,
      });
      if (error) throw fail("register", error.message);
      return data;
    },
    async unregister(serial, token, deviceId) {
      const { data, error } = await db.rpc("apple_unregister_device", {
        p_serial: serial,
        p_token: token,
        p_device_id: deviceId,
      });
      if (error) throw fail("unregister", error.message);
      return data;
    },
    async updatedSerials(deviceId, since) {
      const { data, error } = await db.rpc("apple_updated_serials", { p_device_id: deviceId, p_since: since });
      if (error) throw fail("list", error.message);
      return data;
    },
    async card(serial, token) {
      const { data, error } = await db.rpc("get_my_card", { p_serial: serial, p_token: token });
      if (error) throw fail("card", error.message);
      return data[0] ?? null;
    },
  };
}

export function passKitContext(): PassKitContext {
  return { settings: getWalletSettings().apple, siteUrl: getSiteUrl(), store: passKitStore() };
}

/** Runs a web service call; a server problem becomes a plain 500 for the iPhone. */
export async function answerPassKit(handler: (context: PassKitContext) => Promise<Response>): Promise<Response> {
  try {
    return await handler(passKitContext());
  } catch (error) {
    console.error(error);
    return new Response(null, { status: 500 });
  }
}
