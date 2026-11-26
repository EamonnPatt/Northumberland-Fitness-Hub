import { Facebook, Instagram, type LucideIcon } from "lucide-react";

export type SocialLink = { name: string; handle: string; url: string; icon: LucideIcon };

// The gym's social media accounts, linked from the navbar, the "Follow Us" band, the contact section and the footer.
export const SOCIAL_LINKS: SocialLink[] = [
  {
    name: "Instagram",
    handle: "@northumberlandfitnesscobourg",
    url: "https://www.instagram.com/northumberlandfitnesscobourg/",
    icon: Instagram,
  },
  {
    name: "Facebook",
    handle: "Northumberland Fitness",
    url: "https://www.facebook.com/profile.php?id=61589398897193",
    icon: Facebook,
  },
];
