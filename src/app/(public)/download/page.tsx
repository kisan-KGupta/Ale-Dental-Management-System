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
      Use your existing patient card to sign in, request an appointment and view your clinic records.
    </PageIntro>
    <article className="container prose section-after-intro">
      {mobileRelease.apkUrl ? <>
        <p><a className="button" download href={mobileRelease.apkUrl}>Download Android APK</a></p>
        <p>Version {mobileRelease.version}</p>
        <h2>Install the app</h2>
        <ol>
          <li>Download and open the APK on your Android phone.</li>
          <li>If Android asks, allow your browser to install this app.</li>
          <li>At reception, enter or scan your Card ID, tap <strong>Link this phone</strong> and scan the private setup QR shown by staff. Use your own phone.</li>
          <li>After setup, enter your Card ID or scan its barcode to sign in without SMS. If you change or lose your phone, ask reception to disconnect it.</li>
        </ol>
        <p>Mobile No. sign-in requires an SMS code when the clinic has enabled SMS. Staff use their clinic email and password.</p>
        {mobileRelease.sha256 && <details><summary>Verify the download</summary>
          <p>SHA-256</p><code style={{ overflowWrap: "anywhere" }}>{mobileRelease.sha256}</code>
        </details>}
      </> : <p role="status">The Android app is being prepared for download. You can request an appointment on the website while the release is being checked.</p>}
      <p><Link href="/book">Request an appointment</Link></p>
    </article>
  </>;
}
