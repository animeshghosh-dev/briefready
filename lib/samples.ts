export interface SampleRequest {
  id: string;
  label: string;
  channel: string;
  text: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "vague-short",
    label: "Very Vague DM",
    channel: "WhatsApp",
    text: "Hey, can you build a modern website for my bakery quickly? Nothing too complicated, just clean and mobile-friendly. Let me know cost.",
  },
  {
    id: "mixed-email",
    label: "Mixed Email Inquiry",
    channel: "Email",
    text: "Hi Animesh, we need a 4-page marketing website for our dental clinic (Home, Services, Doctors, Contact) with an appointment request form that sends leads to our clinic email. We already have our logo and doctor photos ready, but we still need help writing the page text. Ideally we want to launch before 20th January. Keep the design simple and modern. Let us know what you need from us to start.",
  },
  {
    id: "startup-mvp",
    label: "Startup MVP Chat",
    channel: "Slack / DM",
    text: "Looking for someone to build an app like Airbnb for local photography studios ASAP. Needs login, studio search, booking, and online payments. Budget is flexible if it's fast and clean. Want an MVP first.",
  },
  {
    id: "ultra-short",
    label: "Ultra-Short Request",
    channel: "Chat",
    text: "Build a modern website quickly.",
  },
];
