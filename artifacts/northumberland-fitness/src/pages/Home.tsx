import React, { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { HOLIDAY_EXCEPTIONS, HOLIDAY_HOURS, MEMBER_ACCOUNTS_ENABLED, MEMBERSHIP_SALES_URL, SHOW_PROGRAMS, CLASS_PRICES, ZUMBA_SCHEDULE } from "@/lib/site-mode";
import { HOLIDAY_RANGE, IS_CHRISTMAS, REGULAR_HOURS_RETURN, SHOW_HOLIDAY_HOURS } from "@/lib/holiday";

import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import HeroSlider from "@/components/HeroSlider";
import MembershipFaq from "@/components/MembershipFaq";
import ClassSchedule, { WAIVER_URL } from "@/components/ClassSchedule";
import ClassTypes, { type ClassType } from "@/components/ClassTypes";
import ClassCalendar, { formatClassClock, withWeeklyClass, type CalendarClass } from "@/components/ClassCalendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";
import { SOCIAL_LINKS } from "@/lib/social";
import { Dumbbell, Activity, Users, HeartPulse, Clock, MapPin, Phone, Mail, ArrowRight, CalendarDays, Tag, ShieldCheck, FileSignature, Gift, Snowflake } from "lucide-react";

const CONTACT_ENDPOINT = `${import.meta.env.BASE_URL}contact.php`;

const emptyContactForm = { name: "", email: "", message: "" };

const DEFAULT_HOURS = [
  { day: "Monday", hours: "5:00 AM — 10:00 PM" },
  { day: "Tuesday", hours: "5:00 AM — 10:00 PM" },
  { day: "Wednesday", hours: "5:00 AM — 10:00 PM" },
  { day: "Thursday", hours: "5:00 AM — 10:00 PM" },
  { day: "Friday", hours: "5:00 AM — 9:00 PM" },
  { day: "Saturday", hours: "8:00 AM — 9:00 PM" },
  { day: "Sunday", hours: "8:00 AM — 9:00 PM" },
];

const FLIIP_BUY_URL ="https://northumberland.fliipapp.com/user/register/buy_membership/1";

// Charged once a year per member on top of the monthly price.
const ANNUAL_FEE = 45;

type MembershipTier = {
  id: string;
  name: string;
  price: string;
  description: string;
  // Checkout link the button opens; the admin panel edits it. Empty falls back to the general sales link.
  link?: string;
  // FLiiP plan id for tiers with their own checkout page; a link set in the admin panel overrides it.
  fliipId?: string;
  // Billing period shown under the price (default "month").
  period?: "day" | "week" | "month";
  // Set for passes that carry no annual fee.
  noAnnualFee?: boolean;
};

type MembershipGroup = {
  title: string;
  description?: string;
  // Highlighted requirement shown under the description.
  notice?: string;
  hidden?: boolean;
  tiers: MembershipTier[];
};

// Prices are before 13% HST; FLiiP adds tax at checkout.
// Name, price, description and link of the visible plans come from the admin panel (see pricing in
// /api/content); the values here are the fallback if the API is unreachable.
const MEMBERSHIP_GROUPS: MembershipGroup[] = [
  {
    title: "Regular Memberships",
    description: "Monthly, auto-renewing, with a 1-year commitment.",
    tiers: [
      { id: "regular", name: "Individual", price: "60.00", description: "Full access for one member", fliipId: "72022" },
      { id: "group", name: "Group", price: "225.00", description: "Up to 5 people, billed to one person", fliipId: "72023" },
      { id: "sweat-hearts", name: "Couples", price: "110.00", description: "Full access for two — gym and classes", fliipId: "72024" },
    ],
  },
  {
    title: "Provisional Memberships",
    description: "Short-term passes with no annual fee.",
    tiers: [
      { id: "daily-pass", name: "Daily Pass", price: "15.00", description: "Full access for one day", period: "day", noAnnualFee: true },
      { id: "weekly-pass", name: "Weekly Pass", price: "40.00", description: "Full access for one week", period: "week", noAnnualFee: true },
      { id: "monthly-pass", name: "Monthly Pass", price: "80.00", description: "Full access for one month", period: "month", noAnnualFee: true },
    ],
  },
  {
    title: "Student Membership",
    description: "For students aged 10–16.",
    notice: "A parent or guardian must sign a waiver before the student can start training.",
    tiers: [
      { id: "student", name: "Student", price: "35.00", description: "Full access for one student, ages 10–16", fliipId: "72853" },
    ],
  },
  {
    title: "Hometown Heroes",
    // Set to false to show this group on the site again.
    hidden: true,
    description:
      "For firefighters, police officers, nurses and other front-line heroes. Requires approval on site — and the $45 annual fee is waived.",
    tiers: [
      { id: "heroes-premium", name: "Hometown Heroes Premium", price: "45.00", description: "Gym access (no classes)", fliipId: "71031", noAnnualFee: true },
      { id: "heroes-elite", name: "Hometown Heroes Elite", price: "59.95", description: "Full access — gym and classes", fliipId: "71033", noAnnualFee: true },
    ],
  },
];

type PricingOverride = { id: string; name: string; price: string; description: string; link?: string };

function applyPricing(tier: MembershipTier, overrides: PricingOverride[]): MembershipTier {
  const edited = overrides.find((item) => item.id === tier.id);
  if (!edited) return tier;
  return {
    ...tier,
    name: edited.name || tier.name,
    price: edited.price ? edited.price.replace(/^\$/, "") : tier.price,
    description: edited.description,
    link: edited.link,
  };
}

export default function Home() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [contactForm, setContactForm] = useState(emptyContactForm);
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [hours, setHours] = useState(DEFAULT_HOURS);
  const [classes, setClasses] = useState<CalendarClass[]>([]);
  const [classTypes, setClassTypes] = useState<ClassType[]>([]);
  const [pricing, setPricing] = useState<PricingOverride[]>([]);
  const calendarClasses = useMemo(() => withWeeklyClass(classes, ZUMBA_SCHEDULE), [classes]);

  useEffect(() => {
    apiFetch("/api/content")
      .then((data) => {
        if (Array.isArray(data.content?.hours) && data.content.hours.length > 0) {
          setHours(data.content.hours);
        }
        if (Array.isArray(data.content?.classes)) setClasses(data.content.classes);
        if (Array.isArray(data.content?.classTypes)) setClassTypes(data.content.classTypes);
        if (Array.isArray(data.content?.pricing)) setPricing(data.content.pricing);
      })
      .catch(() => {
        // Admin API unreachable — the page still works with default content.
      });
  }, []);

  async function submitForm(
    payload: Record<string, string>,
    onSuccess: () => void,
    setSubmitting: (value: boolean) => void,
  ) {
    setSubmitting(true);
    try {
      const res = await fetch(CONTACT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.message || "Something went wrong. Please try again.");
      }
      toast({ title: "Success", description: data.message });
      onSuccess();
    } catch (err) {
      toast({
        title: "Couldn't send",
        description: err instanceof Error ? err.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitForm(
      { type: "contact", ...contactForm },
      () => setContactForm(emptyContactForm),
      setContactSubmitting,
    );
  }

  const staggerContainer = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariant = {
    hidden: { opacity: 0, y: 30 },
    show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } }
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <Navbar />

      {/* Hero Section */}
      <section id="home" className="w-full">
        <HeroSlider />
      </section>

      {/* About Us */}
      <section id="about" className="py-24 bg-white">
        <div className="container mx-auto px-4 md:px-6">
          <motion.div 
            className="max-w-4xl mx-auto text-center"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <motion.h2 variants={itemVariant} className="text-4xl md:text-5xl font-serif text-secondary mb-6">
              Welcome to Northumberland Fitness
            </motion.h2>
            <motion.div variants={itemVariant} className="section-rule w-24 h-2 bg-primary mx-auto mb-8"></motion.div>
            <motion.p variants={itemVariant} className="text-lg md:text-xl text-muted-foreground leading-relaxed">
              Welcome to Northumberland Fitness, a modern fitness club built for real people, real goals, and real progress. We combine a clean, well-maintained environment with high-quality equipment, a friendly team, and a supportive community that keeps you motivated every step of the way.
            </motion.p>
          </motion.div>

          <motion.div
            className="grid md:grid-cols-3 gap-8 mt-16"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            {[
              {
                icon: Dumbbell,
                title: "Built for your Best",
                body: "Our facility is designed to help you move safely and effectively. From spotless workout areas to regularly maintained machines, we make sure your focus stays on your goals — not the equipment."
              },
              {
                icon: Activity,
                title: "Everything You Need to Succeed",
                body: "Whether you're lifting, running, stretching, or training for performance, our wide range of cardio machines, free weights, resistance equipment, and functional tools supports every style of fitness."
              },
              {
                icon: Users,
                title: "Guidance From Professionals",
                body: "Our friendly, knowledgeable staff are here to help you train smarter, improve technique, and get results that last."
              }
            ].map((item, idx) => (
              <motion.div key={idx} variants={itemVariant} className="flex flex-col items-center text-center p-8 border-t-4 border-primary bg-muted">
                <div className="w-14 h-14 bg-secondary flex items-center justify-center mb-5">
                  <item.icon className="w-7 h-7 text-primary" />
                </div>
                <h3 className="text-xl font-serif text-secondary mb-3 uppercase">{item.title}</h3>
                <p className="text-muted-foreground leading-relaxed">{item.body}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section id="mission" className="py-24 bg-secondary text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[url('https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-fixed bg-center"></div>
        <div className="container mx-auto px-4 md:px-6 relative z-10">
          <motion.div 
            className="grid md:grid-cols-2 gap-12"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <motion.div variants={itemVariant} className="bg-secondary-foreground/5 p-10 border-l-4 border-primary backdrop-blur-sm">
              <h3 className="text-3xl font-serif mb-4 text-primary">Our Mission</h3>
              <p className="text-lg text-white/80 leading-relaxed">
                To provide a clean, safe, and motivating fitness environment where individuals of all ages and experience levels can pursue their health and wellness goals with confidence. We are committed to delivering exceptional service, professional guidance, and a community-driven atmosphere that inspires long-term success.
              </p>
            </motion.div>
            <motion.div variants={itemVariant} className="bg-secondary-foreground/5 p-10 border-l-4 border-accent backdrop-blur-sm">
              <h3 className="text-3xl font-serif mb-4 text-accent">Our Vision</h3>
              <p className="text-lg text-white/80 leading-relaxed">
                To become Northumberland County's leading fitness destination — recognized for our high standards, modern facility, and member-first approach. We aim to empower our community through accessible fitness, expert support, and a culture built on positivity, respect, and continuous improvement. Fitness for All!!!
              </p>
            </motion.div>
          </motion.div>

          {/* Our Values */}
          <motion.div
            className="mt-16"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <motion.h3 variants={itemVariant} className="text-3xl font-serif text-center text-primary mb-10 uppercase">Our Values</motion.h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { title: "Excellence", desc: "We maintain a clean, organized, and professionally run facility." },
                { title: "Safety", desc: "We prioritize proper equipment setup, accessibility, and member comfort." },
                { title: "Community", desc: "We foster a supportive, encouraging environment where everyone belongs." },
                { title: "Integrity", desc: "We operate with transparency, professionalism, and genuine care for our members." },
                { title: "Progress", desc: "We believe in consistent improvement — both for our members and our facility." },
              ].map((value, idx) => (
                <motion.div key={idx} variants={itemVariant} className="bg-white/10 border border-white/20 p-6 text-center backdrop-blur-sm">
                  <div className="w-2 h-2 bg-primary mx-auto mb-4 rounded-full"></div>
                  <h4 className="text-lg font-serif text-primary mb-2 uppercase">{value.title}</h4>
                  <p className="text-white/75 text-sm leading-relaxed">{value.desc}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Programs */}
      {SHOW_PROGRAMS && (
      <section id="programs" className="py-24 bg-background">
        <div className="container mx-auto px-4 md:px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-serif text-secondary mb-4">Specialized Programs</h2>
            <div className="section-rule w-24 h-2 bg-primary mx-auto"></div>
          </div>

          <motion.div 
            className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            {[
              { icon: Dumbbell, title: "Strength Training", desc: "Build raw power and muscle mass with our extensive free weights area and guided coaching." },
              { icon: Activity, title: "HIIT", desc: "High-intensity interval training designed to torch calories and boost cardiovascular endurance." },
              { icon: HeartPulse, title: "Cardio Zone", desc: "State-of-the-art treadmills, rowers, and bikes to keep your heart healthy and stamina high." },
              { icon: Users, title: "Group Classes", desc: "Join our energetic group sessions ranging from spin to mobility and core strength." }
            ].map((prog, idx) => (
              <motion.div key={idx} variants={itemVariant}>
                <Card className="h-full bg-white border-none shadow-lg hover:-translate-y-2 transition-transform duration-300 group">
                  <CardContent className="p-8 text-center flex flex-col items-center">
                    <div className="w-16 h-16 bg-muted rounded-none flex items-center justify-center mb-6 group-hover:bg-primary transition-colors duration-300">
                      <prog.icon className="w-8 h-8 text-secondary group-hover:text-primary-foreground transition-colors" />
                    </div>
                    <h3 className="text-2xl font-serif text-secondary mb-3 uppercase">{prog.title}</h3>
                    <p className="text-muted-foreground">{prog.desc}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>
      )}

      {/* Class Schedule — upcoming classes with sign-up forms, then the class types (each with a
          request button) and the calendar of scheduled classes, both edited in the admin panel. */}
      <section id="timetable" className="py-24 bg-white">
          <div className="container mx-auto px-4 md:px-6">
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-5xl font-serif text-secondary mb-4 flex items-center justify-center gap-3">
                <CalendarDays className="w-8 h-8 text-primary" /> Class Schedule
              </h2>
              <div className="section-rule w-24 h-2 bg-primary mx-auto"></div>
            </div>
            <div className="space-y-16">
              <div
                className="max-w-3xl mx-auto flex flex-wrap sm:flex-nowrap items-center gap-4 bg-primary text-primary-foreground p-5 shadow-md"
                data-testid="classes-free-notice"
              >
                <Gift className="w-9 h-9 shrink-0" />
                <p className="text-lg">
                  <span className="font-serif text-2xl uppercase tracking-wide block">Classes are free for members</span>
                  Non-members are welcome for {CLASS_PRICES.nonMember} a class. Weekly Zumba starts in January:{" "}
                  {ZUMBA_SCHEDULE.dayLabel} at {formatClassClock(ZUMBA_SCHEDULE.time)}.
                </p>
              </div>
              <ClassSchedule />
              <ClassTypes types={classTypes} />
              <ClassCalendar classes={calendarClasses} />
            </div>
            <a
              href={WAIVER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group max-w-3xl mx-auto mt-12 flex flex-wrap sm:flex-nowrap items-center gap-4 border-l-8 border-primary bg-muted p-5 text-left shadow-md hover:-translate-y-0.5 transition-transform"
              data-testid="class-waiver-link"
            >
              <FileSignature className="w-8 h-8 shrink-0 text-primary" />
              <p className="flex-1 text-secondary">
                <span className="font-bold uppercase">To enjoy classes, please sign the waiver</span> before your
                first class.
              </p>
              <span className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-primary">
                Sign the Waiver <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </span>
            </a>
          </div>
        </section>

      {/* Membership Pricing */}
      <section id="pricing" className="py-24 bg-muted">
        <div className="container mx-auto px-4 md:px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-serif text-secondary mb-4 flex items-center justify-center gap-3">
              <Tag className="w-8 h-8 text-primary" /> Membership Plans
            </h2>
            <div className="section-rule w-24 h-2 bg-primary mx-auto mb-6"></div>
            <p className="text-muted-foreground">Prices shown before 13% HST.</p>
            <div
              className="max-w-2xl mx-auto mt-8 flex items-center gap-4 border-l-8 border-primary bg-white p-5 text-left shadow-md"
              data-testid="emergency-worker-discount"
            >
              <ShieldCheck className="w-8 h-8 shrink-0 text-primary" />
              <p className="text-secondary">
                <span className="font-bold uppercase">Emergency service workers</span> are eligible for a discounted
                membership. Show proof at the front desk.
              </p>
            </div>
            <MembershipFaq annualFee={ANNUAL_FEE} />
          </div>
          {MEMBERSHIP_GROUPS.filter((group) => !group.hidden).map((group) => (
            <div key={group.title} className="mb-16 last:mb-0">
              <h3 className="text-2xl md:text-3xl font-serif text-secondary text-center mb-8 uppercase">{group.title}</h3>
              {group.description && (
                <p className="text-muted-foreground text-center max-w-2xl mx-auto -mt-4 mb-8">{group.description}</p>
              )}
              {group.notice && (
                <div className="max-w-sm mx-auto -mt-4 mb-8 flex items-center gap-3 border-l-4 border-primary bg-white p-4 text-left shadow-md">
                  <FileSignature className="w-6 h-6 shrink-0 text-primary" />
                  <p className="text-sm text-secondary">{group.notice}</p>
                </div>
              )}
              <motion.div
                className={`grid gap-8 mx-auto ${
                  group.tiers.length === 1
                    ? "max-w-sm"
                    : group.tiers.length === 2
                      ? "sm:grid-cols-2 max-w-3xl"
                      : "sm:grid-cols-2 lg:grid-cols-3 max-w-5xl"
                }`}
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: "-100px" }}
                variants={staggerContainer}
              >
                {group.tiers.map((baseTier) => {
                  const tier = applyPricing(baseTier, pricing);
                  // The sales page lets the buyer pick their plan, so it covers any tier without its own link.
                  const href = tier.link || (tier.fliipId ? `${FLIIP_BUY_URL}/${tier.fliipId}` : MEMBERSHIP_SALES_URL);
                  return (
                  <motion.div key={tier.id} variants={itemVariant}>
                    <Card className="h-full bg-white border-none shadow-lg text-center">
                      <CardContent className="p-8 flex flex-col items-center h-full">
                        <h4 className="text-2xl font-serif text-secondary mb-2 uppercase">{tier.name}</h4>
                        <p className="text-3xl font-bold text-primary mb-1">${tier.price}</p>
                        <p className="text-sm text-muted-foreground mb-2">per {tier.period ?? "month"} + HST</p>
                        {tier.noAnnualFee ? (
                          <p className="text-sm font-bold text-primary uppercase mb-4" data-testid={`annual-fee-${tier.id}`}>
                            No annual fee
                          </p>
                        ) : (
                          <p className="text-sm text-muted-foreground mb-4" data-testid={`annual-fee-${tier.id}`}>
                            + ${ANNUAL_FEE} annual fee
                          </p>
                        )}
                        <p className="text-muted-foreground mb-6 flex-1">{tier.description}</p>
                        {href ? (
                          <Button asChild className="uppercase font-bold tracking-wider" data-testid={`pricing-cta-${tier.id}`}>
                            <a href={href} target="_blank" rel="noopener noreferrer">
                              Buy Membership
                            </a>
                          </Button>
                        ) : (
                          <Button disabled className="uppercase font-bold tracking-wider" data-testid={`pricing-cta-${tier.id}`}>
                            Coming Soon
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                  );
                })}
              </motion.div>
            </div>
          ))}
        </div>
      </section>

      {/* Club Hours */}
      <section id="hours" className="py-24 bg-muted">
        <div className="container mx-auto px-4 md:px-6">
          <motion.div
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <motion.div variants={itemVariant} className="text-center mb-12">
              <h2 className="text-4xl md:text-5xl font-serif text-secondary mb-4 flex items-center justify-center gap-3">
                <Clock className="w-8 h-8 text-primary" /> Club Hours
              </h2>
              <div className="section-rule w-24 h-2 bg-primary mx-auto mb-6"></div>
              <p className="text-muted-foreground">Train on your schedule. We're open when you need us.</p>
            </motion.div>

            <div
              className={
                SHOW_HOLIDAY_HOURS ? "max-w-6xl mx-auto grid lg:grid-cols-2 gap-8 items-stretch" : "max-w-3xl mx-auto"
              }
            >
              <motion.div variants={itemVariant} className="bg-white p-8 md:p-12 shadow-xl border-t-8 border-primary">
                <h3 className="text-3xl font-serif text-secondary mb-6">Regular Hours</h3>
                <div className="space-y-4">
                  {hours.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center py-4 border-b border-border last:border-0">
                      <span className="text-lg font-semibold text-secondary">{item.day}</span>
                      <span className="text-lg text-accent font-medium">{item.hours}</span>
                    </div>
                  ))}
                </div>
              </motion.div>

              {SHOW_HOLIDAY_HOURS && (
                <motion.div
                  variants={itemVariant}
                  className="relative overflow-hidden bg-secondary text-white p-8 md:p-12 shadow-xl border-t-8 border-festive flex flex-col"
                  data-testid="holiday-hours"
                >
                  <Snowflake className="absolute -right-10 -bottom-10 w-56 h-56 text-white/5" aria-hidden="true" />
                  <h3 className="text-3xl font-serif text-white mb-2 flex items-center gap-3">
                    <Snowflake className="w-7 h-7 text-primary" /> Holiday Hours
                  </h3>
                  <p className="text-white/80 mb-10">{HOLIDAY_RANGE}</p>
                  <div className="flex flex-col items-center justify-center text-center py-6 border-y border-white/15">
                    <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary mb-3">Every Day</p>
                    <p className="text-4xl md:text-5xl font-serif uppercase">{HOLIDAY_HOURS.hours}</p>
                  </div>
                  <div className="flex-1 pt-6 text-primary" data-testid="holiday-exceptions">
                    <p className="text-sm font-bold uppercase tracking-[0.2em] mb-3">Except for</p>
                    <ul className="space-y-2">
                      {HOLIDAY_EXCEPTIONS.map((day) => (
                        <li key={day.date} className="flex justify-between gap-4 text-lg">
                          <span className="font-semibold">
                            {day.name} <span className="font-normal opacity-80">· {day.date}</span>
                          </span>
                          <span className="font-medium text-right">{day.hours}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-white/80 mt-8 pt-6 border-t border-white/15">
                    Regular hours return {REGULAR_HOURS_RETURN}. Happy holidays from all of us at Northumberland Fitness!
                  </p>
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Follow Us */}
      <section id="social" className="py-20 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 md:px-6">
          <motion.div
            className="max-w-4xl mx-auto text-center"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
          >
            <motion.h2 variants={itemVariant} className="text-4xl md:text-5xl font-serif uppercase mb-4">
              Follow Us
            </motion.h2>
            <motion.p variants={itemVariant} className="text-lg opacity-90 mb-10 max-w-2xl mx-auto">
              Catch member highlights, workout tips, events and club news first — follow Northumberland Fitness and
              join the community.
            </motion.p>
            <motion.div variants={itemVariant} className="grid sm:grid-cols-2 gap-6">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-5 bg-white text-secondary p-6 text-left shadow-lg hover:-translate-y-1 transition-transform duration-300"
                  data-testid={`social-card-${social.name.toLowerCase()}`}
                >
                  <div className="w-14 h-14 shrink-0 bg-secondary flex items-center justify-center group-hover:bg-accent transition-colors">
                    <social.icon className="w-7 h-7 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xl font-serif uppercase">{social.name}</p>
                    <p className="text-sm text-muted-foreground break-all">{social.handle}</p>
                  </div>
                  <span className="hidden md:inline text-sm font-bold uppercase tracking-wider text-primary">Follow</span>
                  <ArrowRight className="w-5 h-5 text-primary shrink-0 group-hover:translate-x-1 transition-transform" />
                </a>
              ))}
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Contact & Register Split */}
      <section className="bg-secondary text-white">
        <div className="grid lg:grid-cols-2">
          
          {/* Contact */}
          <div id="contact" className="py-24 px-8 md:px-16 lg:px-24">
            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              variants={staggerContainer}
            >
              <motion.h2 variants={itemVariant} className="text-4xl font-serif mb-4 text-primary">Get In Touch</motion.h2>
              <motion.p variants={itemVariant} className="text-white/80 mb-10">Have questions? Reach out to our team.</motion.p>
              
              <motion.div variants={itemVariant} className="space-y-6 mb-12">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 flex items-center justify-center text-primary">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold uppercase text-sm text-white/60">Location</h4>
                    <p>Northumberland Mall - 1111 Elgin Street West - Cobourg, ON K9A 5H7</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 flex items-center justify-center text-primary">
                    <Phone className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold uppercase text-sm text-white/60">Phone</h4>
                    <p>289-629-8333</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 flex items-center justify-center text-primary">
                    <Mail className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold uppercase text-sm text-white/60">Email</h4>
                    <p>contact@northumberlandfitness.com</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {SOCIAL_LINKS.map((social) => (
                    <a
                      key={social.name}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Northumberland Fitness on ${social.name}`}
                      className="w-12 h-12 bg-white/10 flex items-center justify-center text-primary hover:bg-primary hover:text-white transition-colors"
                    >
                      <social.icon className="w-6 h-6" />
                    </a>
                  ))}
                  <p className="text-white/80">Message us on social media too!</p>
                </div>
              </motion.div>

              <motion.form variants={itemVariant} className="space-y-4" onSubmit={handleContactSubmit}>
                <Input
                  placeholder="Your Name"
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                  className="bg-white/5 border-white/10 text-white placeholder:text-white/40 h-12 rounded-none focus-visible:ring-primary"
                />
                <Input
                  placeholder="Your Email"
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                  className="bg-white/5 border-white/10 text-white placeholder:text-white/40 h-12 rounded-none focus-visible:ring-primary"
                />
                <Textarea
                  placeholder="Your Message"
                  required
                  value={contactForm.message}
                  onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                  className="bg-white/5 border-white/10 text-white placeholder:text-white/40 min-h-[120px] rounded-none focus-visible:ring-primary"
                />
                <Button type="submit" disabled={contactSubmitting} className="w-full bg-accent hover:bg-accent/90 text-white rounded-none h-12 uppercase font-bold tracking-wider" data-testid="contact-submit">
                  {contactSubmitting ? "Sending…" : "Send Message"}
                </Button>
              </motion.form>
            </motion.div>
          </div>

          {/* Register */}
          <div id="register" className="py-24 px-8 md:px-16 lg:px-24 bg-white text-secondary relative">
            <motion.div
              initial="hidden"
              whileInView="show"
              viewport={{ once: true }}
              variants={staggerContainer}
              className="relative z-10"
            >
              <motion.h2 variants={itemVariant} className="text-5xl font-serif mb-4 uppercase text-secondary">Join Us Today</motion.h2>
              <motion.p variants={itemVariant} className="text-secondary/70 mb-10 text-lg">
                {MEMBER_ACCOUNTS_ENABLED
                  ? "Create your member account to get started — it only takes a minute."
                  : "Pick the membership that fits you and sign up online in minutes."}
              </motion.p>

              <motion.div variants={itemVariant}>
                <Button
                  size="lg"
                  onClick={MEMBER_ACCOUNTS_ENABLED ? () => navigate("/register") : undefined}
                  asChild={!MEMBER_ACCOUNTS_ENABLED}
                  className="w-full bg-secondary hover:bg-secondary/90 text-white rounded-none h-16 text-xl uppercase font-bold tracking-wider flex gap-2 items-center"
                  data-testid="register-cta"
                >
                  {MEMBER_ACCOUNTS_ENABLED ? (
                    <>
                      Create an Account <ArrowRight className="w-6 h-6" />
                    </>
                  ) : (
                    <a href={MEMBERSHIP_SALES_URL} target="_blank" rel="noopener noreferrer">
                      Buy a Membership <ArrowRight className="w-6 h-6" />
                    </a>
                  )}
                </Button>
              </motion.div>
            </motion.div>
          </div>

        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white py-12 text-foreground/60 text-center border-t border-border">
        <div className="container mx-auto px-4">

          <div className="flex flex-wrap justify-center gap-6 mb-8 text-sm font-medium uppercase tracking-wider">
            {["Home", "About Us", ...(SHOW_PROGRAMS ? ["Programs"] : []), "Club Hours", "Contact"].map((item) => (
              <a 
                key={item} 
                href={`#${item.toLowerCase().split(" ")[0]}`} 
                className="hover:text-primary transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(item.toLowerCase().split(" ")[0])?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                {item}
              </a>
            ))}
          </div>
          <div className="flex justify-center gap-4 mb-6">
            {SOCIAL_LINKS.map((social) => (
              <a
                key={social.name}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Northumberland Fitness on ${social.name}`}
                className="w-10 h-10 bg-secondary text-white flex items-center justify-center hover:bg-primary transition-colors"
              >
                <social.icon className="w-5 h-5" />
              </a>
            ))}
          </div>
          {IS_CHRISTMAS && (
            <p className="flex items-center justify-center gap-3 mb-4 font-serif text-xl uppercase tracking-wider text-festive">
              <Snowflake className="w-5 h-5 text-primary" /> Merry Christmas &amp; Happy New Year
              <Snowflake className="w-5 h-5 text-primary" />
            </p>
          )}
          <p className="text-sm">© 2026 Northumberland Fitness. All Rights Reserved.</p>
        </div>
      </footer>
    </div>
  );
}
