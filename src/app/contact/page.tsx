import type { Metadata } from "next";
import { PolicyLayout } from "@/components/legal/policy-layout";
import { ContactExperience } from "@/components/legal/contact-experience";

export const metadata: Metadata = {
  title: "Contact Us — NAIROBI YETU | 047 Studio Desk",
  description:
    "Reach the Nairobi Yetu studio team for order dispatch, sizing advice, international DHL shipping, returns, and press inquiries.",
};

const SECTIONS = [
  { id: "studio-form", number: "01", title: "Send a Message" },
  { id: "studio-hours", number: "02", title: "Studio Hours (EAT)" },
  { id: "direct-channels", number: "03", title: "Direct Channels" },
  { id: "self-service", number: "04", title: "Fast Answers" },
];

export default function ContactPage() {
  return (
    <PolicyLayout
      eyebrow="Client Care · 047 Nairobi"
      title="Contact Us"
      subtitle="Questions on fit, same-day Nairobi rider dispatch, DHL Express worldwide shipping, or editorial pulls? Our studio team responds directly from Nairobi."
      lastUpdated="December 2026"
      currentPath="/contact"
      sections={SECTIONS}
    >
      <ContactExperience />
    </PolicyLayout>
  );
}