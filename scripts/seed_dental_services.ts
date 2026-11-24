import { prisma } from "../src/server/db/prisma";

export const DENTAL_SERVICES_CATALOGUE = [
  // Consultation & OPD
  {
    categoryCode: "CAT_OPD",
    categoryName: "Consultation & OPD",
    code: "OPD_CONSULT",
    name: "Dental Consultation & Examination",
    amountNpr: 500,
  },
  {
    categoryCode: "CAT_OPD",
    categoryName: "Consultation & OPD",
    code: "OPD_EMERG",
    name: "Emergency Dental Relief & Sedative Dressing",
    amountNpr: 700,
  },
  {
    categoryCode: "CAT_OPD",
    categoryName: "Consultation & OPD",
    code: "OPD_FOLLOW",
    name: "Follow-up Consultation / Suture Removal",
    amountNpr: 300,
  },

  // Cleaning & Periodontics
  {
    categoryCode: "CAT_PREV",
    categoryName: "Cleaning & Hygiene",
    code: "SCL_FULL",
    name: "Full Mouth Scaling & Ultrasonic Polishing",
    amountNpr: 1500,
  },
  {
    categoryCode: "CAT_PREV",
    categoryName: "Cleaning & Hygiene",
    code: "SCL_DEEP",
    name: "Deep Scaling & Subgingival Curettage (per quadrant)",
    amountNpr: 1200,
  },

  // Restorations / Fillings
  {
    categoryCode: "CAT_REST",
    categoryName: "Restorative Fillings",
    code: "FILL_GIC",
    name: "Glass Ionomer (GIC) Cement Filling",
    amountNpr: 1000,
  },
  {
    categoryCode: "CAT_REST",
    categoryName: "Restorative Fillings",
    code: "FILL_COMP",
    name: "Composite Light-Cure Aesthetic Filling",
    amountNpr: 1500,
  },
  {
    categoryCode: "CAT_REST",
    categoryName: "Restorative Fillings",
    code: "FILL_TEMP",
    name: "Temporary Cavity Dressing",
    amountNpr: 500,
  },

  // Endodontics (Root Canal Treatment - RCT)
  {
    categoryCode: "CAT_ENDO",
    categoryName: "Root Canal Therapy (RCT)",
    code: "RCT_ANT",
    name: "Root Canal Treatment (RCT) - Anterior (Single Canal)",
    amountNpr: 4000,
  },
  {
    categoryCode: "CAT_ENDO",
    categoryName: "Root Canal Therapy (RCT)",
    code: "RCT_PREM",
    name: "Root Canal Treatment (RCT) - Premolar (Bicuspid)",
    amountNpr: 5000,
  },
  {
    categoryCode: "CAT_ENDO",
    categoryName: "Root Canal Therapy (RCT)",
    code: "RCT_MOL",
    name: "Root Canal Treatment (RCT) - Molar (Multi-Canal)",
    amountNpr: 6500,
  },
  {
    categoryCode: "CAT_ENDO",
    categoryName: "Root Canal Therapy (RCT)",
    code: "RCT_RE",
    name: "Re-RCT / Endodontic Retreatment",
    amountNpr: 8000,
  },
  {
    categoryCode: "CAT_ENDO",
    categoryName: "Root Canal Therapy (RCT)",
    code: "POST_CORE",
    name: "Fiber Post & Core Build-Up",
    amountNpr: 2500,
  },
  {
    categoryCode: "CAT_ENDO",
    categoryName: "Root Canal Therapy (RCT)",
    code: "PULPECTOMY",
    name: "Pediatric Pulpectomy / Pulpotomy",
    amountNpr: 2500,
  },

  // Extractions & Oral Surgery
  {
    categoryCode: "CAT_SURG",
    categoryName: "Extractions & Oral Surgery",
    code: "EXT_SIMPLE",
    name: "Routine Permanent Tooth Extraction",
    amountNpr: 1000,
  },
  {
    categoryCode: "CAT_SURG",
    categoryName: "Extractions & Oral Surgery",
    code: "EXT_COMPLEX",
    name: "Complex / Broken Root Piece Extraction",
    amountNpr: 2000,
  },
  {
    categoryCode: "CAT_SURG",
    categoryName: "Extractions & Oral Surgery",
    code: "EXT_SURG",
    name: "Surgical Extraction with Bone Guttering",
    amountNpr: 3500,
  },
  {
    categoryCode: "CAT_SURG",
    categoryName: "Extractions & Oral Surgery",
    code: "EXT_IMPACT",
    name: "Wisdom Tooth Surgical Disimpaction",
    amountNpr: 6500,
  },
  {
    categoryCode: "CAT_SURG",
    categoryName: "Extractions & Oral Surgery",
    code: "OPERCULECTOMY",
    name: "Operculectomy / Pericoronitis Excision",
    amountNpr: 2000,
  },
  {
    categoryCode: "CAT_SURG",
    categoryName: "Extractions & Oral Surgery",
    code: "FRENECTOMY",
    name: "Labial / Lingual Frenectomy",
    amountNpr: 3500,
  },

  // Crowns, Bridges & Prosthetics
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "CRN_PFM",
    name: "PFM (Porcelain Fused to Metal) Ceramic Crown",
    amountNpr: 4500,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "CRN_ZIRC",
    name: "Zirconia CAD/CAM Monolithic Crown",
    amountNpr: 8500,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "CRN_ZIRC_HI",
    name: "Zirconia Multi-Layer Aesthetic High-Translucent Crown",
    amountNpr: 12000,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "CRN_EMAX",
    name: "E-Max Lithium Disilicate All-Ceramic Crown / Veneer",
    amountNpr: 11000,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "CRN_TEMP",
    name: "Temporary Acrylic Chairside Crown",
    amountNpr: 800,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "CRN_RECEMENT",
    name: "Crown / Bridge Recementation",
    amountNpr: 600,
  },

  // Dentures
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "DENT_FULL_SET",
    name: "Complete Acrylic Denture (Upper + Lower Full Set)",
    amountNpr: 25000,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "DENT_SINGLE_ARCH",
    name: "Complete Denture (Single Arch - Upper or Lower)",
    amountNpr: 13000,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "DENT_RPD_FIRST",
    name: "Removable Partial Denture (First Tooth)",
    amountNpr: 1500,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "DENT_RPD_ADD",
    name: "RPD Each Additional Tooth",
    amountNpr: 600,
  },
  {
    categoryCode: "CAT_PROS",
    categoryName: "Crowns, Bridges & Prosthetics",
    code: "DENT_FLEX",
    name: "BPS / Valplast Flexible Partial Denture",
    amountNpr: 18000,
  },

  // Orthodontics
  {
    categoryCode: "CAT_ORTHO",
    categoryName: "Orthodontics & Aligners",
    code: "ORTHO_METAL",
    name: "Metal Braces Comprehensive Course (Upper & Lower)",
    amountNpr: 45000,
  },
  {
    categoryCode: "CAT_ORTHO",
    categoryName: "Orthodontics & Aligners",
    code: "ORTHO_CERAMIC",
    name: "Ceramic Tooth-Colored Aesthetic Braces",
    amountNpr: 60000,
  },
  {
    categoryCode: "CAT_ORTHO",
    categoryName: "Orthodontics & Aligners",
    code: "ORTHO_RETAIN",
    name: "Orthodontic Retainers (Hawley / Essix per arch)",
    amountNpr: 2500,
  },
  {
    categoryCode: "CAT_ORTHO",
    categoryName: "Orthodontics & Aligners",
    code: "CLEAR_ALIGNERS",
    name: "Invisible Clear Aligners (Step Consultation & Set)",
    amountNpr: 80000,
  },

  // Radiography & Imaging
  {
    categoryCode: "CAT_RADIO",
    categoryName: "Dental Radiography & X-Ray",
    code: "XRAY_IOPA",
    name: "IOPA / RVG Digital Dental X-Ray (Single Tooth)",
    amountNpr: 350,
  },
  {
    categoryCode: "CAT_RADIO",
    categoryName: "Dental Radiography & X-Ray",
    code: "XRAY_OPG",
    name: "Full Mouth Dental OPG Panoramic Radiograph",
    amountNpr: 1200,
  },

  // Aesthetics & Whitening
  {
    categoryCode: "CAT_AESTH",
    categoryName: "Aesthetic Dentistry",
    code: "BLEACH_OFFICE",
    name: "In-Office Professional Teeth Whitening (Single Session)",
    amountNpr: 10000,
  },
  {
    categoryCode: "CAT_AESTH",
    categoryName: "Aesthetic Dentistry",
    code: "BLEACH_HOME",
    name: "Home Bleaching Kit with Custom Trays",
    amountNpr: 6000,
  },
];

