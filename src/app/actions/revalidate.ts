"use server";

import { revalidatePath } from "next/cache";

/**
 * Immediately clears the cached public homepage after an admin update
 * to members, groups, hierarchy, or church settings.
 */
export async function revalidatePublicHomepage() {
  revalidatePath("/");
}
