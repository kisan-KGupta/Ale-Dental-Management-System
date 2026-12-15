import manifest from "@/lib/android-release.json";

export const mobileRelease = {
  ...manifest,
  apkUrl: `/ale-dental-${manifest.version}.apk`,
};
