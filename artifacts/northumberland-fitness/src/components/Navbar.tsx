import React, { useState, useEffect } from "react";
import { Menu, X, UserRound } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { FREE_CLASS_BANNER_UNTIL, HOLIDAY_HOURS, MEMBER_ACCOUNTS_ENABLED, SHOW_PROGRAMS } from "@/lib/site-mode";
import { HOLIDAY_RANGE_SHORT, IS_CHRISTMAS, SHOW_HOLIDAY_HOURS } from "@/lib/holiday";
import { SOCIAL_LINKS } from "@/lib/social";
import logoSrc from "@assets/northumberland_logo.png";


// Checked when the page loads, so the banner is gone for anyone visiting after the free day.
const SHOW_FREE_CLASS_BANNER = Boolean(FREE_CLASS_BANNER_UNTIL) && Date.now() < Date.parse(FREE_CLASS_BANNER_UNTIL);

const NAV_LINKS = [
  { label: "Home", id: "home" },
  { label: "About Us", id: "about" },
  { label: "Mission & Vision", id: "mission" },
  ...(SHOW_PROGRAMS ? [{ label: "Programs", id: "programs" }] : []),
  { label: "Classes", id: "timetable" },
  { label: "Club Hours", id: "hours" },
  { label: "Memberships", id: "pricing" },
  { label: "Contact", id: "contact" },
  ...(MEMBER_ACCOUNTS_ENABLED ? [{ label: "Register", id: "register" }] : []),
];

export default function Navbar() {
  const { user } = useAuth();
  const [location, navigate] = useLocation();
  const [activeSection, setActiveSection] = useState("home");
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: "-20% 0px -79% 0px" }
    );

    NAV_LINKS.forEach((link) => {
      const el = document.getElementById(link.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleNavClick = (id: string) => {
    setIsMobileMenuOpen(false);
    if (id === "register") {
      navigate("/register");
      return;
    }
    if (location !== "/") {
      navigate("/");
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 150);
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <nav
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        isScrolled ? "bg-white shadow-lg" : "bg-white/95 backdrop-blur-sm"
      )}
    >
      {/* Free Class Day banner: scrolls to the class sign-up form. */}
      {SHOW_FREE_CLASS_BANNER && (
        <a
          href="/#timetable"
          onClick={(event) => {
            event.preventDefault();
            handleNavClick("timetable");
          }}
          className="free-class-banner"
          data-testid="free-class-banner"
        >
          <span className="relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span className="free-class-banner-title">Free Class Day</span>
            <span className="free-class-banner-date">Wednesday, December 16 · 6 PM</span>
          </span>
          <span className="free-class-banner-sub relative z-10 block">
            Our first class is free for everyone — tap here to reserve your spot!
          </span>
        </a>
      )}
      {/* Christmas banner with the holiday hours: scrolls to Club Hours. */}
      {IS_CHRISTMAS && SHOW_HOLIDAY_HOURS && !SHOW_FREE_CLASS_BANNER && (
        <a
          href="/#hours"
          onClick={(event) => {
            event.preventDefault();
            handleNavClick("hours");
          }}
          className="free-class-banner holiday-banner"
          data-testid="holiday-banner"
        >
          <span className="relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span className="free-class-banner-title">Happy Holidays</span>
            <span className="free-class-banner-date">
              Holiday Hours {HOLIDAY_HOURS.hours.replace(/:00/g, "")} Daily
            </span>
          </span>
          <span className="free-class-banner-sub relative z-10 block">
            {HOLIDAY_RANGE_SHORT} · Classes are free for everyone, members or not
          </span>
        </a>
      )}
      <div className="container mx-auto px-4 md:px-6 py-2 flex items-center justify-between">
        <div
          className="cursor-pointer shrink-0"
          onClick={() => handleNavClick("home")}
          data-testid="nav-logo"
        >
          <img
            src={logoSrc}
            alt="Northumberland Fitness logo"
            style={{ width: '120px', height: 'auto' }}
          />
        </div>

        {/* Desktop Nav */}
        <div className="hidden lg:flex items-center space-x-8">
          {NAV_LINKS.map((link) => (
            <button
              key={link.id}
              onClick={() => handleNavClick(link.id)}
              className={cn(
                "text-sm font-semibold uppercase tracking-wider transition-colors duration-200",
                activeSection === link.id
                  ? "text-primary"
                  : "text-secondary hover:text-primary"
              )}
              data-testid={`nav-link-${link.id}`}
            >
              {link.label}
            </button>
          ))}
          <div className="flex items-center gap-3 pl-2 border-l border-border">
            {SOCIAL_LINKS.map((social) => (
              <a
                key={social.name}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Northumberland Fitness on ${social.name}`}
                className="text-secondary hover:text-primary transition-colors duration-200"
                data-testid={`nav-social-${social.name.toLowerCase()}`}
              >
                <social.icon size={18} />
              </a>
            ))}
          </div>
          {MEMBER_ACCOUNTS_ENABLED && (
            <Link
              href={user ? "/account" : "/login"}
              className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-secondary hover:text-primary transition-colors duration-200"
              data-testid="nav-link-account"
            >
              <UserRound size={18} />
              {user ? user.firstName : "Login"}
            </Link>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          className="lg:hidden text-secondary hover:text-primary transition-colors"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          data-testid="nav-mobile-toggle"
        >
          {isMobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
        </button>
      </div>

      {IS_CHRISTMAS && <div className="candy-stripe" />}

      {/* Mobile Nav */}
      {isMobileMenuOpen && (
        <div className="lg:hidden absolute top-full left-0 right-0 bg-white shadow-xl border-t border-border">
          <div className="flex flex-col py-4 px-6 space-y-4">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                onClick={() => handleNavClick(link.id)}
                className={cn(
                  "text-left text-base font-semibold uppercase tracking-wider transition-colors py-2 border-b border-border last:border-0",
                  activeSection === link.id
                    ? "text-primary"
                    : "text-secondary hover:text-primary"
                )}
                data-testid={`nav-mobile-link-${link.id}`}
              >
                {link.label}
              </button>
            ))}
            {MEMBER_ACCOUNTS_ENABLED && (
              <Link
                href={user ? "/account" : "/login"}
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-2 text-left text-base font-semibold uppercase tracking-wider text-secondary hover:text-primary transition-colors py-2"
                data-testid="nav-mobile-link-account"
              >
                <UserRound size={18} />
                {user ? user.firstName : "Login"}
              </Link>
            )}
            <div className="flex items-center gap-5 pt-2">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-secondary hover:text-primary transition-colors"
                >
                  <social.icon size={20} />
                  {social.name}
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
