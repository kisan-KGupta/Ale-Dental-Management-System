import type {
  BranchId,
  ServiceId,
  TimePreference,
} from "@/data/contracts/public";

// Draft catalogue and illustrative locations. Clinic approval is required before publishing.
export const services: {
  id: ServiceId;
  name: string;
  category: string;
  description: string;
  detail: string;
  icon: "tooth" | "sparkles" | "smile" | "shield" | "heart" | "sun";
}[] = [
  {
    id: "general",
    name: "General dentistry",
    category: "EVERYDAY CARE",
    description: "Start with a conversation about your oral health.",
    detail:
      "Choose a consultation to discuss a concern, ask questions, or plan your next steps with a dentist.",
    icon: "tooth",
  },
  {
    id: "cleaning",
    name: "Cleaning & prevention",
    category: "KEEP YOUR SMILE",
    description: "Make room for regular care in your routine.",
    detail:
      "Request a visit to discuss professional cleaning and an oral-care routine suited to your needs.",
    icon: "sparkles",
  },
  {
    id: "orthodontics",
    name: "Braces & alignment",
    category: "PLAN YOUR SMILE",
    description: "Explore the possibilities for your smile.",
    detail:
      "A consultation is the first step in discussing alignment options. Suitability and a treatment plan are determined by the dentist.",
    icon: "smile",
  },
  {
    id: "restorative",
    name: "Restorative dentistry",
    category: "CARE THAT CONTINUES",
    description: "Talk through ways to restore your teeth.",
    detail:
      "Discuss a damaged or missing tooth and the options that may be appropriate after a clinical assessment.",
    icon: "shield",
  },
  {
    id: "root-canal",
    name: "Root canal consultation",
    category: "UNDERSTAND YOUR OPTIONS",
    description: "Get a clearer picture of the care you need.",
    detail:
      "Book a consultation to discuss an existing treatment recommendation or concern with a dentist. The request itself is not a diagnosis.",
    icon: "heart",
  },
  {
    id: "children",
    name: "Children’s dentistry",
    category: "LITTLE SMILES",
    description: "A thoughtful first step for little smiles.",
    detail:
      "A parent or guardian can request a visit for their child and discuss any questions with the clinic team.",
    icon: "sun",
  },
];

export const branches: {
  id: BranchId;
  name: string;
  district: string;
  number: string;
}[] = [
  { id: "butwal", name: "Butwal", district: "Rupandehi", number: "01" },
  { id: "tansen", name: "Tansen", district: "Palpa", number: "02" },
];

export const timePreferences: { id: TimePreference; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "flexible", label: "I’m flexible" },
];

export const faqs = [
  {
    question: "How do I request an appointment?",
    answer:
      "Choose a branch, the reason for your visit, and a preferred date. In the finished service, the clinic team will contact you to confirm availability. This preview demonstrates the steps without sending a request.",
  },
  {
    question: "Does a request confirm my appointment?",
    answer:
      "No. Your preferred date and time need to be confirmed by the clinic. The confirmation screen in this preview is a demo receipt only.",
  },
  {
    question: "What if I’m not sure which service to choose?",
    answer:
      "Choose General dentistry. You can discuss your concern with the clinic team before deciding on any treatment.",
  },
  {
    question: "Can I visit a different branch?",
    answer:
      "The planned system uses one patient ID across branches. Tell the team if you have visited before so they can verify your identity and help you continue your care.",
  },
];
