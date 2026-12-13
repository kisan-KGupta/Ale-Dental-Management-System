import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/ui/public-sections";
import { mobileRelease } from "@/data/mobile-release";

export const metadata: Metadata = {
  title: "Download the Ale Dental Android app",
  description: "Access your patient card, appointments and clinic records with the Ale Dental Android app.",
};

export default function DownloadPage() {
  return <>
    <PageIntro eyebrow="ALE DENTAL FOR ANDROID" title="Your clinic, on your phone.">
      Scan your patient card to sign in, request an appointment and view your clinic records.
    </PageIntro>
    <article className="container prose section-after-intro">
      {mobileRelease.apkUrl ? <>
        <p><a className="button" href={mobileRelease.apkUrl}>Download Android APK</a></p>
        <p>Version {mobileRelease.version}</p>
        <h2>Install the app</h2>
        <ol>
          <li>Download and open the APK on your Android phone.</li>
          <li>If Android asks, allow your browser to install this app.</li>
          <li>Open Ale Dental and sign in with your patient card and the code sent to your registered phone. Staff use their clinic email and password.</li>
        </ol>
        {mobileRelease.sha256 && <details><summary>Verify the download</summary>
          <p>SHA-256</p><code style={{ overflowWrap: "anywhere" }}>{mobileRelease.sha256}</code>
        </details>}
      </> : <p role="status">The Android app is being prepared for download. You can request an appointment on the website while the release is being checked.</p>}
      <p><Link href="/book">Request an appointment</Link></p>
    </article>
  </>;
}