async function seedDentalServices() {
  console.log("Seeding comprehensive Nepali dental services catalogue...");

  const branches = await prisma.branch.findMany({ select: { id: true, name: true, code: true } });
  console.log(`Found ${branches.length} branches.`);

  // 1. Upsert Categories & Services
  for (const item of DENTAL_SERVICES_CATALOGUE) {
    const category = await prisma.serviceCategory.upsert({
      where: { code: item.categoryCode },
      update: { name: item.categoryName },
      create: { code: item.categoryCode, name: item.categoryName },
    });

    const service = await prisma.service.upsert({
      where: { code: item.code },
      update: { name: item.name, categoryId: category.id, active: true },
      create: { code: item.code, name: item.name, categoryId: category.id, active: true },
    });

    // 2. Upsert Branch Prices for ALL active branches
    const amountPaisa = BigInt(item.amountNpr * 100);
    for (const branch of branches) {
      await prisma.branchPrice.upsert({
        where: {
          branchId_serviceId: { branchId: branch.id, serviceId: service.id },
        },
        update: { amountPaisa },
        create: { branchId: branch.id, serviceId: service.id, amountPaisa },
      });
    }
  }

  console.log(`Successfully seeded ${DENTAL_SERVICES_CATALOGUE.length} services across all ${branches.length} branches!`);
}

seedDentalServices()
  .catch((err) => {
    console.error("Failed to seed dental services:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
