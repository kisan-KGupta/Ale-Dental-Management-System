"use client";
import Image from "next/image";
export function PatientQr({ image, scanPath }: { image: string; scanPath: string }) {
  return <section className="patient-qr-card" aria-label="Patient QR">
    <h2>Patient QR</h2><Image src={image} alt="Patient lookup QR code; staff login required" width={240} height={240} unoptimized />
    <p>Scan with your device camera. Staff login and branch permission are required.</p>
    <div className="no-print"><a href={scanPath}>Open secure patient lookup</a> · <a href={image} download="ale-patient-qr.svg">Download QR</a> · <button type="button" onClick={() => window.print()}>Print patient QR</button></div>
  </section>;
}
